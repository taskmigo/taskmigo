package io.taskmigo.identity.configuration.persistence;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

interface JpaConfigurationRepository extends JpaRepository<ConfigurationEntity, String> {
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<ConfigurationEntity> findFirstByKey(String key);
}
