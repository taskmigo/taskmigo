package io.taskmigo.email.secret;

/// A secret as it is stored: the identifier of the key, the nonce and the ciphertext with its authentication tag.
public record EncryptedSecret(String keyId, byte[] nonce, byte[] ciphertext) {
    @Override
    public String toString() {
        return "EncryptedSecret[" + this.keyId + "]";
    }
}
