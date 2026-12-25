package io.taskmigo.identity.user.persistence;

import io.taskmigo.identity.user.UserException;
import io.taskmigo.identity.user.UserStatus;
import io.taskmigo.identity.user.application.UserSettingsRepository;
import java.util.UUID;
import java.util.function.Consumer;
import org.springframework.stereotype.Component;

/// Changes or erases the settings row of a User without losing another change that is made at the same moment.
@Component
class JpaUserSettingsStore implements UserSettingsRepository {

    private final JpaUserRepository users;
    private final JpaUserSettingsRepository settings;

    JpaUserSettingsStore(JpaUserRepository users, JpaUserSettingsRepository settings) {
        this.users = users;
        this.settings = settings;
    }

    /// Applies the change to the stored settings, or to the defaults when the User saved none yet.
    ///
    /// @throws UserException when the User is no longer active, so that a late change cannot restore erased settings
    void change(UUID userId, Consumer<UserSettingsEntity> change) {
        // The User's row is locked, because the settings row may not exist yet.
        this.users
            .findFirstById(userId)
            .filter(user -> user.status() == UserStatus.ACTIVE)
            .orElseThrow(() -> new UserException(UserException.Type.NOT_FOUND, "User not found"));
        UserSettingsEntity entity = this.settings.findById(userId).orElseGet(() -> new UserSettingsEntity(userId));
        change.accept(entity);
        this.settings.save(entity);
    }

    @Override
    public void delete(UUID userId) {
        this.settings.deleteById(userId);
    }
}
