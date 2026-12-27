package io.taskmigo.ticket.discussion.application;

import io.taskmigo.ticket.discussion.application.api.CommentPurgeService;
import java.time.Clock;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;

/// Purges expired comments batch by batch.
public class CommentPurgeServiceImpl implements CommentPurgeService {

    private static final int BATCH_SIZE = 100;

    private final TicketDiscussionRepository discussions;
    private final CommentPurgeStep step;
    private final Clock clock;

    public CommentPurgeServiceImpl(TicketDiscussionRepository discussions, CommentPurgeStep step, Clock clock) {
        this.discussions = Objects.requireNonNull(discussions);
        this.step = Objects.requireNonNull(step);
        this.clock = Objects.requireNonNull(clock);
    }

    @Override
    public int purgeExpired() {
        int purged = 0;
        int progress;
        // One comment that cannot be purged must not keep the others, so its failure is reported at the end.
        Map<UUID, RuntimeException> failures = new LinkedHashMap<>();
        List<UUID> batch;
        do {
            progress = 0;
            batch = this.discussions.expiredComments(this.clock.instant().truncatedTo(ChronoUnit.MILLIS), BATCH_SIZE);
            for (UUID commentId : batch) {
                if (failures.containsKey(commentId)) {
                    continue;
                }
                try {
                    if (this.step.purge(commentId)) {
                        progress++;
                    }
                } catch (RuntimeException e) {
                    failures.put(commentId, e);
                }
            }
            purged += progress;
        } while (batch.size() == BATCH_SIZE && progress > 0);
        if (!failures.isEmpty()) {
            IllegalStateException failure = new IllegalStateException(
                "Could not purge the comments " + failures.keySet()
            );
            failures.values().forEach(failure::addSuppressed);
            throw failure;
        }
        return purged;
    }
}
