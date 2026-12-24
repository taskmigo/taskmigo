package io.taskmigo.authorization.log.persistence;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

interface JpaAclLogEntryRepository extends JpaRepository<AclLogEntryEntity, UUID> {}
