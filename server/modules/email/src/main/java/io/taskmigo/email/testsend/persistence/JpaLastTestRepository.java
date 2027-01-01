package io.taskmigo.email.testsend.persistence;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

interface JpaLastTestRepository extends JpaRepository<LastTestEntity, String> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<LastTestEntity> findFirstById(String id);
}
