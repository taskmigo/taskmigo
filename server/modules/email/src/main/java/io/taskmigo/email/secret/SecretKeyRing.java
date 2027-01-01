package io.taskmigo.email.secret;

import com.google.re2j.Pattern;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.jspecify.annotations.Nullable;

/// The keys that the deployment supplies: one active key that encrypts, and previous keys that still decrypt.
///
/// A key is written as `<identifier>:<32 bytes in Base64>`. The database holds only identifiers, so a copy of it does
/// not reveal a secret.
public final class SecretKeyRing {

    private static final Pattern IDENTIFIER = Pattern.compile("[A-Za-z0-9._-]{1,64}");
    private static final String TRANSFORMATION = "AES/GCM/NoPadding";
    private static final int KEY_BYTES = 32;
    private static final int NONCE_BYTES = 12;
    private static final int TAG_BITS = 128;

    private final Map<String, SecretKeySpec> keys;
    private final @Nullable String activeId;
    private final SecureRandom random = new SecureRandom();

    private SecretKeyRing(Map<String, SecretKeySpec> keys, @Nullable String activeId) {
        this.keys = keys;
        this.activeId = activeId;
    }

    /// Reads the configured keys. Without an active key nothing can be encrypted.
    ///
    /// @param active the active key, or blank when the deployment supplies none
    /// @param previous keys that only decrypt
    /// @throws IllegalArgumentException for a malformed or repeated key, without showing it
    public static SecretKeyRing of(@Nullable String active, List<String> previous) {
        Map<String, SecretKeySpec> keys = new LinkedHashMap<>();
        String activeId = active == null || active.isBlank() ? null : add(keys, active);
        List<String> older = new ArrayList<>(previous);
        older.removeIf(String::isBlank);
        older.forEach(entry -> add(keys, entry));
        return new SecretKeyRing(Map.copyOf(keys), activeId);
    }

    private static String add(Map<String, SecretKeySpec> keys, String entry) {
        int separator = entry.indexOf(':');
        String id = separator < 0 ? "" : entry.substring(0, separator).strip();
        if (!IDENTIFIER.matcher(id).matches()) {
            throw new IllegalArgumentException("A secret key is written as <identifier>:<Base64 of 32 bytes>");
        }
        byte[] key;
        try {
            key = Base64.getDecoder().decode(entry.substring(separator + 1).strip());
        } catch (IllegalArgumentException exception) {
            throw new IllegalArgumentException("Secret key " + id + " is not valid Base64");
        }
        if (key.length != KEY_BYTES) {
            throw new IllegalArgumentException("Secret key " + id + " must have " + KEY_BYTES + " bytes");
        }
        if (keys.put(id, new SecretKeySpec(key, "AES")) != null) {
            throw new IllegalArgumentException("Secret key identifier " + id + " is used twice");
        }
        return id;
    }

    public boolean canEncrypt() {
        return this.activeId != null;
    }

    public boolean has(String keyId) {
        return this.keys.containsKey(keyId);
    }

    /// Encrypts with the active key and binds the result to the given context.
    public EncryptedSecret encrypt(String plaintext, String context) {
        String id = this.activeId;
        if (id == null) {
            throw new IllegalStateException("No active secret key");
        }
        byte[] nonce = new byte[NONCE_BYTES];
        this.random.nextBytes(nonce);
        try {
            Cipher cipher = this.cipher(Cipher.ENCRYPT_MODE, id, nonce, context);
            return new EncryptedSecret(id, nonce, cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8)));
        } catch (GeneralSecurityException exception) {
            throw new IllegalStateException("Encryption failed", exception);
        }
    }

    /// Returns the secret, or empty when its key is missing, its bytes were changed or it belongs to another context.
    public Optional<String> decrypt(EncryptedSecret secret, String context) {
        if (!this.has(secret.keyId())) {
            return Optional.empty();
        }
        try {
            Cipher cipher = this.cipher(Cipher.DECRYPT_MODE, secret.keyId(), secret.nonce(), context);
            return Optional.of(new String(cipher.doFinal(secret.ciphertext()), StandardCharsets.UTF_8));
        } catch (GeneralSecurityException exception) {
            return Optional.empty();
        }
    }

    private Cipher cipher(int mode, String keyId, byte[] nonce, String context) throws GeneralSecurityException {
        Cipher cipher = Cipher.getInstance(TRANSFORMATION);
        cipher.init(mode, this.keys.get(keyId), new GCMParameterSpec(TAG_BITS, nonce));
        cipher.updateAAD(context.getBytes(StandardCharsets.UTF_8));
        return cipher;
    }

    @Override
    public String toString() {
        return "SecretKeyRing" + this.keys.keySet();
    }
}
