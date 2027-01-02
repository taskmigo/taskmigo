package io.taskmigo.email.server.application;

/// Lets other parts of email react to a saved or removed configuration, inside that change.
public interface MailServerChangeListener {
    /// Takes the locks that the reaction needs, before the configuration is locked.
    void beforeChange();

    void changed();
}
