package io.taskmigo.identity.user.persistence;

import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface JpaUserDisplayRepository extends JpaRepository<UserDisplayEntity, UUID> {}
