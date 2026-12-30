package io.taskmigo.ticket.discussion.application;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.foundation.DomainFailureType;
import io.taskmigo.organization.application.api.WorkOwnershipService;
import io.taskmigo.organization.model.OwnershipContext;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.ticket.application.TicketQueryRepository;
import io.taskmigo.ticket.application.api.TicketInfo;
import io.taskmigo.ticket.discussion.application.api.SortDirection;
import io.taskmigo.ticket.discussion.application.api.TicketDiscussionException;
import io.taskmigo.ticket.discussion.application.api.TicketDiscussionService;
import io.taskmigo.ticket.discussion.application.api.TicketVisibility;
import io.taskmigo.ticket.discussion.domain.Comment;
import io.taskmigo.ticket.discussion.domain.Discussion;
import io.taskmigo.ticket.domain.Ticket;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
@Tag("feature/audit")
@Tag("feature/tickets")
class TicketDiscussionServiceUnitTest {

    private static final OwnershipContext OWNER = OwnershipContext.defaultOrganization();

    private static final Instant NOW = Instant.parse("2026-12-25T03:00:00.123456Z");
    private static final Instant NOW_STORED = Instant.parse("2026-12-25T03:00:00.123Z");
    private static final UUID TICKET = UUID.randomUUID();
    private static final UUID DISCUSSION = UUID.randomUUID();
    private static final UUID ACTOR = UUID.randomUUID();

    /// One user-perceived character of eight UTF-16 units.
    private static final String FAMILY = "👨‍👩‍👧";

    @Mock
    private TicketQueryRepository tickets;

    @Mock
    private TicketDiscussionRepository discussions;

    @Mock
    private WorkOwnershipService ownership;

    @Mock
    private ObjectAuthorizationPredicate<TicketInfo> predicate;

    private final List<RecordedAudit> audits = new ArrayList<>();
    private TicketVisibility visibility;
    private TicketDiscussionService service;

    @BeforeEach
    void setUp() {
        AuditRecorder recorder = (entityType, entityId, operation, changes) ->
            this.audits.add(new RecordedAudit(entityType, entityId, operation, changes.get()));
        this.visibility = new TicketVisibility(OWNER, this.predicate, QueryFieldContext.empty());
        this.service = new TicketDiscussionServiceImpl(
            this.tickets,
            this.discussions,
            recorder,
            this.ownership,
            Clock.fixed(NOW, ZoneOffset.UTC)
        );
        Ticket ticket = Ticket.create(
            TICKET,
            OWNER.organizationId(),
            UUID.randomUUID(),
            UUID.randomUUID(),
            "Ticket",
            "OPEN",
            ACTOR,
            NOW
        );
        lenient()
            .when(
                this.tickets.findAuthorized(OWNER.organizationId(), TICKET, this.predicate, this.visibility.context())
            )
            .thenReturn(Optional.of(ticket));
    }

    /**
     * Verifies that a new discussion keeps what the person wrote and is recorded in the audit log.
     *
     * Given: a visible Ticket, a title and a Markdown description.
     * Expect: a discussion without comments whose latest activity is its creation, and one CREATE audit event.
     */
    @Tag("testcase:AUDIT-TC-0007:BJdYo4OL")
    @Test
    @Tag("requirement:TICKET-FR-0008")
    @DisplayName("starts a discussion with its first activity at creation")
    void shouldStartDiscussionWhenTicketIsVisible() {
        // Act
        UUID id = this.service.create(TICKET, "Root cause", "Seen **twice**", ACTOR, this.visibility);

        // Assert
        verify(this.discussions).insert(
            new Discussion(id, TICKET, "Root cause", "Seen **twice**", ACTOR, NOW_STORED, NOW_STORED, 0)
        );
        assertThat(this.audits).containsExactly(
            new RecordedAudit(
                "ticket_discussion",
                id.toString(),
                AuditOperation.CREATE,
                List.of(
                    AuditChange.visible("ticketId", null, TICKET.toString()),
                    AuditChange.visible("title", null, "Root cause"),
                    AuditChange.visible("description", null, "Seen **twice**")
                )
            )
        );
    }

    /**
     * Verifies that a comment becomes the latest activity of its discussion.
     *
     * Given: a discussion with two comments, last active one minute ago.
     * Expect: the comment is stored with the current time, the discussion counts three comments, and one CREATE audit
     * event is recorded.
     */
    @Tag("testcase:AUDIT-TC-0007:BJdYo4OL")
    @Test
    @Tag("requirement:TICKET-FR-0009")
    @DisplayName("counts a comment as the latest activity of its discussion")
    void shouldMoveLatestActivityWhenCommentIsAdded() {
        // Arrange
        Discussion before = discussion(NOW.minusSeconds(60), 2);
        when(this.discussions.lock(TICKET, DISCUSSION)).thenReturn(Optional.of(before));

        // Act
        UUID id = this.service.addComment(TICKET, DISCUSSION, "Same here", ACTOR, this.visibility);

        // Assert
        verify(this.discussions).addComment(
            before.commentedAt(NOW_STORED),
            new Comment(id, DISCUSSION, "Same here", ACTOR, NOW_STORED)
        );
        assertThat(before.commentedAt(NOW_STORED).commentCount()).isEqualTo(3);
        assertThat(this.audits)
            .singleElement()
            .satisfies(audit -> {
                assertThat(audit.entityType()).isEqualTo("ticket_comment");
                assertThat(audit.entityId()).isEqualTo(id.toString());
                assertThat(audit.changes()).contains(AuditChange.visible("body", null, "Same here"));
            });
    }

    /**
     * Verifies that comments stay in the order in which they were added when two servers disagree about the time.
     *
     * Given: a discussion whose latest activity is five seconds ahead of this server's clock.
     * Expect: the comment is stored one millisecond after that activity instead of before it.
     */
    @Tag("testcase:TICKETS-TC-0044:iI2hna5C")
    @Test
    @Tag("requirement:TICKET-FR-0009")
    @DisplayName("never orders a comment before the one it follows")
    void shouldKeepOrderWhenClockIsBehindLatestActivity() {
        // Arrange
        Instant ahead = NOW_STORED.plusSeconds(5);
        Discussion before = discussion(ahead, 1);
        when(this.discussions.lock(TICKET, DISCUSSION)).thenReturn(Optional.of(before));

        // Act
        UUID id = this.service.addComment(TICKET, DISCUSSION, "Later", ACTOR, this.visibility);

        // Assert
        Instant expected = ahead.plusMillis(1);
        verify(this.discussions).addComment(
            before.commentedAt(expected),
            new Comment(id, DISCUSSION, "Later", ACTOR, expected)
        );
    }

    /**
     * Verifies that length limits count what a person perceives as one character.
     *
     * Given: a title of 200 and a description of 10,000 family emoji, each made of several code points.
     * Expect: both are accepted.
     */
    @Tag("testcase:TICKETS-TC-0045:3Mh3tiuS")
    @Test
    @Tag("requirement:TICKET-FR-0008")
    @Tag("requirement:GENERAL-FR-0001")
    @DisplayName("accepts texts of exactly the longest length")
    void shouldAcceptTextsWhenLengthEqualsLimit() {
        // Act
        this.service.create(TICKET, FAMILY.repeat(200), FAMILY.repeat(10_000), ACTOR, this.visibility);

        // Assert
        verify(this.discussions).insert(any());
    }

    /**
     * Verifies that a discussion and a comment always say something and stay within their limits.
     *
     * Given: blank texts, a title of 201 characters, and a description and a comment of 10,001 characters.
     * Expect: every attempt fails with INVALID_INPUT; nothing is stored or audited.
     */
    @Tag("testcase:TICKETS-TC-0045:3Mh3tiuS")
    @Test
    @Tag("requirement:TICKET-FR-0008")
    @Tag("requirement:TICKET-FR-0009")
    @DisplayName("rejects blank and too long texts")
    void shouldRejectTextsWhenBlankOrTooLong() {
        // Arrange
        String tooLong = "a".repeat(10_001);

        // Act + Assert
        this.assertInvalidDiscussion(" \n", "Description");
        this.assertInvalidDiscussion("Title", "\t ");
        this.assertInvalidDiscussion("a".repeat(201), "Description");
        this.assertInvalidDiscussion("Title", tooLong);
        assertFailure(
            () -> this.service.addComment(TICKET, DISCUSSION, " ", ACTOR, this.visibility),
            DomainFailureType.INVALID_INPUT
        );
        assertFailure(
            () -> this.service.addComment(TICKET, DISCUSSION, tooLong, ACTOR, this.visibility),
            DomainFailureType.INVALID_INPUT
        );
        verifyNoInteractions(this.discussions);
        assertThat(this.audits).isEmpty();
    }

    /**
     * Verifies that nobody learns about or adds to the discussions of a Ticket they may not view.
     *
     * Given: a Ticket that the caller's Object Authorization hides.
     * Expect: every operation fails with NOT_FOUND before it reaches the stored discussions.
     */
    @ParameterizedTest(name = "{0}")
    @ValueSource(strings = { "list", "read", "create", "listComments", "addComment" })
    @Tag("requirement:TICKET-FR-0010")
    @DisplayName("hides discussions together with their Ticket")
    void shouldFailWithNotFoundWhenTicketIsNotVisible(String operation) {
        // Arrange
        UUID hidden = UUID.randomUUID();
        when(
            this.tickets.findAuthorized(OWNER.organizationId(), hidden, this.predicate, this.visibility.context())
        ).thenReturn(Optional.empty());

        // Act + Assert
        assertFailure(() -> this.call(operation, hidden), DomainFailureType.NOT_FOUND);
        verifyNoInteractions(this.discussions);
        assertThat(this.audits).isEmpty();
    }

    private void call(String operation, UUID ticketId) {
        switch (operation) {
            case "list" -> this.service.list(ticketId, this.visibility, SortDirection.NEWEST_FIRST, 1, 20);
            case "read" -> this.service.read(ticketId, DISCUSSION, this.visibility);
            case "create" -> this.service.create(ticketId, "Title", "Description", ACTOR, this.visibility);
            case "listComments" -> this.service.listComments(
                ticketId,
                DISCUSSION,
                this.visibility,
                SortDirection.OLDEST_FIRST,
                1,
                20
            );
            case "addComment" -> this.service.addComment(ticketId, DISCUSSION, "Comment", ACTOR, this.visibility);
            default -> throw new IllegalArgumentException(operation);
        }
    }

    private void assertInvalidDiscussion(String title, String description) {
        assertFailure(
            () -> this.service.create(TICKET, title, description, ACTOR, this.visibility),
            DomainFailureType.INVALID_INPUT
        );
    }

    private static void assertFailure(Runnable action, DomainFailureType type) {
        assertThatThrownBy(action::run).isInstanceOfSatisfying(TicketDiscussionException.class, exception ->
            assertThat(exception.type()).isEqualTo(type)
        );
    }

    private static Discussion discussion(Instant lastActivityAt, long commentCount) {
        return new Discussion(
            DISCUSSION,
            TICKET,
            "Title",
            "Description",
            ACTOR,
            NOW.minusSeconds(3600),
            lastActivityAt,
            commentCount
        );
    }

    private record RecordedAudit(
        String entityType,
        String entityId,
        AuditOperation operation,
        List<AuditChange> changes
    ) {}
}
