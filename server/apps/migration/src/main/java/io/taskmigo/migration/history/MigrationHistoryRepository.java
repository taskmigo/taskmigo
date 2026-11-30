package io.taskmigo.migration.history;

import org.springframework.data.jpa.repository.JpaRepository;

interface MigrationHistoryRepository extends JpaRepository<MigrationHistoryEntry, String> {}
