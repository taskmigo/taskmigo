package io.taskmigo.worker.email;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Objects;
import javax.net.ssl.KeyManagerFactory;
import javax.net.ssl.SSLContext;
import org.jspecify.annotations.NullMarked;

/// A certificate authority that exists only for one test run, and a server certificate for `localhost`.
///
/// @param authority the PEM file of the authority
/// @param server the TLS context of a server that holds the certificate
@NullMarked
record MailCertificates(Path authority, SSLContext server, Path certificate, Path key) {
    private static final String PASSWORD = "test-only";

    static MailCertificates create(Path directory) {
        Path ca = directory.resolve("ca.p12");
        Path server = directory.resolve("server.p12");
        Path authority = directory.resolve("ca.crt");
        Path request = directory.resolve("server.csr");
        Path signed = directory.resolve("server.crt");
        keytool(
            ca,
            "-genkeypair",
            "-alias",
            "ca",
            "-keyalg",
            "RSA",
            "-dname",
            "CN=Test mail CA",
            "-ext",
            "bc:c=ca:true"
        );
        keytool(ca, "-exportcert", "-rfc", "-alias", "ca", "-file", authority.toString());
        keytool(server, "-genkeypair", "-alias", "server", "-keyalg", "RSA", "-dname", "CN=localhost");
        keytool(server, "-certreq", "-alias", "server", "-file", request.toString());
        keytool(
            ca,
            "-gencert",
            "-rfc",
            "-alias",
            "ca",
            "-infile",
            request.toString(),
            "-outfile",
            signed.toString(),
            "-ext",
            "san=dns:localhost"
        );
        keytool(server, "-importcert", "-noprompt", "-alias", "ca", "-file", authority.toString());
        keytool(server, "-importcert", "-noprompt", "-alias", "server", "-file", signed.toString());
        try (InputStream content = Files.newInputStream(server)) {
            KeyStore store = KeyStore.getInstance("PKCS12");
            store.load(content, PASSWORD.toCharArray());
            KeyManagerFactory keys = KeyManagerFactory.getInstance(KeyManagerFactory.getDefaultAlgorithm());
            keys.init(store, PASSWORD.toCharArray());
            SSLContext context = SSLContext.getInstance("TLS");
            context.init(keys.getKeyManagers(), null, null);
            Path key = directory.resolve("server.key");
            String encoded = Base64.getMimeEncoder(64, new byte[] { '\n' }).encodeToString(
                Objects.requireNonNull(store.getKey("server", PASSWORD.toCharArray())).getEncoded()
            );
            Files.writeString(key, "-----BEGIN PRIVATE KEY-----\n" + encoded + "\n-----END PRIVATE KEY-----\n");
            return new MailCertificates(authority, context, signed, key);
        } catch (IOException | GeneralSecurityException exception) {
            throw new IllegalStateException(exception);
        }
    }

    private static void keytool(Path store, String... arguments) {
        List<String> command = new ArrayList<>();
        command.add(Path.of(Objects.requireNonNull(System.getProperty("java.home")), "bin", "keytool").toString());
        command.addAll(List.of(arguments));
        command.addAll(List.of("-keystore", store.toString(), "-storetype", "PKCS12", "-storepass", PASSWORD));
        // Only the commands that issue a certificate know -validity.
        if (arguments[0].startsWith("-gen")) {
            command.addAll(List.of("-validity", "2"));
        }
        try {
            Process process = new ProcessBuilder(command).inheritIO().start();
            if (process.waitFor() != 0) {
                throw new IllegalStateException("keytool failed: " + arguments[0]);
            }
        } catch (IOException exception) {
            throw new IllegalStateException(exception);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException(exception);
        }
    }
}
