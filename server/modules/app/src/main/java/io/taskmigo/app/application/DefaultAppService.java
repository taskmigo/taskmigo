package io.taskmigo.app.application;

import io.taskmigo.app.application.api.AppInfo;
import io.taskmigo.app.application.api.AppService;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import java.util.List;
import org.springframework.transaction.annotation.Transactional;

/// Reads active apps through the app repository.
@Transactional(readOnly = true)
public class DefaultAppService implements AppService {

    private final AppRepository apps;

    public DefaultAppService(AppRepository apps) {
        this.apps = apps;
    }

    @Override
    public List<AppInfo> list(ObjectAuthorizationPredicate<AppInfo> authorization) {
        return this.apps.listActive(authorization);
    }
}
