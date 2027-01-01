package io.taskmigo.email.server.persistence;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;

interface JpaMailServerRepository
    extends JpaRepository<MailServerEntity, String>, JpaSpecificationExecutor<MailServerEntity>
{
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<MailServerEntity> findFirstById(String id);
}
