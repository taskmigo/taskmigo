package io.taskmigo.authorization.statement.persistence;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

/// Owns database access to Statement rows and their persistence-owned revision metadata.
public interface StatementRepository
    extends JpaRepository<StatementEntity, UUID>, JpaSpecificationExecutor<StatementEntity>
{
    Optional<StatementEntity> findByAccessScopeIdAndCode(UUID accessScopeId, String code);

    List<StatementEntity> findAllByAccessScopeIdAndIdIn(UUID accessScopeId, Collection<UUID> ids);

    long countByAccessScopeIdAndIdIn(UUID accessScopeId, Collection<UUID> ids);

    List<StatementEntity> findAllByAccessScopeIdAndPolicyContaining(UUID accessScopeId, String text);

    List<StatementEntity> findAllByIdIn(Collection<UUID> ids);
}
