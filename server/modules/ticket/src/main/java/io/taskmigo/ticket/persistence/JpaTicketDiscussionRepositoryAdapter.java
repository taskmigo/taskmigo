package io.taskmigo.ticket.persistence;

import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.ticket.discussion.application.TicketDiscussionRepository;
import io.taskmigo.ticket.discussion.domain.Comment;
import io.taskmigo.ticket.discussion.domain.Discussion;
import java.util.Objects;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Repository;

@Repository
class JpaTicketDiscussionRepositoryAdapter implements TicketDiscussionRepository {

    private static final Sort LATEST_ACTIVITY_FIRST = Sort.by(Sort.Direction.DESC, "lastActivityAt", "id");
    private static final Sort OLDEST_FIRST = Sort.by(Sort.Direction.ASC, "createdAt", "id");

    private final JpaTicketDiscussionRepository discussions;
    private final JpaTicketCommentRepository comments;

    JpaTicketDiscussionRepositoryAdapter(
        JpaTicketDiscussionRepository discussions,
        JpaTicketCommentRepository comments
    ) {
        this.discussions = Objects.requireNonNull(discussions);
        this.comments = Objects.requireNonNull(comments);
    }

    @Override
    public void insert(Discussion discussion) {
        this.discussions.save(new TicketDiscussionEntity(discussion));
    }

    @Override
    public Optional<Discussion> find(UUID ticketId, UUID discussionId) {
        return this.discussions.findByIdAndTicketId(discussionId, ticketId).map(TicketDiscussionEntity::toDomain);
    }

    @Override
    public Optional<Discussion> lock(UUID ticketId, UUID discussionId) {
        return this.discussions.findFirstByIdAndTicketId(discussionId, ticketId).map(TicketDiscussionEntity::toDomain);
    }

    @Override
    public OffsetPage<Discussion> list(UUID ticketId, int page, int perPage) {
        Page<TicketDiscussionEntity> result = this.discussions.findByTicketId(
            ticketId,
            PageRequest.of(page - 1, perPage, LATEST_ACTIVITY_FIRST)
        );
        return new OffsetPage<>(
            result.getContent().stream().map(TicketDiscussionEntity::toDomain).toList(),
            result.getTotalElements(),
            result.getTotalPages()
        );
    }

    @Override
    public void addComment(Discussion discussion, Comment comment) {
        this.discussions.findById(discussion.id()).orElseThrow().updateActivity(discussion);
        this.comments.save(new TicketCommentEntity(comment));
    }

    @Override
    public OffsetPage<Comment> listComments(UUID discussionId, int page, int perPage) {
        Page<TicketCommentEntity> result = this.comments.findByDiscussionId(
            discussionId,
            PageRequest.of(page - 1, perPage, OLDEST_FIRST)
        );
        return new OffsetPage<>(
            result.getContent().stream().map(TicketCommentEntity::toDomain).toList(),
            result.getTotalElements(),
            result.getTotalPages()
        );
    }
}
