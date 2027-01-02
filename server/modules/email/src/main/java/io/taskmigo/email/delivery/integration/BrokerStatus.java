package io.taskmigo.email.delivery.integration;

/// What a check of RabbitMQ found. Neither the problem nor its explanation holds a configured value, so both can be
/// logged.
///
/// @param problem what stops the application from using the broker, if anything
/// @param explanation what is wrong and what the operator can check
public record BrokerStatus(Problem problem, String explanation) {
    /// A problem is lasting when waiting cannot end it, only a change of the configuration or of the broker.
    public enum Problem {
        NONE(false, ""),
        UNREACHABLE(
            false,
            "RabbitMQ cannot be reached. Check SPRING_RABBITMQ_HOST and SPRING_RABBITMQ_PORT, or SPRING_RABBITMQ_ADDRESSES, and the network"
        ),
        SIGN_IN_INTERRUPTED(
            false,
            "RabbitMQ closed the connection during the sign-in. Check SPRING_RABBITMQ_USERNAME and SPRING_RABBITMQ_PASSWORD"
        ),
        CREDENTIALS_REFUSED(
            true,
            "RabbitMQ refuses the credentials. Check SPRING_RABBITMQ_USERNAME and SPRING_RABBITMQ_PASSWORD"
        ),
        VIRTUAL_HOST_REFUSED(
            true,
            "RabbitMQ refuses the virtual host. Check SPRING_RABBITMQ_VIRTUAL_HOST, that the user may use it and the connection limits of both"
        ),
        PERMISSION_REFUSED(
            true,
            "RabbitMQ refuses to declare the queues. Check the permissions of the user on the virtual host"
        ),
        QUEUE_REFUSED(
            true,
            "RabbitMQ refuses the definition of a queue. A queue whose name starts with taskmigo.email. may exist with other arguments, or a limit of the virtual host may forbid it"
        ),
        CERTIFICATE_UNTRUSTED(
            true,
            "The certificate of RabbitMQ is not trusted. Check the certificate authority that the application is given and the validity of the certificate"
        ),
        CERTIFICATE_HOST_MISMATCH(true, "The certificate of RabbitMQ does not belong to the host that is configured"),
        VERSION_UNSUPPORTED(true, "RabbitMQ is older than " + BrokerVersion.MINIMUM);

        private final boolean lasting;
        private final String explanation;

        Problem(boolean lasting, String explanation) {
            this.lasting = lasting;
            this.explanation = explanation;
        }

        public boolean lasting() {
            return this.lasting;
        }
    }

    public static final BrokerStatus USABLE = of(Problem.NONE);

    static BrokerStatus of(Problem problem) {
        return new BrokerStatus(problem, problem.explanation);
    }

    static BrokerStatus tooOld(String version) {
        String needed = BrokerVersion.MINIMUM + ", which Taskmigo needs";
        return new BrokerStatus(
            Problem.VERSION_UNSUPPORTED,
            BrokerVersion.shown(version)
                .map(number -> "RabbitMQ " + number + " is older than " + needed)
                .orElse(
                    "RabbitMQ reports no version that can be read. Taskmigo needs " +
                        BrokerVersion.MINIMUM +
                        " or newer"
                )
        );
    }

    public boolean usable() {
        return this.problem == Problem.NONE;
    }
}
