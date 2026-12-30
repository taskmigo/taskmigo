package io.taskmigo.web.api.v0.organization;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.context.ApplicationContext;
import org.springframework.test.context.TestPropertySource;

/// Records in the ACL log whose record was changed, although the path also names the record.
@TestPropertySource(properties = "taskmigo.acl-log.recording=true")
@Tag("feature/access")
@Tag("feature/organizations")
@Tag("feature/people")
class OrganizationPeopleAclLogIntegrationTest extends OrganizationPeopleTestSupport {

    OrganizationPeopleAclLogIntegrationTest(ApplicationContext context) {
        super(context);
    }

    @Test
    @Tag("requirement:AUTHORIZATION-FR-0012")
    @DisplayName("names the person of a changed record and tells a hidden one as refused")
    void shouldNameThePerson() {
        UUID person = this.person();
        UUID hidden = this.person();
        UUID record = this.joined(this.organization, person, today().plusDays(9), null);
        UUID other = this.joined(this.organization, hidden, today().plusDays(9), null);
        UUID clerk = this.person();
        String path = PEOPLE + "/[^/]+/memberships/[^/]+";
        List<Map<String, Object>> statements = new ArrayList<>(allow("remove", "DELETE", path));
        String named = "object.username == \"" + this.username(hidden) + "\"";
        statements.add(object("remove_hidden", "deny", "DELETE", path, named));
        this.permit(this.organization, clerk, statements);

        Answer refused = this.remove(this.organization, clerk, hidden, MEMBERSHIPS, other);
        Answer removed = this.remove(this.organization, clerk, person, MEMBERSHIPS, record);

        assertThat(refused.status()).isEqualTo(404);
        assertThat(removed.status()).isEqualTo(200);
        assertThat(this.logged(removed)).containsEntry("object_id", person).containsEntry("allowed", true);
        assertThat(this.logged(refused)).containsEntry("object_id", hidden).containsEntry("allowed", false);
    }

    private Map<String, @Nullable Object> logged(Answer answer) {
        String query = "select object_id, allowed from acl_log_entries where request_id = ?";
        UUID request = UUID.fromString(answer.requestId());
        return await()
            .atMost(Duration.ofSeconds(15))
            .until(() -> this.jdbc.queryForList(query, request), rows -> !rows.isEmpty())
            .getFirst();
    }
}
