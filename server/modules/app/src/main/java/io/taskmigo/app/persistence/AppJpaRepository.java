package io.taskmigo.app.persistence;

import org.springframework.data.jpa.repository.JpaRepository;

interface AppJpaRepository extends JpaRepository<AppEntity, String> {}
