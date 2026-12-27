package io.taskmigo.identity.configuration.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChanges;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.identity.configuration.ConfigurationSnapshot;
import io.taskmigo.identity.configuration.ConfigurationSnapshot.RetentionConfiguration;
import io.taskmigo.identity.configuration.RetentionDuration;
import io.taskmigo.identity.configuration.application.api.ConfigurationService;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Implements database-backed user-manageable Taskmigo configuration.
@Transactional
public class DefaultConfigurationService implements ConfigurationService {

    static final String USER_RETENTION_KEY = "retention.user";
    static final String COMMENT_RETENTION_KEY = "retention.comment";
    private static final RetentionDuration DEFAULT_USER_RETENTION = RetentionDuration.parse("P30D");
    private static final int DEFAULT_COMMENT_RETENTION_DAYS = 7;

    private final ConfigurationStore configurations;
    private final @Nullable AuditRecorder audits;

    public DefaultConfigurationService(ConfigurationStore configurations, @Nullable AuditRecorder audits) {
        this.configurations = configurations;
        this.audits = audits;
    }

    @Transactional(readOnly = true)
    @Override
    public int commentRetentionDays() {
        return this.configurations
            .find(COMMENT_RETENTION_KEY)
            .map(Integer::parseInt)
            .orElse(DEFAULT_COMMENT_RETENTION_DAYS);
    }

    @Override
    public int updateCommentRetentionDays(int days) {
        if (days < 1 || days > MAX_COMMENT_RETENTION_DAYS) {
            throw new IllegalArgumentException(
                "Comment retention must be from 1 to " + MAX_COMMENT_RETENTION_DAYS + " days"
            );
        }
        // Locked, so that each change records the value it really replaced.
        int previous = this.configurations
            .findForUpdate(COMMENT_RETENTION_KEY)
            .map(Integer::parseInt)
            .orElse(DEFAULT_COMMENT_RETENTION_DAYS);
        if (previous != days) {
            this.configurations.save(COMMENT_RETENTION_KEY, Integer.toString(days));
            if (this.audits != null) {
                this.audits.record("configuration", COMMENT_RETENTION_KEY, AuditOperation.UPDATE, () ->
                    AuditChanges.builder().changed("days", previous, days).build()
                );
            }
        }
        return days;
    }

    @Transactional(readOnly = true)
    @Override
    public ConfigurationSnapshot get() {
        return this.snapshot();
    }

    @Override
    public ConfigurationSnapshot updateUserRetention(RetentionDuration retention) {
        this.configurations.save(USER_RETENTION_KEY, retention.toString());
        return this.snapshot();
    }

    private ConfigurationSnapshot snapshot() {
        RetentionDuration user = this.configurations
            .find(USER_RETENTION_KEY)
            .map(RetentionDuration::parse)
            .orElse(DEFAULT_USER_RETENTION);
        return new ConfigurationSnapshot(new RetentionConfiguration(user));
    }
}
