package io.taskmigo.authorization.log.persistence;

import java.time.Instant;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

interface JpaAclLogStatementRepository
    extends JpaRepository<AclLogStatementEntity, UUID>, JpaSpecificationExecutor<AclLogStatementEntity>
{
    void deleteByLastUsedAtBefore(Instant cutoff);
}
