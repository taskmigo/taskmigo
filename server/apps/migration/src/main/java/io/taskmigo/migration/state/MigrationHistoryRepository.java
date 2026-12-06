package io.taskmigo.migration.state;

import org.springframework.data.jpa.repository.JpaRepository;

interface MigrationHistoryRepository extends JpaRepository<MigrationHistoryEntry, String> {}
