package io.taskmigo.authorization.log.persistence;

import java.time.Instant;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface JpaAclLogAccessRepository extends JpaRepository<AclLogAccessEntity, UUID> {
    void deleteByLastUsedAtBefore(Instant cutoff);
}
