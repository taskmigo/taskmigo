package io.taskmigo.foundation.spring;

import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import io.taskmigo.foundation.spring.health.ReadinessCheck;
import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Supplier;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.SmartLifecycle;
import org.springframework.context.event.ContextClosedEvent;
import org.springframework.context.event.EventListener;

/// Answers the liveness and readiness probes of a runtime application on a port of its own, which no route or Service
/// publishes. It works the same in an application with and without a web server.
///
/// `/health/live` answers 200 while the process can answer at all, whatever it depends on. `/health/ready` answers 200
/// after the application started and while every [ReadinessCheck] passes, and 503 otherwise.
public final class HealthEndpoint implements SmartLifecycle {

    /// How long a client may take to send its request. The property of the JDK server counts seconds.
    private static final String REQUEST_LIMIT = "sun.net.httpserver.maxReqTime";

    private final int port;
    private final Supplier<Stream<ReadinessCheck>> checks;
    private volatile boolean accepting;
    private @Nullable HttpServer server;
    private @Nullable ExecutorService requests;

    HealthEndpoint(int port, Supplier<Stream<ReadinessCheck>> checks) {
        this.port = port;
        this.checks = checks;
    }

    /// The port that it listens on, which differs from the configured one when that is 0.
    public synchronized int port() {
        HttpServer running = this.server;
        if (running == null) {
            throw new IllegalStateException("The health endpoint is not running");
        }
        return running.getAddress().getPort();
    }

    @Override
    public synchronized void start() {
        // The server reads this once, when the first one of the process is made.
        if (System.getProperty(REQUEST_LIMIT) == null) {
            System.setProperty(REQUEST_LIMIT, "10");
        }
        try {
            HttpServer created = HttpServer.create(new InetSocketAddress(this.port), 0);
            created.createContext("/health/live", exchange -> answer(exchange, "/health/live", true));
            created.createContext("/health/ready", exchange -> answer(exchange, "/health/ready", this.ready()));
            // A thread for each request: a client that sends half of one must not keep the probes from an answer.
            ExecutorService executor = Executors.newVirtualThreadPerTaskExecutor();
            created.setExecutor(executor);
            created.start();
            this.requests = executor;
            this.server = created;
        } catch (IOException exception) {
            throw new UncheckedIOException("The health port " + this.port + " cannot be opened", exception);
        }
    }

    @Override
    public synchronized void stop() {
        HttpServer running = this.server;
        if (running != null) {
            running.stop(0);
            this.server = null;
        }
        ExecutorService executor = this.requests;
        if (executor != null) {
            executor.shutdownNow();
            this.requests = null;
        }
    }

    @Override
    public synchronized boolean isRunning() {
        return this.server != null;
    }

    /// Starts before and stops after everything else, so that a process that drains is still alive.
    @Override
    public int getPhase() {
        return Integer.MIN_VALUE;
    }

    @EventListener(ApplicationReadyEvent.class)
    void accept() {
        this.accepting = true;
    }

    @EventListener(ContextClosedEvent.class)
    void drain() {
        this.accepting = false;
    }

    private boolean ready() {
        return this.accepting && this.checks.get().allMatch(ReadinessCheck::ready);
    }

    private static void answer(HttpExchange exchange, String path, boolean up) throws IOException {
        try (exchange) {
            if (!path.equals(exchange.getRequestURI().getPath())) {
                exchange.sendResponseHeaders(404, -1);
                return;
            }
            byte[] body = (up ? "UP" : "DOWN").getBytes(StandardCharsets.US_ASCII);
            exchange.getResponseHeaders().set("Content-Type", "text/plain");
            exchange.sendResponseHeaders(up ? 200 : 503, body.length);
            try (OutputStream response = exchange.getResponseBody()) {
                response.write(body);
            }
        }
    }
}
