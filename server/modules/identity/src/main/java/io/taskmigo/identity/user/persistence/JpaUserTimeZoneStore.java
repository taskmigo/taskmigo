package io.taskmigo.identity.user.persistence;

import io.taskmigo.identity.user.SystemUser;
import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.UserStatus;
import io.taskmigo.identity.user.application.UserTimeZoneRepository;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Repository;

/// Persists time zone settings through JPA.
@Repository
class JpaUserTimeZoneStore implements UserTimeZoneRepository {

    private final JpaUserTimeZoneRepository timeZones;

    private final JpaUserRepository users;

    JpaUserTimeZoneStore(JpaUserTimeZoneRepository timeZones, JpaUserRepository users) {
        this.timeZones = timeZones;
        this.users = users;
    }

    @Override
    public Optional<String> find(UUID userId) {
        return this.timeZones.findById(userId).map(UserTimeZoneEntity::timeZone);
    }

    @Override
    public void save(UUID userId, String timeZone) {
        // Serialize even the first write, when no preference row exists yet.
        UserEntity user = this.users
            .findFirstById(userId)
            .orElseThrow(() -> new UserException(UserException.Type.NOT_FOUND, "User not found"));
        if (user.status != UserStatus.ACTIVE || SystemUser.USERNAME.equals(user.username)) {
            throw new UserException(UserException.Type.CONFLICT, "User cannot change time zone preference");
        }
        UserTimeZoneEntity entity = this.timeZones
            .findById(userId)
            .orElseGet(() -> new UserTimeZoneEntity(userId, timeZone));
        entity.timeZone(timeZone);
        this.timeZones.save(entity);
    }
}
