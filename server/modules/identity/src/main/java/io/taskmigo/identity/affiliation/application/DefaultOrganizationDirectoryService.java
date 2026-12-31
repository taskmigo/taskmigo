package io.taskmigo.identity.affiliation.application;

import io.taskmigo.foundation.OffsetPage;
import io.taskmigo.identity.affiliation.AffiliationState;
import io.taskmigo.identity.affiliation.DirectoryPerson;
import io.taskmigo.identity.affiliation.DirectoryRelationship;
import io.taskmigo.identity.affiliation.RelationshipType;
import io.taskmigo.identity.affiliation.application.api.OrganizationDirectoryService;
import io.taskmigo.identity.affiliation.domain.Affiliation;
import io.taskmigo.identity.affiliation.domain.Representation;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.application.internal.OrganizationPeopleDirectory;
import io.taskmigo.organization.model.OwnershipContext;
import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.transaction.annotation.Transactional;

/// Reads each source on its own, then puts the relationships of one User together. Everything that a source hides is
/// dropped before people are counted and divided into pages.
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
        Map<UUID, List<DirectoryRelationship>> relationships = new HashMap<>();
        organizations.forEach(source -> this.collect(source, today, relationships));
        projects.forEach(source -> this.collect(source, today, relationships));
        Set<UUID> matching = relationships
            .entrySet()
            .stream()
            .filter(entry -> matches(entry.getValue(), filter))
            .map(Map.Entry::getKey)
            .collect(Collectors.toSet());
        OffsetPage<UserInfo> users = this.people.search(matching, filter.search(), page, perPage);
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

    private void collect(
        OrganizationSource source,
        LocalDate today,
        Map<UUID, List<DirectoryRelationship>> relationships
    ) {
        List<Affiliation> current = current(
            this.affiliations.of(OwnershipContext.organization(source.organizationId())),
            today
        );
        Set<UUID> visible = this.people.listed(users(current), source.visible());
        for (Affiliation record : current) {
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

    private void collect(ProjectSource source, LocalDate today, Map<UUID, List<DirectoryRelationship>> relationships) {
        List<Affiliation> current = current(this.affiliations.of(source.owner()), today);
        Set<UUID> visible = this.people.listed(users(current), source.visible());
        UUID projectId = source.owner().projectId();
        if (projectId == null) {
            throw new IllegalArgumentException("A Project source needs a Project");
        }
        Map<UUID, List<Representation>> represented = this.representations
            .of(projectId, visible)
            .stream()
            .filter(representation -> representation.period().state(today) == AffiliationState.CURRENT)
            // Organizations outside the sources are not part of the directory.
            .filter(representation -> source.through().contains(representation.organizationId()))
            .collect(Collectors.groupingBy(Representation::userId));
        for (UUID userId : visible) {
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
                        .map(Representation::organizationId)
                        .distinct()
                        .sorted()
                        .toList()
                )
            );
        }
    }

    private static boolean matches(List<DirectoryRelationship> relationships, Filter filter) {
        UUID organizationId = filter.organizationId();
        RelationshipType type = filter.relationship();
        return relationships
            .stream()
            .anyMatch(
                relationship ->
                    (organizationId == null || relationship.through().contains(organizationId)) &&
                    (type == null || relationship.type() == type)
            );
    }

    private static DirectoryPerson person(UUID rootId, UserInfo user, List<DirectoryRelationship> relationships) {
        boolean direct = relationships.stream().anyMatch(relationship -> rootId.equals(relationship.organizationId()));
        return new DirectoryPerson(user, direct, relationships.stream().sorted(ORDER).toList());
    }

    private static List<Affiliation> current(List<Affiliation> records, LocalDate today) {
        return records
            .stream()
            .filter(record -> record.period().state(today) == AffiliationState.CURRENT)
            .toList();
    }

    private static Set<UUID> users(List<Affiliation> records) {
        return records.stream().map(Affiliation::userId).collect(Collectors.toSet());
    }

    private static void add(
        Map<UUID, List<DirectoryRelationship>> relationships,
        UUID userId,
        DirectoryRelationship relationship
    ) {
        relationships.computeIfAbsent(userId, _ -> new ArrayList<>()).add(relationship);
    }
}
