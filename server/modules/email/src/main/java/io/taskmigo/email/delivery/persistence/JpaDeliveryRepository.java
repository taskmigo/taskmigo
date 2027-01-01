package io.taskmigo.email.delivery.persistence;

import io.taskmigo.email.EmailState;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;

interface JpaDeliveryRepository extends JpaRepository<DeliveryEntity, UUID>, JpaSpecificationExecutor<DeliveryEntity> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<DeliveryEntity> findFirstById(UUID id);

    long countByRequesterUserIdAndTemplateAndCreatedAtAfter(UUID requesterUserId, String template, Instant after);

    List<DeliveryEntity> findByRecipientUserIdOrRequesterUserIdOrderById(UUID recipientUserId, UUID requesterUserId);

    List<DeliveryEntity> findByFinishedAtBeforeOrderByFinishedAt(Instant before, Limit limit);

    Optional<DeliveryEntity> findFirstByStateInOrderByCreatedAt(Collection<EmailState> states);
}
