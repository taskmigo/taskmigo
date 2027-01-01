package io.taskmigo.email;

/// What kind of mail a delivery is, which later decides the server that sends it.
public enum EmailCategory {
    SECURITY,
    ORDINARY,
    OPERATIONAL,
}
