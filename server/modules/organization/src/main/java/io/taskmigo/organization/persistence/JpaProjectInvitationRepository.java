package io.taskmigo.organization.persistence;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface JpaProjectInvitationRepository extends JpaRepository<ProjectInvitationEntity, UUID> {
    /// A query, unlike `findById`, asks the database again for an invitation that this transaction has read before.
    Optional<ProjectInvitationEntity> findOneById(UUID id);

    List<ProjectInvitationEntity> findAllByProjectIdOrderByCreatedAtAscIdAsc(UUID projectId);

    List<ProjectInvitationEntity> findAllByOrganizationIdOrderByCreatedAtAscIdAsc(UUID organizationId);
}
