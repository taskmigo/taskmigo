package io.taskmigo.app.persistence;

import java.util.List;
import java.util.UUID;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

interface AppObjectJpaRepository
    extends JpaRepository<AppObjectEntity, UUID>, JpaSpecificationExecutor<AppObjectEntity>
{
    @Override
    @EntityGraph(attributePaths = "appVersion")
    List<AppObjectEntity> findAll(Specification<AppObjectEntity> specification, Sort sort);
}
