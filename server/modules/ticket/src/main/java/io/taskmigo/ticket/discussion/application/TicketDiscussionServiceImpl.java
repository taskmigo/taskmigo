package io.taskmigo.ticket.discussion.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChanges;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.foundation.GraphemeCount;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.ticket.application.TicketQueryRepository;
import io.taskmigo.ticket.discussion.application.api.CommentAccess;
import io.taskmigo.ticket.discussion.application.api.CommentInfo;
import io.taskmigo.ticket.discussion.application.api.CommentLocation;
import io.taskmigo.ticket.discussion.application.api.CommentRevisionInfo;
import io.taskmigo.ticket.discussion.application.api.CommentTarget;
import io.taskmigo.ticket.discussion.application.api.DiscussionInfo;
import io.taskmigo.ticket.discussion.application.api.SortDirection;
import io.taskmigo.ticket.discussion.application.api.TicketDiscussionException;
import io.taskmigo.ticket.discussion.application.api.TicketDiscussionService;
import io.taskmigo.ticket.discussion.application.api.TicketVisibility;
import io.taskmigo.ticket.discussion.domain.Comment;
import io.taskmigo.ticket.discussion.domain.CommentEvent;
import io.taskmigo.ticket.discussion.domain.CommentRevision;
import io.taskmigo.ticket.discussion.domain.Discussion;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

/// Adds, lists and changes discussions and comments for callers who may view the Ticket.
@Transactional
public class TicketDiscussionServiceImpl implements TicketDiscussionService {

    static final String DISCUSSION_ENTITY_TYPE = "ticket_discussion";
    static final String COMMENT_ENTITY_TYPE = "ticket_comment";
    private final TicketQueryRepository tickets;
    private final TicketDiscussionRepository discussions;
    private final AuditRecorder audits;
    private final WorkOwnershipService ownership;
    private final Clock clock;

    public TicketDiscussionServiceImpl(
        TicketQueryRepository tickets,
        TicketDiscussionRepository discussions,
        AuditRecorder audits,
        WorkOwnershipService ownership,
        Clock clock
    ) {
        this.tickets = Objects.requireNonNull(tickets);
        this.discussions = Objects.requireNonNull(discussions);
        this.audits = Objects.requireNonNull(audits);
        this.ownership = Objects.requireNonNull(ownership);
        this.clock = Objects.requireNonNull(clock);
    }

    @Transactional(readOnly = true)
    @Override
    public OffsetPage<DiscussionInfo> list(
        UUID ticketId,
        TicketVisibility visibility,
        SortDirection direction,
        int page,
        int perPage
    ) {
        this.requireVisible(ticketId, visibility);
        OffsetPage<Discussion> result = this.discussions.list(ticketId, direction, page, perPage);
        return new OffsetPage<>(
            result.items().stream().map(TicketDiscussionServiceImpl::toInfo).toList(),
            result.totalItems(),
            result.totalPages()
        );
    }

    @Transactional(readOnly = true)
    @Override
    public DiscussionInfo read(UUID ticketId, UUID discussionId, TicketVisibility visibility) {
        return toInfo(this.requireDiscussion(ticketId, discussionId, visibility));
    }

    @Override
    public UUID create(UUID ticketId, String title, String description, UUID actorId, TicketVisibility visibility) {
        Objects.requireNonNull(actorId);
        requireText(title, "Discussion title", MAX_TITLE_LENGTH);
        requireText(description, "Discussion description", MAX_TEXT_LENGTH);
        this.ownership.requireWritable(visibility.owner());
        this.requireVisible(ticketId, visibility);
        UUID id = UUID.randomUUID();
        this.discussions.insert(Discussion.start(id, ticketId, title, description, actorId, this.now()));
        this.audits.record(DISCUSSION_ENTITY_TYPE, id, AuditOperation.CREATE, () ->
            AuditChanges.builder()
                .changed("ticketId", null, ticketId.toString())
                .changed("title", null, title)
                .changed("description", null, description)
                .build()
        );
        return id;
    }

    @Transactional(readOnly = true)
    @Override
    public OffsetPage<CommentInfo> listComments(
        UUID ticketId,
        UUID discussionId,
        TicketVisibility visibility,
        SortDirection direction,
        int page,
        int perPage
    ) {
        this.requireDiscussion(ticketId, discussionId, visibility);
        OffsetPage<Comment> result = this.discussions.listComments(discussionId, direction, page, perPage);
        Instant now = this.now();
        return new OffsetPage<>(
            result
                .items()
                .stream()
                .map(comment -> toInfo(comment, now))
                .toList(),
            result.totalItems(),
            result.totalPages()
        );
    }

    @Override
    public UUID addComment(UUID ticketId, UUID discussionId, String body, UUID actorId, TicketVisibility visibility) {
        Objects.requireNonNull(actorId);
        requireText(body, "Comment", MAX_TEXT_LENGTH);
        this.ownership.requireWritable(visibility.owner());
        this.requireVisible(ticketId, visibility);
        Discussion discussion = this.discussions
            .lock(ticketId, discussionId)
            .orElseThrow(TicketDiscussionServiceImpl::unknownDiscussion);

        // Server clocks differ slightly; a comment must never be ordered before the one it follows.
        Instant now = this.now();
        Instant createdAt = now.isAfter(discussion.lastActivityAt()) ? now : discussion.lastActivityAt().plusMillis(1);
        UUID id = UUID.randomUUID();
        this.discussions.addComment(
            discussion.commentedAt(createdAt),
            new Comment(id, discussionId, body, actorId, createdAt)
        );
        this.audits.record(COMMENT_ENTITY_TYPE, id, AuditOperation.CREATE, () ->
            AuditChanges.builder()
                .changed("ticketId", null, ticketId.toString())
                .changed("discussionId", null, discussionId.toString())
                .changed("body", null, body)
                .build()
        );
        return id;
    }

    @Transactional(readOnly = true)
    @Override
    public CommentLocation locate(OwnershipContext owner, UUID commentId) {
        return this.discussions
            .locateComment(owner.organizationId(), commentId)
            .orElseThrow(TicketDiscussionServiceImpl::unknownComment);
    }

    @Transactional(readOnly = true)
    @Override
    public Set<UUID> reachable(List<UUID> commentIds, CommentAccess access) {
        CommentAccess.Grant others = access.others();
        return others == null || commentIds.isEmpty() ? Set.of() : this.discussions.matching(commentIds, others);
    }

    @Override
    public void editComment(CommentTarget target, String body, long version, CommentAccess access) {
        requireText(body, "Comment", MAX_TEXT_LENGTH);
        Comment comment = this.lockForChange(target, access);
        String current = comment.body();
        if (comment.deletion() != null || current == null) {
            throw conflict("A deleted comment cannot be edited");
        }
        if (body.equals(current)) {
            return;
        }
        if (comment.version() != version) {
            throw conflict("The comment changed since it was read");
        }
        List<CommentRevision> revisions = this.discussions.revisions(comment.id());
        if (revisions.isEmpty()) {
            this.discussions.addRevision(
                new CommentRevision(comment.id(), 1, current, comment.createdBy(), comment.createdAt())
            );
        }
        int number = revisions.isEmpty() ? 2 : revisions.getLast().number() + 1;
        Instant now = this.now();
        this.discussions.updateComment(comment.edited(body, now));
        this.discussions.addRevision(new CommentRevision(comment.id(), number, body, access.actorId(), now));
        // The text stays in the revision history, which the purge removes; the audit records only the fact.
        this.audit(target, AuditOperation.UPDATE, "revision", number - 1, number);
    }

    @Override
    public void deleteComment(CommentTarget target, int retentionDays, CommentAccess access) {
        if (retentionDays < 1) {
            throw new IllegalArgumentException("Comment retention must be at least one day");
        }
        Comment comment = this.lockForChange(target, access);
        if (comment.deletion() != null) {
            throw conflict("The comment is already deleted");
        }
        Instant now = this.now();
        Comment deleted = comment.deleted(access.actorId(), now, retentionDays);
        this.discussions.updateComment(deleted);
        this.discussions.addEvent(
            new CommentEvent(
                comment.id(),
                CommentEvent.Kind.DELETED,
                access.actorId(),
                now,
                Objects.requireNonNull(deleted.deletion())
            )
        );
        this.audit(target, AuditOperation.DELETE, "deleted", false, true);
    }

    @Override
    public void restoreComment(CommentTarget target, CommentAccess access) {
        Comment comment = this.lockForChange(target, access);
        Comment.Deletion deletion = comment.deletion();
        Instant now = this.now();
        if (deletion == null) {
            throw conflict("The comment is not deleted");
        }
        if (!deletion.restorableAt(now)) {
            throw conflict("The retention of the comment expired");
        }
        this.discussions.updateComment(comment.restored());
        this.discussions.addEvent(
            new CommentEvent(comment.id(), CommentEvent.Kind.RESTORED, access.actorId(), now, deletion)
        );
        this.audit(target, AuditOperation.UPDATE, "deleted", true, false);
    }

    @Transactional(readOnly = true)
    @Override
    public List<CommentRevisionInfo> listRevisions(CommentTarget target) {
        this.requireDiscussion(target.ticketId(), target.discussionId(), target.visibility());
        Comment comment = this.discussions
            .findComment(target.discussionId(), target.commentId())
            .filter(found -> found.deletion() == null)
            .orElseThrow(TicketDiscussionServiceImpl::unknownComment);
        return this.discussions
            .revisions(comment.id())
            .stream()
            .map(revision ->
                new CommentRevisionInfo(revision.number(), revision.body(), revision.editorId(), revision.createdAt())
            )
            .toList();
    }

    /// Locks the comment and requires that it belongs to the discussion and that the caller may change it.
    private Comment lockForChange(CommentTarget target, CommentAccess access) {
        // A comment of a hidden Ticket answers like an unknown one.
        if (!this.visible(target.ticketId(), target.visibility())) {
            throw unknownComment();
        }
        this.requireDiscussion(target.ticketId(), target.discussionId(), target.visibility());
        this.ownership.requireWritable(target.visibility().owner());
        Comment comment = this.discussions
            .lockComment(target.commentId())
            .filter(found -> found.discussionId().equals(target.discussionId()))
            .orElseThrow(TicketDiscussionServiceImpl::unknownComment);
        boolean allowed =
            comment.createdBy().equals(access.actorId()) ||
            this.reachable(List.of(comment.id()), access).contains(comment.id());
        if (!allowed) {
            throw unknownComment();
        }
        return comment;
    }

    private void audit(CommentTarget target, AuditOperation operation, String field, Object before, Object after) {
        this.audits.record(COMMENT_ENTITY_TYPE, target.commentId(), operation, () ->
            AuditChanges.builder()
                .changed("ticketId", null, target.ticketId().toString())
                .changed("discussionId", null, target.discussionId().toString())
                .changed(field, before, after)
                .build()
        );
    }

    private void requireVisible(UUID ticketId, TicketVisibility visibility) {
        if (!this.visible(ticketId, visibility)) {
            throw new TicketDiscussionException(DomainFailureType.NOT_FOUND, "Unknown or unauthorized Ticket");
        }
    }

    private boolean visible(UUID ticketId, TicketVisibility visibility) {
        UUID organizationId = visibility.owner().organizationId();
        return this.tickets
            .findAuthorized(organizationId, ticketId, visibility.predicate(), visibility.context())
            .isPresent();
    }

    private Discussion requireDiscussion(UUID ticketId, UUID discussionId, TicketVisibility visibility) {
        this.requireVisible(ticketId, visibility);
        return this.discussions
            .find(ticketId, discussionId)
            .orElseThrow(TicketDiscussionServiceImpl::unknownDiscussion);
    }

    private static TicketDiscussionException unknownDiscussion() {
        return new TicketDiscussionException(DomainFailureType.NOT_FOUND, "Unknown discussion");
    }

    private static TicketDiscussionException unknownComment() {
        return new TicketDiscussionException(DomainFailureType.NOT_FOUND, "Unknown comment");
    }

    private static TicketDiscussionException conflict(String message) {
        return new TicketDiscussionException(DomainFailureType.CONFLICT, message);
    }

    private static void requireText(String text, String label, int maxLength) {
        if (text.isBlank()) {
            throw new TicketDiscussionException(DomainFailureType.INVALID_INPUT, label + " must not be blank");
        }
        if (GraphemeCount.of(text) > maxLength) {
            throw new TicketDiscussionException(
                DomainFailureType.INVALID_INPUT,
                label + " must have at most " + maxLength + " characters"
            );
        }
    }

    private static CommentInfo toInfo(Comment comment, Instant now) {
        Comment.Deletion deletion = comment.deletion();
        return new CommentInfo(
            comment.id(),
            deletion == null ? comment.body() : null,
            comment.createdBy(),
            comment.createdAt(),
            comment.version(),
            deletion == null ? comment.editedAt() : null,
            deletion == null
                ? null
                : new CommentInfo.Deletion(
                      deletion.deletedAt(),
                      deletion.deletedBy(),
                      deletion.expiresAt(),
                      deletion.purgedAt() != null,
                      deletion.restorableAt(now)
                  )
        );
    }

    private static DiscussionInfo toInfo(Discussion discussion) {
        return new DiscussionInfo(
            discussion.id(),
            discussion.title(),
            discussion.description(),
            discussion.createdBy(),
            discussion.createdAt(),
            discussion.lastActivityAt(),
            discussion.commentCount()
        );
    }

    private Instant now() {
        return this.clock.instant().truncatedTo(ChronoUnit.MILLIS);
    }
}
