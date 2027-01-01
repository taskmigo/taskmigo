package io.taskmigo.worker.email;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.security.cert.Certificate;
import java.security.cert.CertificateFactory;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLSocketFactory;
import javax.net.ssl.TrustManager;
import javax.net.ssl.TrustManagerFactory;
import javax.net.ssl.X509TrustManager;
import org.jspecify.annotations.Nullable;

/// What the connection to a mail server trusts: the authorities of the JVM and, only for mail, those of the
/// deployment. There is no way to trust everything.
final class MailTrust {

    private MailTrust() {}

    /// Builds the socket factory. A file that cannot be read as certificates stops the Worker.
    ///
    /// @param authorities a PEM file with one or more certificates, or blank for the authorities of the JVM alone
    static SSLSocketFactory socketFactory(String authorities) {
        try {
            KeyStore trusted = KeyStore.getInstance(KeyStore.getDefaultType());
            trusted.load(null, null);
            List<Certificate> accepted = new ArrayList<>();
            for (TrustManager manager : trustManagers(null)) {
                if (manager instanceof X509TrustManager x509) {
                    accepted.addAll(List.of(x509.getAcceptedIssuers()));
                }
            }
            if (!authorities.isBlank()) {
                accepted.addAll(read(Path.of(authorities)));
            }
            for (int index = 0; index < accepted.size(); index++) {
                trusted.setCertificateEntry("authority-" + index, accepted.get(index));
            }
            SSLContext context = SSLContext.getInstance("TLS");
            context.init(null, trustManagers(trusted), null);
            return context.getSocketFactory();
        } catch (GeneralSecurityException | IOException exception) {
            throw new IllegalStateException(
                "The certificate authorities for email cannot be read from " + authorities,
                exception
            );
        }
    }

    private static Collection<? extends Certificate> read(Path file) throws GeneralSecurityException, IOException {
        try (InputStream content = Files.newInputStream(file)) {
            Collection<? extends Certificate> certificates = CertificateFactory.getInstance(
                "X.509"
            ).generateCertificates(content);
            if (certificates.isEmpty()) {
                throw new IllegalStateException("No certificate authority for email is in " + file);
            }
            return certificates;
        }
    }

    private static TrustManager[] trustManagers(@Nullable KeyStore store) throws GeneralSecurityException {
        TrustManagerFactory factory = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
        factory.init(store);
        return factory.getTrustManagers();
    }
}
