package io.taskmigo.email.testsend.configuration;

import io.taskmigo.authorization.delegation.application.api.AccessInventory;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.object.application.api.ObjectAuthorization;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.application.api.RequestAuthorization;
import io.taskmigo.email.delivery.application.DeliveryRepository;
import io.taskmigo.email.delivery.application.api.EmailDeliveryService;
import io.taskmigo.email.delivery.configuration.EmailClock;
import io.taskmigo.email.delivery.persistence.DatabaseClock;
import io.taskmigo.email.secret.SecretKeyRing;
import io.taskmigo.email.server.application.MailServerRepository;
import io.taskmigo.email.server.application.api.MailServerObject;
import io.taskmigo.email.testsend.application.DefaultEmailTestService;
import io.taskmigo.email.testsend.application.LastTestListeners;
import io.taskmigo.email.testsend.application.LastTestRepository;
import io.taskmigo.email.testsend.application.TestEmailHandler;
import io.taskmigo.email.testsend.application.TestPermission;
import io.taskmigo.email.testsend.application.api.EmailTestService;
import io.taskmigo.identity.user.application.api.UserLockService;
import io.taskmigo.identity.user.application.api.UserService;
import java.util.Map;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration(proxyBeanMethods = false)
class EmailTestConfiguration {

    /// The operation that a test is requested with, as the Statements name it.
    private static final String TEST_PATH = "/api/v0/email/test";

    @Bean
    TestPermission emailTestPermission(
        RequestAuthorization requests,
        ObjectAuthorization objects,
        MailServerRepository servers
    ) {
        return (userId, username) -> {
            var decision = requests.authorize(
                new AuthorizationPrincipal(userId, username),
                new AuthorizationRequest("POST", TEST_PATH, Map.of())
            );
            if (!decision.granted()) {
                return false;
            }
            ObjectAuthorizationPredicate<MailServerObject> allowed = objects.authorize(
                decision.context(),
                servers.querySchema()
            );
            return servers.isAllowed(allowed);
        };
    }

    @Bean
    TestEmailHandler testEmailHandler(
        LastTestRepository lastTests,
        UserLockService locks,
        UserService users,
        TestPermission permission
    ) {
        return new TestEmailHandler(lastTests, locks, users, permission);
    }

    @Bean
    LastTestListeners lastTestListeners(
        LastTestRepository lastTests,
        DeliveryRepository deliveries,
        EmailDeliveryService delivery
    ) {
        return new LastTestListeners(lastTests, deliveries, delivery);
    }

    @Bean
    EmailTestService emailTestService(
        LastTestRepository lastTests,
        DeliveryRepository deliveries,
        EmailDeliveryService delivery,
        MailServerRepository servers,
        SecretKeyRing keys,
        AccessInventory access,
        ObjectProvider<EmailClock> clock,
        DatabaseClock database
    ) {
        return new DefaultEmailTestService(
            lastTests,
            deliveries,
            delivery,
            servers,
            keys,
            access,
            clock.getIfAvailable(() -> new EmailClock(database.clock())).clock()
        );
    }
}
