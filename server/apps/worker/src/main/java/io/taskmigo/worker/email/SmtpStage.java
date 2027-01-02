package io.taskmigo.worker.email;

/// How far an SMTP conversation got.
enum SmtpStage {
    CONNECT,
    EHLO,
    STARTTLS,
    AUTHENTICATION,
    SENDER,
    RECIPIENT,
    /// From here on a lost reply leaves open whether the server accepted the message.
    DATA,
}
