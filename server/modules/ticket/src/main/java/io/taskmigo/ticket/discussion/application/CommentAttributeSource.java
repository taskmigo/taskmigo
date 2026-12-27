package io.taskmigo.ticket.discussion.application;

import io.taskmigo.authorization.object.ObjectAttributeSource;
import io.taskmigo.query.QuerySchemaView;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/// Reads the attributes of a comment that Object Statements can compare, so that the ACL log explains a change of one.
public class CommentAttributeSource implements ObjectAttributeSource {

    /// What the operations on one comment start with.
    public static final String OPERATIONS = "tickets.comments.";

    private final TicketDiscussionRepository discussions;

    public CommentAttributeSource(TicketDiscussionRepository discussions) {
        this.discussions = Objects.requireNonNull(discussions);
    }

    @Override
    public boolean owns(QuerySchemaView schema) {
        return schema.operation().startsWith(OPERATIONS);
    }

    @Transactional(readOnly = true, propagation = Propagation.REQUIRES_NEW)
    @Override
    public Optional<Map<String, Object>> read(UUID id) {
        return this.discussions
            .locateComment(id)
            .flatMap(location -> this.discussions.findComment(location.discussionId(), id))
            .map(comment ->
                Map.of("id", comment.id(), "discussionId", comment.discussionId(), "createdBy", comment.createdBy())
            );
    }
}
