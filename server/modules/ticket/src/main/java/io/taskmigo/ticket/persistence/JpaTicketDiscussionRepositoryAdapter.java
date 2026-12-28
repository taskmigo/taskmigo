package io.taskmigo.ticket.persistence;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.object.model.ObjectAuthorizationPredicateModel;
import io.taskmigo.authorization.querybinding.jpa.JpaObjectAuthorizationPredicateBinder;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.ticket.discussion.application.TicketDiscussionRepository;
import io.taskmigo.ticket.discussion.application.api.CommentAccess;
import io.taskmigo.ticket.discussion.application.api.CommentInfo;
import io.taskmigo.ticket.discussion.application.api.CommentLocation;
import io.taskmigo.ticket.discussion.application.api.SortDirection;
import io.taskmigo.ticket.discussion.domain.Comment;
import io.taskmigo.ticket.discussion.domain.CommentEvent;
import io.taskmigo.ticket.discussion.domain.CommentRevision;
import io.taskmigo.ticket.discussion.domain.Discussion;
import java.time.Instant;
import java.util.List;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Repository;

@Repository
class JpaTicketDiscussionRepositoryAdapter implements TicketDiscussionRepository {

    private final JpaTicketRepository tickets;
    private final JpaTicketDiscussionRepository discussions;
    private final JpaTicketCommentRepository comments;
    private final JpaTicketCommentRevisionRepository revisions;
    private final JpaTicketCommentEventRepository events;
    private final List<CommentQuerySchema> commentSchemas;

    JpaTicketDiscussionRepositoryAdapter(
        JpaTicketRepository tickets,
        JpaTicketDiscussionRepository discussions,
        JpaTicketCommentRepository comments,
        JpaTicketCommentRevisionRepository revisions,
        JpaTicketCommentEventRepository events,
        List<CommentQuerySchema> commentSchemas
    ) {
        this.tickets = Objects.requireNonNull(tickets);
        this.discussions = Objects.requireNonNull(discussions);
        this.comments = Objects.requireNonNull(comments);
        this.revisions = Objects.requireNonNull(revisions);
        this.events = Objects.requireNonNull(events);
        this.commentSchemas = List.copyOf(commentSchemas);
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
    public OffsetPage<Discussion> list(UUID ticketId, SortDirection direction, int page, int perPage) {
        Page<TicketDiscussionEntity> result = this.discussions.findByTicketId(
            ticketId,
            PageRequest.of(page - 1, perPage, byCreation(direction))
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
    public OffsetPage<Comment> listComments(UUID discussionId, SortDirection direction, int page, int perPage) {
        Page<TicketCommentEntity> result = this.comments.findByDiscussionId(
            discussionId,
            PageRequest.of(page - 1, perPage, byCreation(direction))
        );
        return new OffsetPage<>(
            result.getContent().stream().map(TicketCommentEntity::toDomain).toList(),
            result.getTotalElements(),
            result.getTotalPages()
        );
    }

    @Override
    public Optional<CommentLocation> locateComment(UUID organizationId, UUID commentId) {
        return this.comments
            .findById(commentId)
            .flatMap(comment -> this.discussions.findById(comment.discussionId))
            .map(TicketDiscussionEntity::toDomain)
            .filter(discussion ->
                this.tickets.findByIdAndOrganizationId(discussion.ticketId(), organizationId).isPresent()
            )
            .map(discussion -> new CommentLocation(discussion.ticketId(), discussion.id()));
    }

    @Override
    public Optional<Comment> findComment(UUID commentId) {
        return this.comments.findById(commentId).map(TicketCommentEntity::toDomain);
    }

    @Override
    public Optional<Comment> findComment(UUID discussionId, UUID commentId) {
        return this.comments.findByIdAndDiscussionId(commentId, discussionId).map(TicketCommentEntity::toDomain);
    }

    @Override
    public Optional<Comment> lockComment(UUID commentId) {
        return this.comments.findFirstById(commentId).map(TicketCommentEntity::toDomain);
    }

    @Override
    public void updateComment(Comment comment) {
        this.comments.findById(comment.id()).orElseThrow().update(comment);
    }

    @Override
    public void addRevision(CommentRevision revision) {
        this.revisions.save(new TicketCommentRevisionEntity(revision));
    }

    @Override
    public List<CommentRevision> revisions(UUID commentId) {
        return this.revisions
            .findByCommentIdOrderByRevisionNumber(commentId)
            .stream()
            .map(TicketCommentRevisionEntity::toDomain)
            .toList();
    }

    @Override
    public void removeRevisions(UUID commentId) {
        this.revisions.deleteByCommentId(commentId);
    }

    @Override
    public void addEvent(CommentEvent event) {
        this.events.save(new TicketCommentEventEntity(event));
    }

    @Override
    public List<UUID> expiredComments(Instant time, int limit) {
        return this.comments
            .findByDeletedAtNotNullAndPurgedAtIsNullAndExpiresAtLessThanEqualOrderByExpiresAt(time, Limit.of(limit))
            .stream()
            .map(comment -> comment.id)
            .toList();
    }

    @Override
    public Set<UUID> matching(List<UUID> commentIds, CommentAccess.Grant grant) {
        ObjectAuthorizationPredicate<CommentInfo> predicate = grant.predicate();
        Specification<TicketCommentEntity> authorization;
        if (predicate instanceof ObjectAuthorizationPredicateModel model) {
            CommentQuerySchema schema = this.commentSchemas
                .stream()
                .filter(candidate -> candidate.identity(grant.context()).equals(model.schemaIdentity()))
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Unknown comment authorization schema"));
            authorization = new JpaObjectAuthorizationPredicateBinder<>(CommentInfo.class, schema).bind(
                predicate,
                grant.context()
            );
        } else if (predicate.isAlwaysTrue()) {
            authorization = (root, query, builder) -> builder.conjunction();
        } else if (predicate.isAlwaysFalse()) {
            return Set.of();
        } else {
            throw new IllegalArgumentException("Unsupported comment Object Authorization Predicate implementation");
        }
        Specification<TicketCommentEntity> requested = (root, query, builder) ->
            root.get(TicketCommentEntity_.id).in(commentIds);
        return this.comments
            .findAll(requested.and(authorization))
            .stream()
            .map(comment -> comment.id)
            .collect(Collectors.toUnmodifiableSet());
    }

    private static Sort byCreation(SortDirection direction) {
        Sort.Direction order = direction == SortDirection.OLDEST_FIRST ? Sort.Direction.ASC : Sort.Direction.DESC;
        return Sort.by(order, "createdAt", "id");
    }
}
