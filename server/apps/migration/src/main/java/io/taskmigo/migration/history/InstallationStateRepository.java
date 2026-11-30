package io.taskmigo.migration.history;

import org.springframework.data.jpa.repository.JpaRepository;

interface InstallationStateRepository extends JpaRepository<InstallationState, Integer> {}
