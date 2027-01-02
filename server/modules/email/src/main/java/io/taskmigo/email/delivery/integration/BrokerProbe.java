package io.taskmigo.email.delivery.integration;

import com.rabbitmq.client.AMQP;
import com.rabbitmq.client.AuthenticationFailureException;
import com.rabbitmq.client.Channel;
import com.rabbitmq.client.PossibleAuthenticationFailureException;
import com.rabbitmq.client.ShutdownSignalException;
import java.io.IOException;
import java.security.cert.CertPathBuilderException;
import java.security.cert.CertPathValidatorException;
import java.security.cert.CertificateException;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.concurrent.TimeoutException;
import java.util.stream.Stream;
import org.springframework.amqp.core.AmqpAdmin;
import org.springframework.amqp.rabbit.connection.Connection;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;

/// Asks the broker whether it can be used, and names the reason when it cannot.
public final class BrokerProbe {

    private final ConnectionFactory connections;
    private final AmqpAdmin admin;

    public BrokerProbe(ConnectionFactory connections, AmqpAdmin admin) {
        this.connections = connections;
        this.admin = admin;
    }

    /// Connects, reads the version and waits for one answer, so that a broker that stopped answering is noticed.
    public BrokerStatus check() {
        try (Connection connection = this.connections.createConnection()) {
            String version = String.valueOf(
                Objects.requireNonNull(connection.getDelegate()).getServerProperties().get("version")
            );
            if (!BrokerVersion.isSupported(version)) {
                return BrokerStatus.tooOld(version);
            }
            try (Channel channel = connection.createChannel(false)) {
                channel.basicQos(1);
            }
            return BrokerStatus.USABLE;
        } catch (IOException | TimeoutException | RuntimeException exception) {
            return BrokerStatus.of(classify(exception));
        }
    }

    /// Declares the queues of email, which needs the permissions that sending needs.
    public BrokerStatus declareQueues() {
        try {
            this.admin.initialize();
            return BrokerStatus.USABLE;
        } catch (RuntimeException exception) {
            return BrokerStatus.of(classify(exception));
        }
    }

    static BrokerStatus.Problem classify(Throwable failure) {
        if (
            causes(failure).anyMatch(
                cause -> cause instanceof CertPathBuilderException || cause instanceof CertPathValidatorException
            )
        ) {
            return BrokerStatus.Problem.CERTIFICATE_UNTRUSTED;
        }
        if (causes(failure).anyMatch(CertificateException.class::isInstance)) {
            return BrokerStatus.Problem.CERTIFICATE_HOST_MISMATCH;
        }
        if (causes(failure).anyMatch(AuthenticationFailureException.class::isInstance)) {
            return BrokerStatus.Problem.CREDENTIALS_REFUSED;
        }
        // The client also reports this when the connection drops during the sign-in, so waiting can end it.
        if (causes(failure).anyMatch(PossibleAuthenticationFailureException.class::isInstance)) {
            return BrokerStatus.Problem.SIGN_IN_INTERRUPTED;
        }
        return causes(failure)
            .filter(ShutdownSignalException.class::isInstance)
            .map(cause -> ((ShutdownSignalException) cause).getReason())
            .map(reason -> {
                if (reason instanceof AMQP.Connection.Close close && close.getReplyCode() == AMQP.NOT_ALLOWED) {
                    return BrokerStatus.Problem.VIRTUAL_HOST_REFUSED;
                }
                if (reason instanceof AMQP.Channel.Close close && close.getReplyCode() == AMQP.ACCESS_REFUSED) {
                    return BrokerStatus.Problem.PERMISSION_REFUSED;
                }
                if (reason instanceof AMQP.Channel.Close close && close.getReplyCode() == AMQP.PRECONDITION_FAILED) {
                    return BrokerStatus.Problem.QUEUE_REFUSED;
                }
                return BrokerStatus.Problem.UNREACHABLE;
            })
            .findFirst()
            .orElse(BrokerStatus.Problem.UNREACHABLE);
    }

    private static Stream<Throwable> causes(Throwable failure) {
        List<Throwable> chain = new ArrayList<>();
        // Bounded, because a chain of causes can go in a circle.
        for (Throwable cause = failure; cause != null && chain.size() < 20; cause = cause.getCause()) {
            chain.add(cause);
        }
        return chain.stream();
    }
}
