package io.taskmigo.app.persistence;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

interface AppObjectJpaRepository
    extends JpaRepository<AppObjectEntity, UUID>, JpaSpecificationExecutor<AppObjectEntity> {}
