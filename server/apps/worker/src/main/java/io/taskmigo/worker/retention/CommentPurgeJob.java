package io.taskmigo.worker.retention;

import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.ticket.discussion.application.api.CommentPurgeService;
import java.util.concurrent.TimeUnit;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/// Removes the content of deleted comments whose retention expired.
@Component
public final class CommentPurgeJob {

    private final CommentPurgeService comments;

    public CommentPurgeJob(CommentPurgeService comments) {
        this.comments = comments;
    }

    @Scheduled(fixedDelay = 1, timeUnit = TimeUnit.HOURS)
    void purge() {
        AuditContexts.run(
            AuditContext.system(
                "comment-purge",
                AuditExecutor.worker("worker"),
                AuditCause.scheduled("comment-purge-job")
            ),
            this.comments::purgeExpired
        );
    }
}
