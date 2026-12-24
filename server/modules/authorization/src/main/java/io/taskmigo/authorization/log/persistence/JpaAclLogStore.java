package io.taskmigo.authorization.log.persistence;

import io.taskmigo.authorization.log.application.AclLogEntry;
import io.taskmigo.authorization.log.application.AclLogEntry.HeldStatement;
import io.taskmigo.authorization.log.application.AclLogStore;
import io.taskmigo.authorization.statement.StatementInfo;
import jakarta.persistence.EntityManager;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaDelete;
import jakarta.persistence.criteria.CriteriaUpdate;
import jakarta.persistence.criteria.Root;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/// Stores entries, and shares the access and the Statement versions that many entries have in common.
///
/// Shared rows remember when they were last used. That time may lag by a day, so that ordinary requests do not update
/// them, and old rows are deleted only after a longer delay than that.
@Repository
public class JpaAclLogStore implements AclLogStore {

    private static final Duration LAST_USE_PRECISION = Duration.ofDays(1);
    private static final Duration SHARED_ROW_DELAY = Duration.ofDays(2);

    private final JpaAclLogEntryRepository entries;
    private final JpaAclLogAccessRepository accesses;
    private final JpaAclLogStatementRepository statements;
    private final EntityManager entityManager;
    private final AclLogJson json;

    JpaAclLogStore(
        JpaAclLogEntryRepository entries,
        JpaAclLogAccessRepository accesses,
        JpaAclLogStatementRepository statements,
        EntityManager entityManager,
        AclLogJson json
    ) {
        this.entries = entries;
        this.accesses = accesses;
        this.statements = statements;
        this.entityManager = entityManager;
        this.json = json;
    }

    @Transactional
    @Override
    public void save(List<AclLogEntry> recorded) {
        Map<UUID, String> accessContents = new TreeMap<>();
        Map<UUID, AclLogEntry> lastUses = new TreeMap<>();
        List<AclLogEntryEntity> rows = new ArrayList<>();
        for (AclLogEntry entry : recorded) {
            String content = this.json.access(entry.access());
            UUID accessId = this.json.identify(content);
            accessContents.put(accessId, content);
            lastUses.merge(accessId, entry, (left, right) ->
                left.occurredAt().isAfter(right.occurredAt()) ? left : right
            );
            rows.add(new AclLogEntryEntity(entry, accessId, this.json));
        }
        this.keepShared(accessContents, lastUses);
        this.entries.saveAll(rows);
    }

    /// Writes missing shared rows in the order of their identifiers, so that two processes do not block each other.
    private void keepShared(Map<UUID, String> accessContents, Map<UUID, AclLogEntry> lastUses) {
        Map<UUID, AclLogAccessEntity> stored = byId(
            this.accesses.findAllById(accessContents.keySet()),
            AclLogAccessEntity::getId
        );
        Map<UUID, StatementInfo> versions = new TreeMap<>();
        Map<UUID, Instant> versionUses = new TreeMap<>();
        List<AclLogAccessEntity> changed = new ArrayList<>();
        lastUses.forEach((id, entry) -> {
            AclLogAccessEntity access = stored.get(id);
            if (access != null && isPrecise(access.lastUsedAt, entry.occurredAt())) {
                return;
            }
            if (access == null) {
                changed.add(new AclLogAccessEntity(id, accessContents.getOrDefault(id, ""), entry.occurredAt()));
            } else {
                access.lastUsedAt = entry.occurredAt();
            }
            for (HeldStatement held : entry.access().statements()) {
                UUID version = this.json.version(held.statement());
                versions.put(version, held.statement());
                versionUses.merge(version, entry.occurredAt(), (left, right) -> left.isAfter(right) ? left : right);
            }
        });
        this.keepStatements(versions, versionUses);
        this.accesses.saveAll(changed);
    }

    private void keepStatements(Map<UUID, StatementInfo> versions, Map<UUID, Instant> lastUses) {
        Map<UUID, AclLogStatementEntity> stored = byId(
            this.statements.findAllById(versions.keySet()),
            AclLogStatementEntity::getId
        );
        List<AclLogStatementEntity> created = new ArrayList<>();
        versions.forEach((id, statement) -> {
            Instant lastUse = lastUses.getOrDefault(id, Instant.EPOCH);
            AclLogStatementEntity row = stored.get(id);
            if (row == null) {
                created.add(new AclLogStatementEntity(id, statement, lastUse));
            } else if (!isPrecise(row.lastUsedAt, lastUse)) {
                row.lastUsedAt = lastUse;
            }
        });
        this.statements.saveAll(created);
    }

    @Transactional
    @Override
    public void deleteBefore(Instant cutoff) {
        CriteriaBuilder builder = this.entityManager.getCriteriaBuilder();
        CriteriaDelete<AclLogEntryEntity> delete = builder.createCriteriaDelete(AclLogEntryEntity.class);
        Root<AclLogEntryEntity> entry = delete.from(AclLogEntryEntity.class);
        this.entityManager
            .createQuery(delete.where(builder.lessThan(entry.get(AclLogEntryEntity_.occurredAt), cutoff)))
            .executeUpdate();
        Instant unused = cutoff.minus(SHARED_ROW_DELAY);
        this.accesses.deleteByLastUsedAtBefore(unused);
        this.statements.deleteByLastUsedAtBefore(unused);
    }

    @Transactional
    @Override
    public void forgetUser(UUID userId) {
        CriteriaBuilder builder = this.entityManager.getCriteriaBuilder();
        CriteriaUpdate<AclLogEntryEntity> actor = builder.createCriteriaUpdate(AclLogEntryEntity.class);
        Root<AclLogEntryEntity> acted = actor.from(AclLogEntryEntity.class);
        this.entityManager
            .createQuery(
                actor
                    .set(acted.get(AclLogEntryEntity_.actorUsername), absent())
                    .set(acted.get(AclLogEntryEntity_.actorName), absent())
                    .where(builder.equal(acted.get(AclLogEntryEntity_.actorId), userId))
            )
            .executeUpdate();
        CriteriaUpdate<AclLogEntryEntity> object = builder.createCriteriaUpdate(AclLogEntryEntity.class);
        Root<AclLogEntryEntity> addressed = object.from(AclLogEntryEntity.class);
        this.entityManager
            .createQuery(
                object
                    .set(addressed.get(AclLogEntryEntity_.objectValuesJson), absent())
                    .where(builder.equal(addressed.get(AclLogEntryEntity_.objectId), userId))
            )
            .executeUpdate();
    }

    private static @Nullable String absent() {
        return null;
    }

    private static boolean isPrecise(Instant stored, Instant used) {
        return stored.isAfter(used.minus(LAST_USE_PRECISION));
    }

    private static <E> Map<UUID, E> byId(List<E> rows, Function<E, UUID> id) {
        return rows.stream().collect(Collectors.toMap(id, Function.identity()));
    }
}
