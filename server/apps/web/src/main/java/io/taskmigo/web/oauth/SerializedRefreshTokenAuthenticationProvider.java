package io.taskmigo.web.oauth;

import io.lettuce.core.RedisReadOnlyException;
import io.micrometer.observation.Observation;
import io.micrometer.observation.ObservationRegistry;
import java.util.ConcurrentModificationException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.concurrent.locks.Lock;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.dao.CannotAcquireLockException;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.integration.redis.util.RedisLockRegistry;
import org.springframework.security.authentication.AuthenticationProvider;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2ErrorCodes;
import org.springframework.security.oauth2.server.authorization.OAuth2AuthorizationService;
import org.springframework.security.oauth2.server.authorization.OAuth2TokenType;
import org.springframework.security.oauth2.server.authorization.authentication.OAuth2RefreshTokenAuthenticationToken;

/// Runs Spring's refresh grant for one persisted authorization at a time across all Web instances.
///
/// Spring validates the token again after the lock is owned, so a waiting request sees the rotation that preceded it.
/// [GuardedOAuth2AuthorizationService] still rejects a stale write when the lock is lost.
final class SerializedRefreshTokenAuthenticationProvider implements AuthenticationProvider {

    private static final Logger LOGGER = LoggerFactory.getLogger(SerializedRefreshTokenAuthenticationProvider.class);

    /// The wait stays below the browser client's token request timeout, so a busy grant is answered, not abandoned.
    private static final long WAIT_SECONDS = 2;

    private final AuthenticationProvider refreshGrant;
    private final OAuth2AuthorizationService authorizations;
    private final RedisLockRegistry locks;
    private final LettuceConnectionFactory redis;
    private final ObservationRegistry observations;

    SerializedRefreshTokenAuthenticationProvider(
        AuthenticationProvider refreshGrant,
        OAuth2AuthorizationService authorizations,
        RedisLockRegistry locks,
        LettuceConnectionFactory redis,
        ObservationRegistry observations
    ) {
        this.refreshGrant = refreshGrant;
        this.authorizations = authorizations;
        this.locks = locks;
        this.redis = redis;
        this.observations = observations;
    }

    @Override
    public @Nullable Authentication authenticate(Authentication authentication) {
        Observation observation = Observation.start("taskmigo.oauth.refresh", this.observations);
        String outcome = "failed";
        try (Observation.Scope _ = observation.openScope()) {
            var result = this.rotate(authentication);
            outcome = "rotated";
            return result;
        } catch (RefreshTokenRotation.SupersededException exception) {
            outcome = "superseded";
            throw exception;
        } catch (OAuth2AuthenticationException exception) {
            outcome = OAuth2ErrorCodes.TEMPORARILY_UNAVAILABLE.equals(exception.getError().getErrorCode())
                ? "unavailable"
                : "rejected";
            throw exception;
        } finally {
            observation.lowCardinalityKeyValue("outcome", outcome).stop();
            LOGGER.info("OAuth refresh grant outcome={}", outcome);
        }
    }

    private @Nullable Authentication rotate(Authentication authentication) {
        String token = ((OAuth2RefreshTokenAuthenticationToken) authentication).getRefreshToken();
        var grant = this.authorizations.findByToken(token, OAuth2TokenType.REFRESH_TOKEN);
        if (grant == null) {
            throw new OAuth2AuthenticationException(OAuth2ErrorCodes.INVALID_GRANT);
        }
        Lock lock = this.locks.obtain(grant.getId());
        this.acquire(lock);
        Observation hold = this.observeLock("taskmigo.lock.hold");
        try {
            return RefreshTokenRotation.from(token, () -> this.refreshGrant.authenticate(authentication));
        } finally {
            hold.lowCardinalityKeyValue("outcome", release(lock)).stop();
        }
    }

    private void acquire(Lock lock) {
        Observation wait = this.observeLock("taskmigo.lock.acquire");
        String outcome = "unavailable";
        try {
            if (!this.tryLock(lock)) {
                outcome = "contended";
                throw unavailable(new TimeoutException("The refresh grant is busy"));
            }
            outcome = "acquired";
        } catch (InterruptedException exception) {
            outcome = "cancelled";
            Thread.currentThread().interrupt();
            throw unavailable(exception);
        } catch (CannotAcquireLockException exception) {
            throw unavailable(exception);
        } finally {
            wait.lowCardinalityKeyValue("outcome", outcome).stop();
        }
    }

    private boolean tryLock(Lock lock) throws InterruptedException {
        try {
            return lock.tryLock(WAIT_SECONDS, TimeUnit.SECONDS);
        } catch (CannotAcquireLockException exception) {
            if (!(NestedExceptionUtils.getMostSpecificCause(exception) instanceof RedisReadOnlyException)) {
                throw exception;
            }
            // #594: a demoted primary keeps its connections, so only a new one reaches the server behind the address
            // now. The refused command had no effect and can run again.
            this.redis.resetConnection();
            return lock.tryLock(WAIT_SECONDS, TimeUnit.SECONDS);
        }
    }

    /// An expired lease or a Redis failure must not hide the result: the rotation may already be committed.
    private static String release(Lock lock) {
        try {
            lock.unlock();
            return "released";
        } catch (ConcurrentModificationException exception) {
            LOGGER.warn("OAuth refresh grant lock ended before its release", exception);
            return "lost";
        } catch (RuntimeException exception) {
            LOGGER.warn("OAuth refresh grant lock release was not confirmed", exception);
            return "unconfirmed";
        }
    }

    private Observation observeLock(String name) {
        return Observation.start(name, this.observations).lowCardinalityKeyValue("capability", "refresh-grant");
    }

    private static OAuth2AuthenticationException unavailable(Exception cause) {
        LOGGER.warn("OAuth refresh grant could not be coordinated", cause);
        return new OAuth2AuthenticationException(new OAuth2Error(OAuth2ErrorCodes.TEMPORARILY_UNAVAILABLE), cause);
    }

    @Override
    public boolean supports(Class<?> authentication) {
        return this.refreshGrant.supports(authentication);
    }
}
