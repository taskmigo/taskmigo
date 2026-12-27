package io.taskmigo.authorization.accessscope.persistence;

import io.taskmigo.authorization.core.AccessScope;
import jakarta.persistence.LockModeType;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

interface AccessScopeRepository extends JpaRepository<AccessScopeEntity, UUID> {
    boolean existsByIdAndType(UUID id, AccessScope.Type type);

    List<AccessScopeEntity> findAllByTypeNotOrderById(AccessScope.Type type);

    List<AccessScopeEntity> findAllByProjectIdIn(Collection<UUID> projectIds);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<AccessScopeEntity> findLockedByIdAndType(UUID id, AccessScope.Type type);
}
