CREATE TABLE migration_history (
    migration_id VARCHAR(100) PRIMARY KEY,
    outcome VARCHAR(16) NOT NULL CHECK (outcome IN ('INSTALLED', 'APPLIED', 'BASELINED')),
    recorded_at TIMESTAMPTZ NOT NULL
);
