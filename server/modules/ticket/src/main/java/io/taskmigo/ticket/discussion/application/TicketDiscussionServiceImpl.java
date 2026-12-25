package io.taskmigo.ticket.discussion.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChanges;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.foundation.GraphemeCount;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.ticket.application.TicketQueryRepository;
import io.taskmigo.ticket.discussion.application.api.CommentInfo;
import io.taskmigo.ticket.discussion.application.api.DiscussionInfo;
import io.taskmigo.ticket.discussion.application.api.TicketDiscussionException;
import io.taskmigo.ticket.discussion.application.api.TicketDiscussionService;
import io.taskmigo.ticket.discussion.application.api.TicketVisibility;
import io.taskmigo.ticket.discussion.domain.Comment;
import io.taskmigo.ticket.discussion.domain.Discussion;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Objects;
import java.util.UUID;
import org.springframework.transaction.annotation.Transactional;

/// Adds and lists discussions and comments for callers who may view the Ticket.
@Transactional
public class TicketDiscussionServiceImpl implements TicketDiscussionService {

    static final String DISCUSSION_ENTITY_TYPE = "ticket_discussion";
    static final String COMMENT_ENTITY_TYPE = "ticket_comment";

    private final TicketQueryRepository tickets;
    private final TicketDiscussionRepository discussions;
    private final AuditRecorder audits;
    private final Clock clock;

    public TicketDiscussionServiceImpl(
        TicketQueryRepository tickets,
        TicketDiscussionRepository discussions,
        AuditRecorder audits,
        Clock clock
    ) {
        this.tickets = Objects.requireNonNull(tickets);
        this.discussions = Objects.requireNonNull(discussions);
        this.audits = Objects.requireNonNull(audits);
        this.clock = Objects.requireNonNull(clock);
    }

    @Transactional(readOnly = true)
    @Override
    public OffsetPage<DiscussionInfo> list(UUID ticketId, TicketVisibility visibility, int page, int perPage) {
        this.requireVisible(ticketId, visibility);
        OffsetPage<Discussion> result = this.discussions.list(ticketId, page, perPage);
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
        int page,
        int perPage
    ) {
        this.requireDiscussion(ticketId, discussionId, visibility);
        OffsetPage<Comment> result = this.discussions.listComments(discussionId, page, perPage);
        return new OffsetPage<>(
            result
                .items()
                .stream()
                .map(comment -> new CommentInfo(comment.id(), comment.body(), comment.createdBy(), comment.createdAt()))
                .toList(),
            result.totalItems(),
            result.totalPages()
        );
    }

    @Override
    public UUID addComment(UUID ticketId, UUID discussionId, String body, UUID actorId, TicketVisibility visibility) {
        Objects.requireNonNull(actorId);
        requireText(body, "Comment", MAX_TEXT_LENGTH);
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

    private void requireVisible(UUID ticketId, TicketVisibility visibility) {
        if (this.tickets.findAuthorized(ticketId, visibility.predicate(), visibility.context()).isEmpty()) {
            throw new TicketDiscussionException(DomainFailureType.NOT_FOUND, "Unknown or unauthorized Ticket");
        }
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
