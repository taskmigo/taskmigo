package io.taskmigo.email.testsend.application;

import io.taskmigo.email.delivery.application.api.EmailPreparation;
import java.text.MessageFormat;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.ResourceBundle;

/// The built-in text of the test email. It names no person and no Organization, and has no link.
final class TestEmailTemplate {

    private static final String BUNDLE = "io.taskmigo.email.templates";
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm").withZone(
        ZoneOffset.UTC
    );

    private TestEmailTemplate() {}

    static EmailPreparation.Ready render(String recipient, String language, Instant requestedAt) {
        ResourceBundle texts = ResourceBundle.getBundle(
            BUNDLE,
            Locale.forLanguageTag(language),
            ResourceBundle.Control.getNoFallbackControl(ResourceBundle.Control.FORMAT_PROPERTIES)
        );
        return new EmailPreparation.Ready(
            recipient,
            texts.getString("email.test.subject"),
            MessageFormat.format(texts.getString("email.test.body"), TIME.format(requestedAt))
        );
    }
}
