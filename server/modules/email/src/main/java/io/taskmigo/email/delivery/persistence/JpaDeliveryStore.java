package io.taskmigo.email.delivery.persistence;

import io.taskmigo.email.EmailState;
import io.taskmigo.email.delivery.application.DeliveryRepository;
import io.taskmigo.email.delivery.domain.Delivery;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.criteria.Predicate;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Repository;

@Repository
class JpaDeliveryStore implements DeliveryRepository {

    private static final List<EmailState> UNFINISHED = List.of(
        EmailState.QUEUED,
        EmailState.SENDING,
        EmailState.RETRYING
    );

    private final JpaDeliveryRepository deliveries;
    private final EntityManager entityManager;

    JpaDeliveryStore(JpaDeliveryRepository deliveries, EntityManager entityManager) {
        this.deliveries = deliveries;
        this.entityManager = entityManager;
    }

    @Override
    public Optional<Delivery> find(UUID id) {
        return this.deliveries.findById(id).map(DeliveryEntity::toDomain);
    }

    /// Reads the row as it is once the lock is held. A transaction that read it before keeps the old values in its
    /// persistence context, so the entity is read again: otherwise it would act on a state that has passed.
    @Override
    public Optional<Delivery> findForUpdate(UUID id) {
        return this.deliveries.findFirstById(id).map(entity -> {
            this.entityManager.refresh(entity, LockModeType.PESSIMISTIC_WRITE);
            return entity.toDomain();
        });
    }

    @Override
    public void add(Delivery delivery) {
        this.deliveries.save(DeliveryEntity.of(delivery));
    }

    @Override
    public void save(Delivery delivery) {
        this.deliveries.findById(delivery.id()).ifPresent(entity -> entity.copy(delivery.snapshot()));
    }

    @Override
    public List<UUID> findSweepCandidates(Instant now, Instant sendingBefore, Instant waitingBefore, int limit) {
        Specification<DeliveryEntity> candidates = (root, query, builder) -> {
            Predicate sending = builder.and(
                builder.equal(root.get(DeliveryEntity_.state), EmailState.SENDING),
                builder.lessThan(root.get(DeliveryEntity_.sendingAt), sendingBefore)
            );
            Predicate notPending = builder.isFalse(root.get(DeliveryEntity_.publicationPending));
            Predicate lost = builder.or(
                builder.and(
                    builder.equal(root.get(DeliveryEntity_.state), EmailState.QUEUED),
                    builder.lessThan(root.get(DeliveryEntity_.createdAt), waitingBefore),
                    notPending,
                    builder.or(
                        builder.isNull(root.get(DeliveryEntity_.republishAfter)),
                        builder.lessThanOrEqualTo(root.get(DeliveryEntity_.republishAfter), now)
                    )
                ),
                builder.and(
                    builder.equal(root.get(DeliveryEntity_.state), EmailState.RETRYING),
                    builder.lessThan(root.get(DeliveryEntity_.nextAttemptAt), waitingBefore),
                    notPending,
                    builder.or(
                        builder.isNull(root.get(DeliveryEntity_.republishAfter)),
                        builder.lessThanOrEqualTo(root.get(DeliveryEntity_.republishAfter), now)
                    )
                )
            );
            Predicate waiting = builder.and(
                root.get(DeliveryEntity_.state).in(EmailState.QUEUED, EmailState.RETRYING),
                builder.or(
                    builder.lessThan(root.get(DeliveryEntity_.notAfter), now),
                    builder.isTrue(root.get(DeliveryEntity_.deadLettered)),
                    lost
                )
            );
            return builder.and(
                builder.or(sending, waiting),
                builder.or(
                    builder.isNull(root.get(DeliveryEntity_.sweepAfter)),
                    builder.lessThanOrEqualTo(root.get(DeliveryEntity_.sweepAfter), now)
                )
            );
        };
        return this.deliveries
            .findBy(candidates, query -> query.sortBy(Sort.by("createdAt")).limit(limit).all())
            .stream()
            .map(entity -> entity.id)
            .toList();
    }

    @Override
    public long countRequested(UUID requesterId, String template, Instant after) {
        return this.deliveries.countByRequesterUserIdAndTemplateAndCreatedAtAfter(requesterId, template, after);
    }

    @Override
    public List<UUID> findIdsOfUser(UUID userId) {
        return this.deliveries
            .findByRecipientUserIdOrRequesterUserIdOrderById(userId, userId)
            .stream()
            .map(entity -> entity.id)
            .toList();
    }

    @Override
    public List<UUID> findIdsFinishedBefore(Instant before, int limit) {
        return this.deliveries
            .findByFinishedAtBeforeOrderByFinishedAt(before, Limit.of(limit))
            .stream()
            .map(entity -> entity.id)
            .toList();
    }

    @Override
    public void delete(List<UUID> ids) {
        this.deliveries.deleteAllByIdInBatch(ids);
    }

    @Override
    public Optional<Instant> oldestUnfinished() {
        return this.deliveries.findFirstByStateInOrderByCreatedAt(UNFINISHED).map(entity -> entity.createdAt);
    }
}
