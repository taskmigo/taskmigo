package io.taskmigo.identity.user.persistence;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface JpaUserTimeZoneRepository extends JpaRepository<UserTimeZoneEntity, UUID> {}
