package io.taskmigo.authorization.log.persistence;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

interface JpaAclLogEntryRepository
    extends JpaRepository<AclLogEntryEntity, UUID>, JpaSpecificationExecutor<AclLogEntryEntity> {}
