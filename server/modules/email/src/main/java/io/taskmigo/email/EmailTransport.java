package io.taskmigo.email;

/// How the connection to a mail server is encrypted. There is no unencrypted choice.
public enum EmailTransport {
    STARTTLS,
    TLS,
}
