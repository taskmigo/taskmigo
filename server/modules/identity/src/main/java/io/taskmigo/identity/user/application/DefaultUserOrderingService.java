package io.taskmigo.identity.user.application;

import io.taskmigo.identity.user.application.api.UserOrdering;
import io.taskmigo.identity.user.application.api.UserOrderingService;
import java.util.Set;
import java.util.UUID;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

/// Validates and stores the default orders of a User.
@Transactional
public class DefaultUserOrderingService implements UserOrderingService {

    private static final Set<String> ORDERS = Set.of("asc", "desc");

    private final UserOrderingRepository orderings;

    public DefaultUserOrderingService(UserOrderingRepository orderings) {
        this.orderings = orderings;
    }

    @Transactional(readOnly = true)
    @Override
    public UserOrdering find(UUID userId) {
        return this.orderings.find(userId).orElse(new UserOrdering(DEFAULT_COMMENT_ORDER, DEFAULT_DISCUSSION_ORDER));
    }

    @Override
    public void change(UUID userId, @Nullable String comments, @Nullable String discussions) {
        requireOrder(comments);
        requireOrder(discussions);
        if (comments != null || discussions != null) {
            this.orderings.change(userId, comments, discussions);
        }
    }

    private static void requireOrder(@Nullable String order) {
        if (order != null && !ORDERS.contains(order)) {
            throw new IllegalArgumentException("Order must be asc or desc");
        }
    }
}
