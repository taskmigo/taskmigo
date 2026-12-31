package io.taskmigo.organization.persistence;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import io.taskmigo.testing.postgres.ResettablePostgresTest;
import java.util.UUID;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringBootConfiguration;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestConstructor;

@ResettablePostgresTest
@SpringBootTest(classes = OrganizationProjectPersistenceIntegrationTest.TestApplication.class)
@TestConstructor(autowireMode = TestConstructor.AutowireMode.ALL)
@Tag("feature/organizations")
class OrganizationProjectPersistenceIntegrationTest {

    private final JdbcTemplate jdbc;

    OrganizationProjectPersistenceIntegrationTest(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /**
     * Verifies that Organization identity is global, a Project needs an existing first owner and its key is unique among
     * the Projects of each Organization.
     *
     * Given: two Organizations, a repeated Organization key, a Project key already used by the first Organization, and
     * an unknown parent ID.
     * Expect: the repeated Organization key, unknown parent, and duplicate Project key in one Organization are
     * rejected, while the same Project key in the second Organization is stored successfully.
     */
    @Tag("testcase:WORKSPACE-TC-0030:rTTCm2AP")
    @Test
    @Tag("requirement:WORKSPACE-BR-0001")
    @Tag("requirement:WORKSPACE-AC-0002")
    @DisplayName("enforces Organization identity and Project parent and local-key constraints")
    void shouldEnforceProjectParentAndLocalIdentityWhenRowsAreStored() {
        // Arrange
        UUID firstOrganization = insertOrganization("first-organization");
        UUID secondOrganization = insertOrganization("second-organization");
        UUID missingOrganization = UUID.randomUUID();

        // Act + Assert
        assertThatThrownBy(() -> insertOrganization("first-organization")).isInstanceOf(
            DataIntegrityViolationException.class
        );

        assertThatThrownBy(() -> insertProject(missingOrganization, "delivery")).isInstanceOf(
            DataIntegrityViolationException.class
        );

        insertProject(firstOrganization, "delivery");

        assertThatThrownBy(() -> insertProject(firstOrganization, "delivery")).isInstanceOf(
            DataIntegrityViolationException.class
        );

        insertProject(secondOrganization, "delivery");

        assertThat(this.jdbc.queryForObject("select count(*) from project_organizations", Long.class)).isEqualTo(2L);
    }

    private UUID insertOrganization(String key) {
        UUID id = UUID.randomUUID();
        this.jdbc.update(
            "insert into organizations (id, organization_key, name, created_at) values (?, ?, ?, current_timestamp)",
            id,
            key,
            key
        );
        return id;
    }

    private void insertProject(UUID organizationId, String key) {
        UUID id = UUID.randomUUID();
        this.jdbc.update(
            """
            insert into projects (id, organization_id, project_key, name, created_at)
            values (?, ?, ?, ?, current_timestamp)
            """,
            id,
            organizationId,
            key,
            key
        );
        this.jdbc.update(
            """
            insert into project_organizations (project_id, organization_id, participation_role, project_key)
            values (?, ?, 'OWNER', ?)
            """,
            id,
            organizationId,
            key
        );
    }

    @SpringBootConfiguration
    @EnableAutoConfiguration
    static class TestApplication {}
}
