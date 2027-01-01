package io.taskmigo.email.server.application;

import io.taskmigo.audit.application.record.AuditRecorder;
import io.taskmigo.audit.model.AuditChange;
import io.taskmigo.audit.model.AuditChanges;
import io.taskmigo.audit.model.AuditOperation;
import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.delegation.application.api.AccessInventory;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.email.EmailException;
import io.taskmigo.email.EmailException.Code;
import io.taskmigo.email.secret.EncryptedSecret;
import io.taskmigo.email.secret.SecretKeyRing;
import io.taskmigo.email.server.application.api.MailServerChange;
import io.taskmigo.email.server.application.api.MailServerObject;
import io.taskmigo.email.server.application.api.MailServerService;
import io.taskmigo.email.server.application.api.MailServerSettings;
import io.taskmigo.email.server.domain.MailServer;
import io.taskmigo.email.server.domain.StoredMailServer;
import java.util.List;
import java.util.function.Supplier;
import org.jspecify.annotations.Nullable;
import org.springframework.transaction.annotation.Transactional;

@Transactional
public class DefaultMailServerService implements MailServerService {

    static final String AUDIT_ENTITY = "email_configuration";
    private static final String AUDIT_ID = "instance";

    private final MailServerRepository configurations;
    private final SecretKeyRing keys;
    private final AccessInventory access;
    private final List<MailServerChangeListener> listeners;
    private final AuditRecorder audits;

    public DefaultMailServerService(
        MailServerRepository configurations,
        SecretKeyRing keys,
        AccessInventory access,
        List<MailServerChangeListener> listeners,
        AuditRecorder audits
    ) {
        this.configurations = configurations;
        this.keys = keys;
        this.access = access;
        this.listeners = List.copyOf(listeners);
        this.audits = audits;
    }

    @Transactional(readOnly = true)
    @Override
    public MailServerSettings read(ObjectAuthorizationPredicate<MailServerObject> authorization) {
        this.require(authorization);
        return this.settings(this.configurations.find());
    }

    @Transactional(readOnly = true)
    @Override
    public boolean permits(ObjectAuthorizationPredicate<MailServerObject> authorization) {
        return this.configurations.isAllowed(authorization);
    }

    @Override
    public MailServerSettings save(
        MailServerChange change,
        Supplier<ObjectAuthorizationPredicate<MailServerObject>> recheck
    ) {
        this.lockForChange(recheck);
        StoredMailServer current = this.current(change.version());
        MailServer next = MailServer.of(
            change.host(),
            change.port(),
            change.transport(),
            change.senderName(),
            change.senderAddress(),
            change.replyTo(),
            change.username()
        );
        String password = change.password() == null || change.password().isEmpty() ? null : change.password();
        StoredMailServer saved = new StoredMailServer(
            current.version() + 1,
            next,
            this.password(current, next, password)
        );
        this.configurations.save(saved);
        this.audit(current, saved, password != null);
        this.listeners.forEach(MailServerChangeListener::changed);
        return this.settings(saved);
    }

    @Override
    public MailServerSettings remove(long version, Supplier<ObjectAuthorizationPredicate<MailServerObject>> recheck) {
        this.lockForChange(recheck);
        StoredMailServer current = this.current(version);
        if (current.server() == null) {
            return this.settings(current);
        }
        StoredMailServer removed = new StoredMailServer(current.version() + 1, null, null);
        this.configurations.save(removed);
        this.audit(current, removed, false);
        this.listeners.forEach(MailServerChangeListener::changed);
        return this.settings(removed);
    }

    /// Takes the locks in the order that every change of email uses: the actor, then the last test.
    private void lockForChange(Supplier<ObjectAuthorizationPredicate<MailServerObject>> recheck) {
        this.access.lock(AccessScope.INSTANCE);
        this.require(recheck.get());
        this.listeners.forEach(MailServerChangeListener::beforeChange);
    }

    private void require(ObjectAuthorizationPredicate<MailServerObject> authorization) {
        if (!this.configurations.isAllowed(authorization)) {
            throw new EmailException(Code.NOT_ALLOWED, "Access is denied");
        }
    }

    private StoredMailServer current(long version) {
        StoredMailServer current = this.configurations.findForUpdate();
        if (current.version() != version) {
            throw new EmailException(Code.VERSION_CONFLICT, "The mail server was changed by someone else");
        }
        return current;
    }

    private @Nullable EncryptedSecret password(StoredMailServer current, MailServer next, @Nullable String entered) {
        if (next.username() == null) {
            if (entered != null) {
                throw new EmailException(Code.INVALID_USERNAME, "Enter the user name of the password, or neither");
            }
            return null;
        }
        if (entered == null) {
            EncryptedSecret stored = current.password();
            MailServer previous = current.server();
            if (stored == null || previous == null || !next.keepsPasswordOf(previous)) {
                throw new EmailException(Code.PASSWORD_REQUIRED, "Enter the password of this server and user");
            }
            return stored;
        }
        if (entered.codePointCount(0, entered.length()) > MailServer.MAX_PASSWORD) {
            throw new EmailException(Code.INVALID_PASSWORD, "Enter a password of at most 1024 characters");
        }
        if (!this.keys.canEncrypt()) {
            throw new EmailException(Code.KEY_UNAVAILABLE, "The deployment supplies no key to store a password with");
        }
        return this.keys.encrypt(entered, next.passwordContext());
    }

    private MailServerSettings settings(StoredMailServer stored) {
        MailServer server = stored.server();
        EncryptedSecret password = stored.password();
        return new MailServerSettings(
            stored.version(),
            server == null ? null : server.host(),
            server == null ? null : server.port(),
            server == null ? null : server.transport(),
            server == null ? null : server.senderName(),
            server == null ? null : server.senderAddress(),
            server == null ? null : server.replyTo(),
            server == null ? null : server.username(),
            password != null,
            password != null && this.keys.has(password.keyId())
        );
    }

    /// Records which settings changed. Addresses, the user name and the password are named but never written.
    private void audit(StoredMailServer before, StoredMailServer after, boolean passwordEntered) {
        MailServer old = before.server();
        MailServer next = after.server();
        AuditOperation operation =
            old == null ? AuditOperation.CREATE : next == null ? AuditOperation.DELETE : AuditOperation.UPDATE;
        this.audits.record(AUDIT_ENTITY, AUDIT_ID, operation, () -> {
            AuditChanges changes = AuditChanges.builder()
                .changed("host", old == null ? null : old.host(), next == null ? null : next.host())
                .changed("port", old == null ? null : old.port(), next == null ? null : next.port())
                .changed("transport", old == null ? null : old.transport(), next == null ? null : next.transport())
                .changed("senderName", old == null ? null : old.senderName(), next == null ? null : next.senderName())
                .sensitiveChanged(
                    "senderAddress",
                    old == null ? null : old.senderAddress(),
                    next == null ? null : next.senderAddress()
                )
                .sensitiveChanged("replyTo", old == null ? null : old.replyTo(), next == null ? null : next.replyTo())
                .sensitiveChanged(
                    "username",
                    old == null ? null : old.username(),
                    next == null ? null : next.username()
                )
                .changed("version", before.version(), after.version());
            if (passwordEntered || (before.password() != null && after.password() == null)) {
                changes.add(AuditChange.sensitive("password"));
            }
            return changes.build();
        });
    }
}
