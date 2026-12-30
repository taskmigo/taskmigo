package io.taskmigo.migration;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.lang.ArchRule;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;

@Tag("feature/architecture")
class MigrationPackageArchitectureUnitTest {

    /**
     * Verifies that retired generic architecture buckets cannot remain in the Migration executable.
     *
     * Given: Migration production classes after the responsibility-oriented package simplification.
     * Expect: no class resides under retired architecture or duplicate lifecycle package roots.
     */
    @Test
    @DisplayName("rejects retired Migration architecture vocabulary")
    void shouldRejectRetiredArchitectureVocabularyWhenMigrationPackagesAreChecked() {
        // Arrange
        JavaClasses classes = new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("io.taskmigo.migration");
        ArchRule rule = noClasses()
            .that()
            .resideInAPackage("io.taskmigo.migration..")
            .should()
            .resideInAnyPackage(
                "io.taskmigo.migration.application..",
                "io.taskmigo.migration.infrastructure..",
                "io.taskmigo.migration.bootstrap..",
                "io.taskmigo.migration.installation..",
                "io.taskmigo.migration.state..",
                "io.taskmigo.migration.oauth.."
            );

        // Act + Assert
        rule.check(classes);
    }

    /**
     * Verifies that managed-resource reconciliation consumes provider-owned provisioning boundaries.
     *
     * Given: the migration ManagedResourceReconciler production class.
     * Expect: it does not reach into Identity runtime capabilities or Access Control runtime/application/persistence APIs.
     */
    @Test
    @DisplayName("keeps managed-resource reconciliation on provider-owned provisioning boundaries")
    void shouldUseProvisioningBoundariesWhenManagedResourcesAreReconciled() {
        // Arrange
        JavaClasses classes = new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("io.taskmigo.migration");
        ArchRule rule = noClasses()
            .that()
            .resideInAPackage("io.taskmigo.migration.reconciliation.identityaccess..")
            .should()
            .dependOnClassesThat()
            .resideInAnyPackage(
                "io.taskmigo.identity.user..",
                "io.taskmigo.identity.group..",
                "io.taskmigo.identity.membership..",
                "io.taskmigo.authorization.role..",
                "io.taskmigo.authorization.statement.application..",
                "io.taskmigo.authorization.subject..",
                "io.taskmigo.authorization.request..",
                "io.taskmigo.authorization.object..",
                "io.taskmigo.authorization..adapter.."
            );

        // Act + Assert
        rule.check(classes);
    }

    /// The lifecycle pipeline must not depend on any business-specific resource or definition.
    @Test
    @DisplayName("keeps the migration pipeline independent of domain implementations")
    void shouldKeepPipelineIndependentOfDomainImplementations() {
        // Arrange
        JavaClasses classes = new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("io.taskmigo.migration");
        ArchRule rule = noClasses()
            .that()
            .haveSimpleName("MigrationPipeline")
            .should()
            .dependOnClassesThat()
            .resideInAnyPackage(
                "io.taskmigo.migration.install.ticket..",
                "io.taskmigo.migration.reconciliation.identityaccess..",
                "io.taskmigo.migration.reconciliation.oauth..",
                "io.taskmigo.migration.resource..",
                "io.taskmigo.identity..",
                "io.taskmigo.ticket.."
            );

        // Act + Assert
        rule.check(classes);
    }

    /**
     * Verifies that runtime code cannot bypass the approved linear-time regex engine by importing Java regex types.
     *
     * Given: production classes on the application classpath.
     * Expect: Taskmigo classes have no dependency on the Java backtracking regex package.
     */
    @Test
    @DisplayName("rejects Java backtracking regex dependencies in runtime production code")
    void shouldRejectJavaRegexWhenRuntimePackagesAreInspected() {
        // Arrange
        JavaClasses imported = new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("io.taskmigo");

        // Act + Assert
        noClasses()
            .that()
            .resideInAPackage("io.taskmigo..")
            .should()
            .dependOnClassesThat()
            .resideInAPackage("java.util.regex..")
            .check(imported);
    }
}
