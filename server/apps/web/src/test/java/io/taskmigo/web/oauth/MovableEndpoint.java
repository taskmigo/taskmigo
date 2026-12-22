package io.taskmigo.web.oauth;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;

/// Forwards TCP connections to a target that can change. Like a Kubernetes Service, a move affects new connections
/// only; open connections stay with their server.
final class MovableEndpoint implements AutoCloseable {

    private final ServerSocket listener;
    private volatile int target;

    MovableEndpoint(int target) throws IOException {
        this.target = target;
        this.listener = new ServerSocket(0, 50, InetAddress.getLoopbackAddress());
        Thread.ofVirtual().start(this::accept);
    }

    int port() {
        return this.listener.getLocalPort();
    }

    void moveTo(int newTarget) {
        this.target = newTarget;
    }

    private void accept() {
        while (!this.listener.isClosed()) {
            try {
                Socket client = this.listener.accept();
                Socket server = new Socket(InetAddress.getLoopbackAddress(), this.target);
                Thread.ofVirtual().start(() -> copy(client, server));
                Thread.ofVirtual().start(() -> copy(server, client));
            } catch (IOException exception) {
                if (!this.listener.isClosed()) {
                    throw new UncheckedIOException(exception);
                }
            }
        }
    }

    private static void copy(Socket from, Socket to) {
        try (from; to) {
            from.getInputStream().transferTo(to.getOutputStream());
        } catch (IOException _) {
            // Either side closed the connection, which closes the other side as well.
        }
    }

    @Override
    public void close() throws IOException {
        this.listener.close();
    }
}
