package io.taskmigo.email.delivery.configuration;

import io.micrometer.core.instrument.MeterRegistry;
import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.email.delivery.application.DefaultEmailDeliveryService;
import io.taskmigo.email.delivery.application.DefaultEmailDispatchService;
import io.taskmigo.email.delivery.application.DefaultEmailMaintenanceService;
import io.taskmigo.email.delivery.application.DeliveryCleanup;
import io.taskmigo.email.delivery.application.DeliveryJournal;
import io.taskmigo.email.delivery.application.DeliveryRepository;
import io.taskmigo.email.delivery.application.DeliveryRetention;
import io.taskmigo.email.delivery.application.DeliveryTransitions;
import io.taskmigo.email.delivery.application.EmailMetrics;
import io.taskmigo.email.delivery.application.EmailPublications;
import io.taskmigo.email.delivery.application.api.EmailDeliveryService;
import io.taskmigo.email.delivery.application.api.EmailDispatchService;
import io.taskmigo.email.delivery.application.api.EmailHandler;
import io.taskmigo.email.delivery.application.api.EmailMaintenanceService;
import io.taskmigo.email.delivery.application.api.EmailQueues;
import io.taskmigo.email.delivery.application.api.EmailSetup;
import io.taskmigo.email.delivery.domain.RetryPolicy;
import io.taskmigo.email.delivery.integration.MicrometerEmailMetrics;
import io.taskmigo.email.delivery.integration.OutboxEmailPublications;
import io.taskmigo.email.delivery.persistence.DatabaseClock;
import io.taskmigo.email.secret.SecretKeyRing;
import io.taskmigo.email.server.application.MailServerRepository;
import io.taskmigo.identity.user.application.api.UserErasureListener;
import io.taskmigo.identity.user.application.api.UserService;
import java.time.Clock;
import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Lazy;
import org.springframework.core.env.Environment;
import org.springframework.modulith.events.FailedEventPublications;

@Configuration(proxyBeanMethods = false)
class EmailDeliveryConfiguration {

    /// How long one attempt may take in all.
    static final Duration SEND_DEADLINE = Duration.ofSeconds(60);

    @Bean
    EmailQueues emailQueues() {
        return EmailQueues.STANDARD;
    }

    @Bean
    SecretKeyRing emailSecretKeyRing(
        @Value("${taskmigo.secrets.active-key:}") String active,
        @Value("${taskmigo.secrets.previous-keys:}") String previous
    ) {
        return SecretKeyRing.of(active, Arrays.asList(previous.split(",")));
    }

    @Bean
    EmailSetup emailSetup(
        Environment environment,
        SecretKeyRing keys,
        @Value("${taskmigo.public-url:}") String publicUrl
    ) {
        return new EmailSetup(BrokerSet.in(environment), keys.canEncrypt(), !publicUrl.isBlank());
    }

    @Bean
    EmailPublications emailPublications(
        ApplicationEventPublisher events,
        ObjectProvider<FailedEventPublications> failed,
        Environment environment
    ) {
        return new OutboxEmailPublications(events, failed::getObject, BrokerSet.in(environment));
    }

    @Bean
    EmailMetrics emailMetrics(ObjectProvider<MeterRegistry> registry) {
        return new MicrometerEmailMetrics(registry.getIfAvailable());
    }

    @Bean
    DeliveryJournal emailDeliveryJournal(
        DeliveryRepository deliveries,
        EmailPublications publications,
        AuditRecorder audits,
        UserService users,
        EmailMetrics metrics,
        @Lazy List<EmailHandler> handlers
    ) {
        return new DeliveryJournal(deliveries, publications, audits, users, metrics, handlers);
    }

    @Bean
    EmailDeliveryService emailDeliveryService(
        DeliveryRepository deliveries,
        DeliveryJournal journal,
        EmailPublications publications,
        ObjectProvider<EmailClock> clock,
        DatabaseClock database
    ) {
        return new DefaultEmailDeliveryService(deliveries, journal, publications, clock(clock, database));
    }

    @Bean
    DeliveryTransitions emailDeliveryTransitions(
        DeliveryRepository deliveries,
        DeliveryJournal journal,
        EmailPublications publications,
        MailServerRepository servers,
        SecretKeyRing keys,
        ObjectProvider<RetryPolicy> policy,
        EmailMetrics metrics,
        ObjectProvider<EmailClock> clock,
        DatabaseClock database
    ) {
        return new DeliveryTransitions(
            deliveries,
            journal,
            publications,
            servers,
            keys,
            policy.getIfAvailable(() -> RetryPolicy.STANDARD),
            SEND_DEADLINE,
            metrics,
            clock(clock, database)
        );
    }

    @Bean
    EmailDispatchService emailDispatchService(DeliveryTransitions transitions, EmailMetrics metrics) {
        return new DefaultEmailDispatchService(transitions, metrics);
    }

    @Bean
    DeliveryCleanup emailDeliveryCleanup(
        DeliveryRepository deliveries,
        DeliveryJournal journal,
        @Lazy List<DeliveryRetention> retentions,
        ObjectProvider<EmailClock> clock,
        DatabaseClock database
    ) {
        return new DeliveryCleanup(deliveries, journal, retentions, clock(clock, database));
    }

    @Bean
    EmailMaintenanceService emailMaintenanceService(
        DeliveryTransitions transitions,
        DeliveryCleanup cleanup,
        EmailPublications publications,
        EmailMetrics metrics
    ) {
        return new DefaultEmailMaintenanceService(transitions, cleanup, publications, metrics);
    }

    @Bean
    UserErasureListener emailUserErasure(DeliveryCleanup cleanup) {
        return cleanup::erase;
    }

    private static Clock clock(ObjectProvider<EmailClock> clock, DatabaseClock database) {
        return clock.getIfAvailable(() -> new EmailClock(database.clock())).clock();
    }
}
