package io.taskmigo.authorization.log.persistence;

import java.time.Instant;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface JpaAclLogStatementRepository extends JpaRepository<AclLogStatementEntity, UUID> {
    void deleteByLastUsedAtBefore(Instant cutoff);
}
