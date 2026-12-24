package io.taskmigo.app.persistence;

import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

interface AppVersionJpaRepository extends JpaRepository<AppVersionEntity, UUID> {
    @EntityGraph(attributePaths = "app")
    List<AppVersionEntity> findAllByActiveTrueAndAppBuiltInTrue();

    List<AppVersionEntity> findAllByActiveTrue();

    List<AppVersionEntity> findAllByAppId(String appId);
}
