package io.taskmigo.worker.email;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.EnumMap;
import java.util.EnumSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.CopyOnWriteArrayList;
import javax.net.ssl.SSLSocket;
import org.jspecify.annotations.NullMarked;

/// A mail server that answers, fails or stays silent exactly where a test says, which a real one cannot be told to do.
@NullMarked
final class ScriptedSmtpServer implements AutoCloseable {

    /// Where a conversation can go wrong. `CONTENT` is the reply after the message was received.
    enum Step {
        GREETING,
        EHLO,
        STARTTLS,
        /// The greeting that follows STARTTLS.
        EHLO_AGAIN,
        AUTH,
        MAIL,
        RCPT,
        DATA,
        CONTENT,
    }

    private final MailCertificates certificates;
    private final ServerSocket listener;
    private final Map<Step, String> replies = new EnumMap<>(Step.class);
    private final Set<Step> dropped = EnumSet.noneOf(Step.class);
    private final Set<Step> silent = EnumSet.noneOf(Step.class);
    private final Set<Step> dripping = EnumSet.noneOf(Step.class);
    private final List<String> messages = new CopyOnWriteArrayList<>();
    private final List<Socket> connections = new CopyOnWriteArrayList<>();
    private boolean implicitTls;
    private boolean startTls = true;
    private boolean authentication = true;
    private boolean authenticationOnlyWhenEncrypted;

    ScriptedSmtpServer(MailCertificates certificates) throws IOException {
        this.certificates = certificates;
        this.listener = new ServerSocket(0, 50, InetAddress.getByName("127.0.0.1"));
    }

    /// Starts to accept connections. Configure the script before.
    ScriptedSmtpServer start() {
        Thread.ofVirtual().start(this::accept);
        return this;
    }

    ScriptedSmtpServer reply(Step step, String reply) {
        this.replies.put(step, reply);
        return this;
    }

    /// Lets the server behave normally again.
    synchronized void recover() {
        this.replies.clear();
        this.dropped.clear();
        this.silent.clear();
        this.dripping.clear();
    }

    /// Closes the connection instead of answering the step.
    ScriptedSmtpServer drop(Step step) {
        this.dropped.add(step);
        return this;
    }

    /// Never answers the step.
    ScriptedSmtpServer stall(Step step) {
        this.silent.add(step);
        return this;
    }

    /// Answers the step forever, one line at a time, so that no single read ever times out.
    ScriptedSmtpServer drip(Step step) {
        this.dripping.add(step);
        return this;
    }

    ScriptedSmtpServer implicitTls() {
        this.implicitTls = true;
        return this;
    }

    ScriptedSmtpServer withoutStartTls() {
        this.startTls = false;
        return this;
    }

    ScriptedSmtpServer withoutAuthentication() {
        this.authentication = false;
        return this;
    }

    ScriptedSmtpServer authenticationOnlyWhenEncrypted() {
        this.authenticationOnlyWhenEncrypted = true;
        return this;
    }

    int port() {
        return this.listener.getLocalPort();
    }

    /// The messages whose content arrived completely.
    List<String> messages() {
        return List.copyOf(this.messages);
    }

    @Override
    public void close() throws IOException {
        this.listener.close();
        for (Socket connection : this.connections) {
            connection.close();
        }
    }

    private void accept() {
        while (!this.listener.isClosed()) {
            try {
                Socket connection = this.listener.accept();
                this.connections.add(connection);
                Thread.ofVirtual().start(() -> this.serve(connection));
            } catch (IOException closed) {
                return;
            }
        }
    }

    private void serve(Socket plain) {
        try (Socket connection = plain) {
            new Conversation(this.implicitTls ? this.secure(connection) : connection).run();
        } catch (IOException ended) {
            // The client gave up or the test closed the server.
        }
    }

    private SSLSocket secure(Socket connection) throws IOException {
        SSLSocket secured = (SSLSocket) this.certificates
            .server()
            .getSocketFactory()
            .createSocket(connection, null, connection.getPort(), true);
        secured.setUseClientMode(false);
        secured.startHandshake();
        return secured;
    }

    private final class Conversation {

        private Socket socket;
        private BufferedReader input;
        private OutputStream output;

        private Conversation(Socket socket) throws IOException {
            this.socket = socket;
            this.input = reader(socket);
            this.output = socket.getOutputStream();
        }

        private void run() throws IOException {
            if (!this.answer(Step.GREETING, "220 test ready")) {
                return;
            }
            String line;
            while ((line = this.input.readLine()) != null) {
                String command = line.toUpperCase(Locale.ROOT);
                if (!this.handle(command)) {
                    return;
                }
            }
        }

        private boolean handle(String command) throws IOException {
            if (command.startsWith("EHLO") || command.startsWith("HELO")) {
                Step greeting =
                    this.socket instanceof SSLSocket && !ScriptedSmtpServer.this.implicitTls
                        ? Step.EHLO_AGAIN
                        : Step.EHLO;
                return this.answer(greeting, this.extensions(command.startsWith("EHLO")));
            }
            if (command.startsWith("STARTTLS")) {
                return this.startTls();
            }
            if (command.startsWith("AUTH")) {
                return this.answer(Step.AUTH, "235 accepted");
            }
            if (command.startsWith("MAIL")) {
                return this.answer(Step.MAIL, "250 ok");
            }
            if (command.startsWith("RCPT")) {
                return this.answer(Step.RCPT, "250 ok");
            }
            if (command.startsWith("DATA")) {
                return this.receive();
            }
            if (command.startsWith("QUIT")) {
                this.write("221 bye");
                return false;
            }
            this.write("250 ok");
            return true;
        }

        private String extensions(boolean extended) {
            if (!extended) {
                return "250 test";
            }
            StringBuilder reply = new StringBuilder("250-test");
            if (ScriptedSmtpServer.this.startTls && !(this.socket instanceof SSLSocket)) {
                reply.append("\r\n250-STARTTLS");
            }
            boolean hidden =
                ScriptedSmtpServer.this.authenticationOnlyWhenEncrypted && !(this.socket instanceof SSLSocket);
            if (ScriptedSmtpServer.this.authentication && !hidden) {
                reply.append("\r\n250-AUTH PLAIN");
            }
            return reply.append("\r\n250 8BITMIME").toString();
        }

        private boolean startTls() throws IOException {
            String scripted = ScriptedSmtpServer.this.replies.get(Step.STARTTLS);
            if (!this.answer(Step.STARTTLS, "220 go ahead")) {
                return false;
            }
            if (scripted == null) {
                this.socket = ScriptedSmtpServer.this.secure(this.socket);
                this.input = reader(this.socket);
                this.output = this.socket.getOutputStream();
            }
            return true;
        }

        private boolean receive() throws IOException {
            String refusal = ScriptedSmtpServer.this.replies.get(Step.DATA);
            if (!this.answer(Step.DATA, "354 end with a dot")) {
                return false;
            }
            if (refusal != null) {
                return true;
            }
            StringBuilder message = new StringBuilder();
            String line;
            while ((line = this.input.readLine()) != null && !line.equals(".")) {
                message.append(line).append('\n');
            }
            if (line == null) {
                return false;
            }
            ScriptedSmtpServer.this.messages.add(message.toString());
            return this.answer(Step.CONTENT, "250 queued");
        }

        /// Answers a step as scripted. Returns whether the conversation goes on.
        private boolean answer(Step step, String usual) throws IOException {
            if (ScriptedSmtpServer.this.dropped.contains(step)) {
                return false;
            }
            if (ScriptedSmtpServer.this.silent.contains(step)) {
                // Reads until the client closes the connection.
                while (this.input.readLine() != null) {
                    continue;
                }
                return false;
            }
            if (ScriptedSmtpServer.this.dripping.contains(step)) {
                this.dripUntilClosed(usual.substring(0, 3));
                return false;
            }
            this.write(ScriptedSmtpServer.this.replies.getOrDefault(step, usual));
            return true;
        }

        private void dripUntilClosed(String code) throws IOException {
            while (!ScriptedSmtpServer.this.listener.isClosed()) {
                this.write(code + "-more");
                try {
                    Thread.sleep(Duration.ofMillis(200));
                } catch (InterruptedException interrupted) {
                    Thread.currentThread().interrupt();
                    return;
                }
            }
        }

        private void write(String reply) throws IOException {
            this.output.write((reply + "\r\n").getBytes(StandardCharsets.US_ASCII));
            this.output.flush();
        }

        private static BufferedReader reader(Socket socket) throws IOException {
            return new BufferedReader(new InputStreamReader(socket.getInputStream(), StandardCharsets.UTF_8));
        }
    }
}
