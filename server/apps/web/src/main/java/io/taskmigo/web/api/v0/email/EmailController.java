package io.taskmigo.web.api.v0.email;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.tags.Tag;
import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.authorization.object.ObjectAuthorizationPredicate;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.AuthorizationRequest;
import io.taskmigo.authorization.request.application.api.RequestAuthorization;
import io.taskmigo.email.EmailException;
import io.taskmigo.email.EmailState;
import io.taskmigo.email.EmailTransport;
import io.taskmigo.email.delivery.application.api.EmailSetup;
import io.taskmigo.email.server.application.api.MailServerChange;
import io.taskmigo.email.server.application.api.MailServerObject;
import io.taskmigo.email.server.application.api.MailServerService;
import io.taskmigo.email.server.application.api.MailServerSettings;
import io.taskmigo.email.testsend.application.api.EmailTestService;
import io.taskmigo.email.testsend.application.api.LastTest;
import io.taskmigo.identity.user.UserInfo;
import io.taskmigo.identity.user.application.api.UserCredentialService;
import io.taskmigo.identity.user.application.api.UserLanguageService;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.query.QueryOperation;
import io.taskmigo.web.api.support.objectauthorization.ObjectAuthorizationResolver;
import io.taskmigo.web.api.v0.support.response.ApiResponse;
import io.taskmigo.web.api.v0.support.response.ApiResponseFactory;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiCommonErrors;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiConflict;
import io.taskmigo.web.api.v0.support.response.ApiV0Responses.OpenApiUnsupportedMediaType;
import io.taskmigo.web.request.JsonRequestBody;
import io.taskmigo.web.request.RequestIds;
import io.taskmigo.web.security.CredentialRevisionClaim;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.Arrays;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Supplier;
import org.jspecify.annotations.Nullable;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/// Every email operation is below one path, so that Statements can keep them all to System Operators.
@RestController
@RequestMapping(path = "/email", version = "0", produces = MediaType.APPLICATION_JSON_VALUE)
@OpenApiCommonErrors
@Tag(name = "Email")
class EmailController {

    private static final String OBJECTS = "email.server";
    private static final Set<String> LANGUAGES = Set.of("en", "vi", "ja");

    private final MailServerService servers;
    private final EmailTestService tests;
    private final EmailSetup setup;
    private final UserService users;
    private final UserCredentialService credentials;
    private final UserLanguageService languages;
    private final RequestAuthorization authorization;
    private final ObjectAuthorizationResolver objectAuthorization;
    private final ApiResponseFactory responses;

    EmailController(
        MailServerService servers,
        EmailTestService tests,
        EmailSetup setup,
        UserService users,
        UserCredentialService credentials,
        UserLanguageService languages,
        RequestAuthorization authorization,
        ObjectAuthorizationResolver objectAuthorization,
        ApiResponseFactory responses
    ) {
        this.servers = servers;
        this.tests = tests;
        this.setup = setup;
        this.users = users;
        this.credentials = credentials;
        this.languages = languages;
        this.authorization = authorization;
        this.objectAuthorization = objectAuthorization;
        this.responses = responses;
    }

    @GetMapping("/configuration")
    @QueryOperation(OBJECTS)
    @Operation(summary = "Get the mail server of the Instance", operationId = "getEmailConfiguration")
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<ConfigurationResponse, ApiResponse.BasicMeta>> configuration(
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        MailServerSettings settings = this.servers.read(
            this.objectAuthorization.<MailServerObject>resolve().predicate()
        );
        String path = request.getRequestURI();
        String testPath = path.substring(0, path.lastIndexOf('/')) + "/test";
        return this.responses.ok(
            new ConfigurationResponse(
                Server.of(settings),
                new Setup(this.setup.broker(), this.setup.activeKey(), this.setup.publicAddress()),
                new Permissions(
                    this.permits(authentication, "PUT", path),
                    this.permits(authentication, "DELETE", path),
                    this.permits(authentication, "POST", testPath)
                )
            ),
            "resource.email.configuration.read",
            "Email configuration read"
        );
    }

    @PutMapping(path = "/configuration", consumes = MediaType.APPLICATION_JSON_VALUE)
    @QueryOperation(OBJECTS)
    @Operation(summary = "Save the mail server of the Instance", operationId = "saveEmailConfiguration")
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Server, ApiResponse.BasicMeta>> save(
        @Valid @RequestBody SaveRequest input,
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        MailServerChange change = new MailServerChange(
            Objects.requireNonNull(input.version()),
            Objects.requireNonNull(input.host()),
            Objects.requireNonNull(input.port()),
            transport(Objects.requireNonNull(input.transport())),
            Objects.requireNonNull(input.senderName()),
            Objects.requireNonNull(input.senderEmail()),
            input.replyToEmail(),
            input.username(),
            input.password()
        );
        Supplier<ObjectAuthorizationPredicate<MailServerObject>> recheck = () ->
            this.decideAgain(
                authentication,
                new AuthorizationRequest("PUT", request.getRequestURI(), Map.of(), new JsonRequestBody(request))
            );
        MailServerSettings saved = AuditContexts.call(audit(authentication, request), () ->
            this.servers.save(change, recheck)
        );
        return this.responses.ok(Server.of(saved), "resource.email.configuration.saved", "Email configuration saved");
    }

    @DeleteMapping("/configuration")
    @QueryOperation(OBJECTS)
    @Operation(summary = "Remove the mail server of the Instance", operationId = "removeEmailConfiguration")
    @OpenApiConflict
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Server, ApiResponse.BasicMeta>> remove(
        @RequestParam long version,
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        MailServerSettings removed = AuditContexts.call(audit(authentication, request), () ->
            this.servers.remove(version, () ->
                this.decideAgain(authentication, new AuthorizationRequest("DELETE", request.getRequestURI(), Map.of()))
            )
        );
        return this.responses.ok(
            Server.of(removed),
            "resource.email.configuration.removed",
            "Email configuration removed"
        );
    }

    @GetMapping("/test")
    @QueryOperation(OBJECTS)
    @Operation(summary = "Get the last test email", operationId = "getEmailTest")
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<TestResponse, ApiResponse.BasicMeta>> lastTest(JwtAuthenticationToken authentication) {
        Test last = this.tests
            .last(this.objectAuthorization.<MailServerObject>resolve().predicate())
            .map(Test::of)
            .orElse(null);
        String suggested = this.users
            .find(actor(authentication))
            .map(UserInfo::emails)
            .flatMap(emails -> emails.stream().sorted().findFirst())
            .orElse(null);
        return this.responses.ok(new TestResponse(last, suggested), "resource.email.test.read", "Email test read");
    }

    @PostMapping(path = "/test", consumes = MediaType.APPLICATION_JSON_VALUE)
    @QueryOperation(OBJECTS)
    @Operation(summary = "Send a test email", operationId = "sendEmailTest")
    @OpenApiConflict
    @OpenApiUnsupportedMediaType
    @ResponseStatus(HttpStatus.OK)
    ResponseEntity<ApiResponse<Test, ApiResponse.BasicMeta>> sendTest(
        @Valid @RequestBody TestRequest input,
        JwtAuthenticationToken authentication,
        HttpServletRequest request
    ) {
        UUID actorId = actor(authentication);
        String language = this.language(actorId, input.language());
        LastTest accepted = AuditContexts.call(audit(authentication, request), () ->
            this.tests.send(
                actorId,
                Objects.requireNonNull(input.version()),
                Objects.requireNonNull(input.recipientEmail()),
                language,
                () ->
                    this.decideAgain(
                        authentication,
                        new AuthorizationRequest(
                            "POST",
                            request.getRequestURI(),
                            Map.of(),
                            new JsonRequestBody(request)
                        )
                    )
            )
        );
        return this.responses.ok(Test.of(accepted), "resource.email.test.requested", "Test email requested");
    }

    @ExceptionHandler(EmailException.class)
    ResponseEntity<ApiResponse<Void, ApiResponse.BasicMeta>> refused(EmailException exception) {
        String message = String.valueOf(exception.getMessage());
        HttpStatus status = switch (exception.code()) {
            case NOT_ALLOWED -> HttpStatus.FORBIDDEN;
            case TOO_MANY_TESTS -> HttpStatus.TOO_MANY_REQUESTS;
            case VERSION_CONFLICT, NOT_CONFIGURED, KEY_UNAVAILABLE, BROKER_NOT_SET, TEST_SENDING -> HttpStatus.CONFLICT;
            case
                INVALID_HOST,
                INVALID_PORT,
                INVALID_TRANSPORT,
                INVALID_SENDER_NAME,
                INVALID_SENDER_ADDRESS,
                INVALID_REPLY_TO,
                INVALID_USERNAME,
                INVALID_PASSWORD,
                PASSWORD_REQUIRED,
                INVALID_ADDRESS -> HttpStatus.UNPROCESSABLE_CONTENT;
        };
        String field = switch (exception.code()) {
            case INVALID_HOST -> "host";
            case INVALID_PORT -> "port";
            case INVALID_TRANSPORT -> "transport";
            case INVALID_SENDER_NAME -> "senderName";
            case INVALID_SENDER_ADDRESS -> "senderEmail";
            case INVALID_REPLY_TO -> "replyToEmail";
            case INVALID_USERNAME -> "username";
            case INVALID_PASSWORD, PASSWORD_REQUIRED -> "password";
            case INVALID_ADDRESS -> "recipientEmail";
            case
                NOT_ALLOWED,
                TOO_MANY_TESTS,
                VERSION_CONFLICT,
                NOT_CONFIGURED,
                KEY_UNAVAILABLE,
                BROKER_NOT_SET,
                TEST_SENDING -> null;
        };
        return this.responses.failure(
            status,
            status == HttpStatus.FORBIDDEN ? "security.forbidden" : "email.refused",
            message,
            new ApiResponse.Error(
                status == HttpStatus.FORBIDDEN ? "FORBIDDEN" : "EMAIL_" + exception.code().name(),
                message,
                field == null ? null : Map.of(field, message)
            )
        );
    }

    private boolean permits(JwtAuthenticationToken authentication, String method, String path) {
        var decision = this.authorization.authorize(
            new AuthorizationPrincipal(actor(authentication), username(authentication)),
            new AuthorizationRequest(method, path, Map.of())
        );
        return (
            decision.granted() &&
            this.servers.permits(
                this.objectAuthorization.<MailServerObject>resolve(decision.context(), OBJECTS).predicate()
            )
        );
    }

    /// Decides the Request and Object Statements again, under the locks of the change, from what is stored now.
    private ObjectAuthorizationPredicate<MailServerObject> decideAgain(
        JwtAuthenticationToken authentication,
        AuthorizationRequest change
    ) {
        long revision = CredentialRevisionClaim.read(authentication.getToken());
        if (!this.credentials.holdAuthenticatingActor(actor(authentication), revision)) {
            throw new AccessDeniedException("Access denied");
        }
        var decision = this.authorization.authorize(
            new AuthorizationPrincipal(actor(authentication), username(authentication)),
            change
        );
        if (!decision.granted()) {
            throw new AccessDeniedException("Access denied");
        }
        return this.objectAuthorization.<MailServerObject>resolve(decision.context()).predicate();
    }

    /// The language of the account, or else the one that the screen is shown in, or else English.
    private String language(UUID actorId, @Nullable String shown) {
        String chosen = this.languages.find(actorId);
        if (LANGUAGES.contains(chosen)) {
            return chosen;
        }
        return shown != null && LANGUAGES.contains(shown) ? shown : "en";
    }

    /// Read as text, so that a transport that does not exist is refused by name like every other unusable value.
    private static EmailTransport transport(String requested) {
        return Arrays.stream(EmailTransport.values())
            .filter(transport -> transport.name().equals(requested))
            .findFirst()
            .orElseThrow(() ->
                new EmailException(EmailException.Code.INVALID_TRANSPORT, "The connection has to be encrypted")
            );
    }

    private static AuditContext audit(JwtAuthenticationToken authentication, HttpServletRequest request) {
        return AuditContext.user(
            actor(authentication),
            username(authentication),
            AuditExecutor.web("web"),
            AuditCause.request(RequestIds.of(request).toString())
        );
    }

    private static UUID actor(JwtAuthenticationToken authentication) {
        if (!"user".equals(authentication.getToken().getClaimAsString("principal_type"))) {
            throw new AccessDeniedException("Access denied");
        }
        return UUID.fromString(Objects.requireNonNull(authentication.getToken().getClaimAsString("user_id")));
    }

    private static String username(JwtAuthenticationToken authentication) {
        return Objects.requireNonNull(authentication.getToken().getClaimAsString("principal_username"));
    }

    @Schema(name = "EmailConfiguration")
    record ConfigurationResponse(Server server, Setup setup, Permissions permissions) {}

    @Schema(name = "EmailServer")
    record Server(
        long version,
        @Nullable String host,
        @Nullable Integer port,
        @Nullable EmailTransport transport,
        @Nullable String senderName,
        @Nullable String senderEmail,
        @Nullable String replyToEmail,
        @Nullable String username,
        boolean passwordSet,
        boolean passwordUsable
    ) {
        static Server of(MailServerSettings settings) {
            return new Server(
                settings.version(),
                settings.host(),
                settings.port(),
                settings.transport(),
                settings.senderName(),
                settings.senderAddress(),
                settings.replyTo(),
                settings.username(),
                settings.passwordSet(),
                settings.passwordUsable()
            );
        }
    }

    @Schema(name = "EmailSetup")
    record Setup(boolean broker, boolean activeKey, boolean publicAddress) {}

    @Schema(name = "EmailPermissions")
    record Permissions(boolean change, boolean remove, boolean test) {}

    @Schema(name = "EmailTest")
    record Test(
        UUID id,
        @Nullable String recipientEmail,
        EmailState state,
        @Nullable String reason,
        Instant requestedAt,
        @Nullable Instant nextAttemptAt,
        boolean earlierConfiguration
    ) {
        static Test of(LastTest test) {
            return new Test(
                test.deliveryId(),
                test.address(),
                test.state(),
                test.reason(),
                test.requestedAt(),
                test.nextAttemptAt(),
                test.earlierConfiguration()
            );
        }
    }

    @Schema(name = "EmailTestStatus")
    record TestResponse(@Nullable Test test, @Nullable String suggestedEmail) {}

    @Schema(name = "SaveEmailConfigurationRequest")
    record SaveRequest(
        @NotNull @Nullable Long version,
        @NotNull @Nullable String host,
        @NotNull @Nullable Integer port,
        @Schema(allowableValues = { "STARTTLS", "TLS" }) @NotNull @Nullable String transport,
        @NotNull @Nullable String senderName,
        @NotNull @Nullable String senderEmail,
        @Nullable String replyToEmail,
        @Schema(description = "Blank turns authentication off") @Nullable String username,
        @Schema(accessMode = Schema.AccessMode.WRITE_ONLY, description = "Blank keeps the stored password")
        @Nullable
        String password
    ) {
        @Override
        public String toString() {
            return "SaveEmailConfigurationRequest[redacted]";
        }
    }

    @Schema(name = "SendEmailTestRequest")
    record TestRequest(
        @NotNull @Nullable Long version,
        @NotNull @Nullable String recipientEmail,
        @Nullable String language
    ) {
        @Override
        public String toString() {
            return "SendEmailTestRequest[redacted]";
        }
    }
}
