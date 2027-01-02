package io.taskmigo.email.delivery.configuration;

import org.springframework.boot.diagnostics.AbstractFailureAnalyzer;
import org.springframework.boot.diagnostics.FailureAnalysis;

/// Ends the log of a start that the broker stopped with the reason and what to do, instead of a stack trace.
final class BrokerFailureAnalyzer extends AbstractFailureAnalyzer<BrokerUnusableException> {

    @Override
    protected FailureAnalysis analyze(Throwable rootFailure, BrokerUnusableException cause) {
        return new FailureAnalysis(
            String.valueOf(cause.getMessage()),
            "Correct the RabbitMQ settings or the broker and start again. See docs/runbooks/rabbitmq.md.",
            cause
        );
    }
}
