package io.taskmigo.identity.affiliation.application;

import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.affiliation.AffiliationState;
import io.taskmigo.identity.affiliation.AffiliationType;
import io.taskmigo.identity.affiliation.DirectoryPerson;
import io.taskmigo.identity.affiliation.DirectoryRelationship;
import io.taskmigo.identity.affiliation.RelationshipType;
import io.taskmigo.identity.affiliation.application.api.OrganizationDirectoryService;
import io.taskmigo.identity.affiliation.domain.Affiliation;
import io.taskmigo.identity.affiliation.domain.Representation;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.application.internal.OrganizationPeopleDirectory;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Lets the database find, count and page the people whom a source shows, then reads the records of one page and puts
/// the relationships of each User together.
@Transactional(readOnly = true)
public class DefaultOrganizationDirectoryService implements OrganizationDirectoryService {

    private static final Comparator<DirectoryRelationship> ORDER = Comparator.comparing(DirectoryRelationship::type)
        .thenComparing(relationship -> String.valueOf(relationship.organizationId()))
        .thenComparing(relationship -> String.valueOf(relationship.projectId()));

    private final OrganizationPeopleDirectory people;
    private final AffiliationRepository affiliations;
    private final RepresentationRepository representations;
    private final Clock clock;

    public DefaultOrganizationDirectoryService(
        OrganizationPeopleDirectory people,
        AffiliationRepository affiliations,
        RepresentationRepository representations,
        Clock clock
    ) {
        this.people = people;
        this.affiliations = affiliations;
        this.representations = representations;
        this.clock = clock;
    }

    @Override
    public OffsetPage<DirectoryPerson> people(
        UUID rootId,
        List<OrganizationSource> organizations,
        List<ProjectSource> projects,
        Filter filter,
        int page,
        int perPage
    ) {
        LocalDate today = LocalDate.now(this.clock);
        OffsetPage<UserInfo> users = this.people.recorded(
            matching(organizations, projects, filter),
            affiliationType(filter.relationship()),
            today,
            filter.search(),
            page,
            perPage
        );
        Map<UUID, List<DirectoryRelationship>> relationships = this.relationships(
            organizations,
            projects,
            users.items().stream().map(UserInfo::id).collect(Collectors.toSet()),
            today
        );
        return new OffsetPage<>(
            users
                .items()
                .stream()
                .map(user -> person(rootId, user, relationships.getOrDefault(user.id(), List.of())))
                .toList(),
            users.totalItems(),
            users.totalPages()
        );
    }

    /// Returns the sources that can hold a relationship which the filter asks for.
    private static List<OrganizationPeopleDirectory.Recorded> matching(
        List<OrganizationSource> organizations,
        List<ProjectSource> projects,
        Filter filter
    ) {
        UUID organizationId = filter.organizationId();
        RelationshipType type = filter.relationship();
        List<OrganizationPeopleDirectory.Recorded> matching = new ArrayList<>();
        if (type != RelationshipType.PROJECT_MEMBER) {
            organizations
                .stream()
                .filter(source -> organizationId == null || source.organizationId().equals(organizationId))
                .forEach(source ->
                    matching.add(
                        new OrganizationPeopleDirectory.Recorded(source.organizationId(), null, source.visible())
                    )
                );
        }
        if (type == null || type == RelationshipType.PROJECT_MEMBER) {
            projects
                .stream()
                .filter(source -> organizationId == null || source.through().contains(organizationId))
                .forEach(source ->
                    matching.add(new OrganizationPeopleDirectory.Recorded(null, projectId(source), source.visible()))
                );
        }
        return matching;
    }

    /// Returns every relationship that the sources show of these Users. Their records are read together.
    private Map<UUID, List<DirectoryRelationship>> relationships(
        List<OrganizationSource> organizations,
        List<ProjectSource> projects,
        Set<UUID> userIds,
        LocalDate today
    ) {
        List<Affiliation> records = this.affiliations.current(
            organizations.stream().map(OrganizationSource::organizationId).toList(),
            projects.stream().map(DefaultOrganizationDirectoryService::projectId).toList(),
            userIds,
            today
        );
        Map<UUID, List<Affiliation>> ofOrganization = records
            .stream()
            .filter(record -> record.projectId() == null)
            .collect(Collectors.groupingBy(Affiliation::organizationId));
        Map<UUID, List<Affiliation>> ofProject = records
            .stream()
            .filter(record -> record.projectId() != null)
            .collect(Collectors.groupingBy(record -> Objects.requireNonNull(record.projectId())));
        Map<UUID, List<Representation>> represented = this.representations
            .among(ofProject.keySet(), userIds)
            .stream()
            .filter(representation -> representation.period().state(today) == AffiliationState.CURRENT)
            .collect(Collectors.groupingBy(Representation::userId));
        Map<UUID, List<DirectoryRelationship>> relationships = new HashMap<>();
        for (OrganizationSource source : organizations) {
            List<Affiliation> own = ofOrganization.getOrDefault(source.organizationId(), List.of());
            Set<UUID> visible = this.shown(own, source.visible());
            for (Affiliation record : own) {
                if (visible.contains(record.userId())) {
                    add(
                        relationships,
                        record.userId(),
                        new DirectoryRelationship(
                            RelationshipType.of(record.type()),
                            source.organizationId(),
                            null,
                            List.of(source.organizationId()),
                            List.of()
                        )
                    );
                }
            }
        }
        for (ProjectSource source : projects) {
            UUID projectId = projectId(source);
            for (UUID userId : this.shown(ofProject.getOrDefault(projectId, List.of()), source.visible())) {
                add(
                    relationships,
                    userId,
                    new DirectoryRelationship(
                        RelationshipType.PROJECT_MEMBER,
                        null,
                        projectId,
                        source.through().stream().sorted().toList(),
                        represented
                            .getOrDefault(userId, List.of())
                            .stream()
                            .filter(representation -> representation.projectId().equals(projectId))
                            // Organizations outside the sources are not part of the directory.
                            .filter(representation -> source.through().contains(representation.organizationId()))
                            .map(Representation::organizationId)
                            .distinct()
                            .sorted()
                            .toList()
                    )
                );
            }
        }
        return relationships;
    }

    private Set<UUID> shown(List<Affiliation> records, ObjectAuthorizationPredicate<UserInfo> visible) {
        Set<UUID> users = records.stream().map(Affiliation::userId).collect(Collectors.toSet());
        // The people of the page are active already, so only a condition of the source can hide one.
        return visible.isAlwaysTrue() ? users : this.people.listed(users, visible);
    }

    private static UUID projectId(ProjectSource source) {
        UUID projectId = source.owner().projectId();
        if (projectId == null) {
            throw new IllegalArgumentException("A Project source needs a Project");
        }
        return projectId;
    }

    private static @Nullable AffiliationType affiliationType(@Nullable RelationshipType relationship) {
        return relationship == null || relationship == RelationshipType.PROJECT_MEMBER
            ? null
            : AffiliationType.valueOf(relationship.name());
    }

    private static DirectoryPerson person(UUID rootId, UserInfo user, List<DirectoryRelationship> relationships) {
        boolean direct = relationships.stream().anyMatch(relationship -> rootId.equals(relationship.organizationId()));
        return new DirectoryPerson(user, direct, relationships.stream().sorted(ORDER).toList());
    }

    private static void add(
        Map<UUID, List<DirectoryRelationship>> relationships,
        UUID userId,
        DirectoryRelationship relationship
    ) {
        relationships.computeIfAbsent(userId, _ -> new ArrayList<>()).add(relationship);
    }
}
