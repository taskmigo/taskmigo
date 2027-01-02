package io.taskmigo.email.testsend.application;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.delegation.application.api.AccessInventory;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.email.EmailCategory;
import io.taskmigo.email.EmailException;
import io.taskmigo.email.EmailException.Code;
import io.taskmigo.email.EmailReasons;
import io.taskmigo.email.EmailState;
import io.taskmigo.email.delivery.application.DeliveryRepository;
import io.taskmigo.email.delivery.application.api.EmailDeliveryService;
import io.taskmigo.email.delivery.application.api.EmailRequest;
import io.taskmigo.email.delivery.domain.Delivery;
import io.taskmigo.email.secret.EncryptedSecret;
import io.taskmigo.email.secret.SecretKeyRing;
import io.taskmigo.email.server.application.MailServerRepository;
import io.taskmigo.email.server.application.api.MailServerObject;
import io.taskmigo.email.server.domain.EmailAddresses;
import io.taskmigo.email.server.domain.StoredMailServer;
import io.taskmigo.email.testsend.application.api.EmailTestService;
import io.taskmigo.email.testsend.application.api.LastTest;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;
import org.springframework.transaction.annotation.Transactional;

@Transactional
public class DefaultEmailTestService implements EmailTestService {

    static final Duration LIFETIME = Duration.ofHours(24);
    static final Duration LIMIT_WINDOW = Duration.ofMinutes(10);
    static final int LIMIT = 5;

    private final LastTestRepository lastTests;
    private final DeliveryRepository deliveries;
    private final EmailDeliveryService delivery;
    private final MailServerRepository servers;
    private final SecretKeyRing keys;
    private final AccessInventory access;
    private final Clock clock;

    public DefaultEmailTestService(
        LastTestRepository lastTests,
        DeliveryRepository deliveries,
        EmailDeliveryService delivery,
        MailServerRepository servers,
        SecretKeyRing keys,
        AccessInventory access,
        Clock clock
    ) {
        this.lastTests = lastTests;
        this.deliveries = deliveries;
        this.delivery = delivery;
        this.servers = servers;
        this.keys = keys;
        this.access = access;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    @Override
    public Optional<LastTest> last(ObjectAuthorizationPredicate<MailServerObject> authorization) {
        this.require(authorization);
        long version = this.servers.find().version();
        return this.lastTests
            .find()
            .flatMap(this.deliveries::find)
            .map(found -> view(found, version));
    }

    @Override
    public LastTest send(
        UUID actorId,
        long version,
        String address,
        String language,
        Supplier<ObjectAuthorizationPredicate<MailServerObject>> recheck
    ) {
        this.access.lock(AccessScope.INSTANCE);
        this.require(recheck.get());
        Optional<UUID> previous = this.lastTests.lock();
        if (!this.delivery.available()) {
            throw new EmailException(Code.BROKER_NOT_SET, "The deployment sets no RabbitMQ");
        }
        String recipient = EmailAddresses.normalize(address).orElseThrow(() ->
            new EmailException(Code.INVALID_ADDRESS, "Enter one email address")
        );
        this.requireUsable(version);
        Optional<Delivery> waiting = previous
            .flatMap(this.deliveries::findForUpdate)
            .filter(found -> !found.state().isFinal());
        if (waiting.map(Delivery::state).filter(EmailState.SENDING::equals).isPresent()) {
            throw new EmailException(Code.TEST_SENDING, "The last test is being sent");
        }
        Instant now = this.clock.instant();
        if (this.deliveries.countRequested(actorId, TEMPLATE, now.minus(LIMIT_WINDOW)) >= LIMIT) {
            throw new EmailException(Code.TOO_MANY_TESTS, "Wait a few minutes before the next test");
        }
        waiting.ifPresent(found -> this.delivery.cancel(found.id(), EmailReasons.SUPERSEDED));
        UUID id = this.delivery.request(
            new EmailRequest(
                TEMPLATE,
                EmailCategory.OPERATIONAL,
                null,
                recipient,
                actorId,
                language,
                now.plus(LIFETIME),
                version
            )
        );
        this.lastTests.set(id);
        return view(this.deliveries.find(id).orElseThrow(), version);
    }

    private void requireUsable(long version) {
        StoredMailServer stored = this.servers.find();
        if (stored.server() == null) {
            throw new EmailException(Code.NOT_CONFIGURED, "Save a mail server first");
        }
        if (stored.version() != version) {
            throw new EmailException(Code.VERSION_CONFLICT, "The mail server was changed by someone else");
        }
        EncryptedSecret password = stored.password();
        if (password != null && !this.keys.has(password.keyId())) {
            throw new EmailException(Code.KEY_UNAVAILABLE, "Enter the password of the mail server again");
        }
    }

    private void require(ObjectAuthorizationPredicate<MailServerObject> authorization) {
        if (!this.servers.isAllowed(authorization)) {
            throw new EmailException(Code.NOT_ALLOWED, "Access is denied");
        }
    }

    private static LastTest view(Delivery delivery, long version) {
        return new LastTest(
            delivery.id(),
            delivery.recipientAddress(),
            delivery.state(),
            delivery.reason(),
            delivery.createdAt(),
            delivery.nextAttemptAt(),
            !Objects.equals(delivery.configurationVersion(), version)
        );
    }
}
