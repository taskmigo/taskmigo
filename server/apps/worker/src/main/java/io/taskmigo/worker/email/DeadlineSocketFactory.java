package io.taskmigo.worker.email;

import java.io.IOException;
import java.net.InetAddress;
import java.net.Socket;
import javax.net.SocketFactory;
import org.jspecify.annotations.Nullable;

/// Keeps the raw socket of one attempt, so that the deadline can close it. Closing the transport instead could wait
/// for the send that is stuck.
final class DeadlineSocketFactory extends SocketFactory {

    private @Nullable Socket socket;
    private boolean expired;

    /// Closes the connection of the attempt, which ends whatever the sending thread is waiting for.
    synchronized void expire() {
        this.expired = true;
        this.close(this.socket);
    }

    synchronized Socket keep(Socket created) throws IOException {
        this.socket = created;
        if (this.expired) {
            this.close(created);
            throw new IOException("The send deadline passed");
        }
        return created;
    }

    private void close(@Nullable Socket open) {
        if (open != null) {
            try {
                open.close();
            } catch (IOException ignored) {
                // The connection is being abandoned.
            }
        }
    }

    @Override
    public Socket createSocket() throws IOException {
        return this.keep(new Socket());
    }

    @Override
    public Socket createSocket(String host, int port) throws IOException {
        return this.keep(new Socket(host, port));
    }

    @Override
    public Socket createSocket(String host, int port, InetAddress localHost, int localPort) throws IOException {
        return this.keep(new Socket(host, port, localHost, localPort));
    }

    @Override
    public Socket createSocket(InetAddress host, int port) throws IOException {
        return this.keep(new Socket(host, port));
    }

    @Override
    public Socket createSocket(
        InetAddress address,
        int port,
        InetAddress localAddress,
        int localPort
    ) throws IOException {
        return this.keep(new Socket(address, port, localAddress, localPort));
    }
}
