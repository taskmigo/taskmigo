package io.taskmigo.identity.user.persistence;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface JpaUserSettingsRepository extends JpaRepository<UserSettingsEntity, UUID> {}
