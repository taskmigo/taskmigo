package io.taskmigo.email;

/// The reason codes that email itself records. A feature may add its own code when it refuses to send.
public final class EmailReasons {

    public static final String CONNECTION_FAILED = "connection_failed";
    public static final String TEMPORARY_SERVER_ERROR = "temporary_server_error";
    public static final String TLS_UNAVAILABLE = "tls_unavailable";
    public static final String CERTIFICATE_INVALID = "certificate_invalid";
    public static final String AUTHENTICATION_FAILED = "authentication_failed";
    public static final String SENDER_REFUSED = "sender_refused";
    public static final String RECIPIENT_REFUSED = "recipient_refused";
    public static final String SERVER_REFUSED = "server_refused";
    public static final String MESSAGE_REJECTED = "message_rejected";
    public static final String SECRET_UNREADABLE = "secret_unreadable";
    public static final String INVALID_RECIPIENT = "invalid_recipient";
    public static final String PROCESSING_ERROR = "processing_error";
    public static final String SEND_INTERRUPTED = "send_interrupted";
    public static final String NOT_CONFIGURED = "not_configured";
    public static final String KEY_UNAVAILABLE = "key_unavailable";
    public static final String CONFIGURATION_CHANGED = "configuration_changed";
    public static final String SUPERSEDED = "superseded";
    public static final String REQUESTER_NOT_ALLOWED = "requester_not_allowed";
    public static final String ACCOUNT_ERASED = "account_erased";

    private EmailReasons() {}
}
