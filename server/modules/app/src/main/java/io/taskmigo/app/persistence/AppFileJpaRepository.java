package io.taskmigo.app.persistence;

import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

interface AppFileJpaRepository extends JpaRepository<AppFileEntity, UUID> {
    List<AppFileEntity> findAllByAppVersionIn(Collection<AppVersionEntity> versions);

    @EntityGraph(attributePaths = "appVersion")
    List<AppFileEntity> findAllByAppVersionIdInAndPathIn(Collection<UUID> versions, Collection<String> paths);

    void deleteAllByAppVersionIn(Collection<AppVersionEntity> versions);
}
