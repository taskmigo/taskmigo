package io.taskmigo.worker.email;

import java.io.IOException;
import java.net.InetAddress;
import java.net.Socket;
import javax.net.ssl.SSLSocketFactory;

/// Adds TLS as the trusted factory does, and tells the deadline which raw socket lies below. With implicit TLS the
/// library creates that socket itself, so this is the only place where the application sees it.
final class DeadlineTlsSocketFactory extends SSLSocketFactory {

    private final SSLSocketFactory trust;
    private final DeadlineSocketFactory deadline;

    DeadlineTlsSocketFactory(SSLSocketFactory trust, DeadlineSocketFactory deadline) {
        this.trust = trust;
        this.deadline = deadline;
    }

    @Override
    public Socket createSocket(Socket socket, String host, int port, boolean autoClose) throws IOException {
        this.deadline.keep(socket);
        return this.trust.createSocket(socket, host, port, autoClose);
    }

    @Override
    public Socket createSocket() throws IOException {
        return this.trust.createSocket();
    }

    @Override
    public Socket createSocket(String host, int port) throws IOException {
        return this.trust.createSocket(host, port);
    }

    @Override
    public Socket createSocket(String host, int port, InetAddress localHost, int localPort) throws IOException {
        return this.trust.createSocket(host, port, localHost, localPort);
    }

    @Override
    public Socket createSocket(InetAddress host, int port) throws IOException {
        return this.trust.createSocket(host, port);
    }

    @Override
    public Socket createSocket(
        InetAddress address,
        int port,
        InetAddress localAddress,
        int localPort
    ) throws IOException {
        return this.trust.createSocket(address, port, localAddress, localPort);
    }

    @Override
    public String[] getDefaultCipherSuites() {
        return this.trust.getDefaultCipherSuites();
    }

    @Override
    public String[] getSupportedCipherSuites() {
        return this.trust.getSupportedCipherSuites();
    }
}
