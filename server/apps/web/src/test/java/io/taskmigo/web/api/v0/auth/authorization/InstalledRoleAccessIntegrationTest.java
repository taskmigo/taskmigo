package io.taskmigo.web.api.v0.auth.authorization;

import static org.assertj.core.api.Assertions.assertThat;
import static org.awaitility.Awaitility.await;

import com.nimbusds.jose.jwk.source.JWKSource;
import com.nimbusds.jose.proc.SecurityContext;
import com.zaxxer.hikari.HikariDataSource;
import io.taskmigo.audit.context.AuditCause;
import io.taskmigo.audit.context.AuditContext;
import io.taskmigo.audit.context.AuditContexts;
import io.taskmigo.audit.context.AuditExecutor;
import io.taskmigo.authorization.provisioning.application.api.AuthorizationProvisioningService;
import io.taskmigo.identity.provisioning.application.api.GroupProvisioningService;
import io.taskmigo.identity.provisioning.application.api.IdentityProvisioningService;
import io.taskmigo.identity.user.AuthenticationInfo;
import io.taskmigo.identity.user.application.api.UserService;
import io.taskmigo.ticket.application.api.TicketService;
import io.taskmigo.ticket.field.application.api.TicketFieldService;
import io.taskmigo.ticket.field.application.api.TicketFieldType;
import io.taskmigo.ticket.type.application.api.TicketTypeService;
import io.taskmigo.web.api.v0.testing.ApiIntegrationTestSupport;
import io.taskmigo.web.api.v0.testing.InstalledAccess;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateGroupRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateRoleRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.CreateStatementRequest;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementApiTarget;
import io.taskmigo.web.api.v0.testing.TaskmigoApiClient.StatementTarget;
import io.taskmigo.web.security.CredentialRevisionClaim;
import io.taskmigo.web.security.objectauthorization.ApiRoute;
import io.taskmigo.web.security.objectauthorization.ApiRouteCatalog;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.regex.Pattern;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.jspecify.annotations.Nullable;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Tag;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.test.context.TestPropertySource;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/// Checks what each installed Role may do, operation by operation, with the definitions that the product installs.
///
/// The people here are ordinary Users that hold a Role, never the System User, because rules about that account hide
/// what the Role itself allows.
@TestPropertySource(properties = "taskmigo.acl-log.recording=true")
class InstalledRoleAccessIntegrationTest extends ApiIntegrationTestSupport {

    private static final String OK = "200";
    private static final String CREATED = "201";
    private static final String REFUSED = "403 FORBIDDEN";
    private static final String INSTALLED = "409 DOMAIN_CONFLICT";
    private static final String UNKNOWN = "404 DOMAIN_NOT_FOUND";
    private static final String UNKNOWN_TICKET = "404 NOT_FOUND";

    /// Every operation of the API with a target that nothing but the Role protects.
    ///
    /// A name in braces stands for the id of a resource from [#install()]. The history of a Ticket has a test of its
    /// own, because it depends on who created the Ticket.
    private static final List<Operation> OPERATIONS = List.of(
        managers("GET /users", null, OK),
        managers("POST /users", "{'username':'matrix-new','firstName':'New','lastName':'Person'}", CREATED),
        managers("GET /users/{person}", null, OK),
        managers("PATCH /users/{person}", "{'lastName':'Changed'}", OK),
        managers("DELETE /users/{leaver}", null, OK),
        managers("GET /users/{person}/password", null, OK),
        managers("POST /users/{person}/password", "{'password':'chosen-passphrase-22','changeRequired':true}", OK),
        operatorOnly("GET /users/{person}/effective-statements", null, OK),
        operatorOnly("GET /users/{caller}/effective-statements", null, OK),
        managers("GET /groups", null, OK),
        managers("POST /groups", "{'code':'matrix-new','displayName':'New'}", CREATED),
        managers("GET /groups/{group}", null, OK),
        managers("PATCH /groups/{group}", "{'displayName':'Changed'}", OK),
        managers("DELETE /groups/{oldGroup}", null, OK),
        managers("PATCH /groups/{installedGroup}", "{'displayName':'Changed'}", INSTALLED),
        managers("DELETE /groups/{installedGroup}", null, INSTALLED),
        managers("GET /roles", null, OK),
        managers("POST /roles", "{'code':'matrix-new','displayName':'New'}", CREATED),
        managers("GET /roles/{role}", null, OK),
        managers("PATCH /roles/{role}", "{'displayName':'Changed'}", OK),
        managers("DELETE /roles/{oldRole}", null, OK),
        managers("PATCH /roles/{installedRole}", "{'displayName':'Changed'}", INSTALLED),
        managers("DELETE /roles/{installedRole}", null, INSTALLED),
        managers("PATCH /roles/{role}/statements", "{'statementIds':['{statement}']}", OK),
        managers("GET /statements", null, OK),
        managers(
            "POST /statements",
            "{'code':'matrix_new','effect':'allow','scope':'request'," +
                "'target':{'api':{'method':'GET','path':'/api/v0/groups'}},'policy':'return true;'}",
            CREATED
        ),
        managers("DELETE /statements/{oldStatement}", null, OK),
        operatorOnly("GET /statement-playground/operations", null, OK),
        operatorOnly(
            "POST /statement-playground/runs",
            "{'inputs':[{'user':'person','method':'GET','path':'/api/v0/groups'}]}",
            OK
        ),
        operatorOnly(
            "POST /statement-playground/statements",
            "{'code':'matrix_playground','statement':{'effect':'allow','scope':'request','method':'GET'," +
                "'path':'/api/v0/groups','policy':'return true;'}}",
            CREATED
        ),
        operatorOnly("GET /acl-logs", null, OK),
        operatorOnly("GET /acl-logs/{decision}", null, OK),
        operatorOnly("GET /acl-logs/{decision}/statements?tookPart=true", null, OK),
        managers("GET /audit/user/logs", null, OK),
        managers("GET /tickets", null, OK),
        managers("POST /tickets", "{'ticketTypeId':'{type}','title':'New','status':'OPEN'}", CREATED),
        managers("GET /tickets/{ticket}", null, OK),
        managers("PATCH /tickets/{ticket}", "{'title':'Changed'}", OK),
        managers("GET /tickets/{ownTicket}", null, OK),
        managers("PATCH /tickets/{ownTicket}", "{'title':'Changed'}", OK),
        managers("GET /tickets/{ticket}/discussions", null, OK),
        managers("POST /tickets/{ticket}/discussions", "{'title':'New','description':'Text'}", CREATED),
        managers("GET /tickets/{ticket}/discussions/{discussion}", null, OK),
        managers("GET /tickets/{ticket}/discussions/{discussion}/comments", null, OK),
        managers("POST /tickets/{ticket}/discussions/{discussion}/comments", "{'body':'Text'}", CREATED),
        managers("GET /ticket-types", null, OK),
        managers("POST /ticket-types", "{'key':'matrix-new','name':'New','fields':[]}", CREATED),
        managers("GET /ticket-types/{type}", null, OK),
        managers("PATCH /ticket-types/{type}", "{'name':'Changed'}", OK),
        managers("GET /ticket-types/{type}/templates", null, OK),
        managers("GET /ticket-types/{type}/templates/{template}", null, OK),
        managers(
            "POST /ticket-types/{type}/templates",
            "{'expectedTemplateVersionId':'{template}','fields':[{'fieldId':'{field}','required':false}]}",
            CREATED
        ),
        managers("GET /ticket-fields", null, OK),
        managers("POST /ticket-fields", "{'key':'matrixNew','labels':{'en':'New'},'dataType':'STRING'}", CREATED),
        managers("GET /ticket-fields/{field}", null, OK),
        managers("PATCH /ticket-fields/{field}", "{'labels':{'en':'Changed'}}", OK),
        managers("GET /configuration", null, OK),
        managers("PATCH /configuration", "{'retention':{'user':'P30D'}}", OK),
        managers("GET /language/schema?context=tickets.list", null, OK),
        managers("GET /language/schema?context=identity.users.list", null, OK),
        managers("GET /language/schema?context=identity.groups.list", null, OK),
        managers("GET /language/schema?context=access-control.roles.list", null, OK),
        managers("GET /language/schema?context=access-control.statements.list", null, OK),
        operatorOnly("GET /language/schema?context=access-control.acl-logs.list", null, OK),
        managers("POST /language/analyze", "{'context':'tickets.list','source':'true'}", OK),
        operatorOnly("POST /language/analyze", "{'context':'access-control.acl-logs.list','source':'true'}", OK),
        everyone("GET /me/settings", null, OK),
        everyone("GET /me/settings/time-zones", null, OK),
        everyone("PATCH /me/settings", "{'themeColor':'blue'}", OK),
        everyone("PATCH /me/settings", "{'timeZone':'Asia/Tokyo'}", OK)
    );

    private static final Pattern NAME = Pattern.compile("\\{(\\w+)}");
    private static final Pattern ID = Pattern.compile("[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}");
    private static final AuditContext CONTEXT = AuditContext.system(
        "test",
        AuditExecutor.test("web-test"),
        AuditCause.test("installed-access")
    );
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final HttpClient HTTP = HttpClient.newHttpClient();

    private final AuthorizationProvisioningService authorization;
    private final GroupProvisioningService groups;
    private final IdentityProvisioningService identity;
    private final UserService users;
    private final TicketTypeService ticketTypes;
    private final TicketFieldService ticketFields;
    private final TicketService tickets;
    private final ApiRouteCatalog routes;
    private final JdbcTemplate jdbc;
    private final NimbusJwtEncoder tokens;
    private final HikariDataSource connections;

    /// The ids that stand for the names in braces.
    private final Map<String, UUID> ids = new HashMap<>();

    InstalledRoleAccessIntegrationTest(
        AuthorizationProvisioningService authorization,
        GroupProvisioningService groups,
        IdentityProvisioningService identity,
        UserService users,
        TicketTypeService ticketTypes,
        TicketFieldService ticketFields,
        TicketService tickets,
        ApiRouteCatalog routes,
        JdbcTemplate jdbc,
        JWKSource<SecurityContext> keys,
        HikariDataSource connections
    ) {
        this.authorization = authorization;
        this.groups = groups;
        this.identity = identity;
        this.users = users;
        this.ticketTypes = ticketTypes;
        this.ticketFields = ticketFields;
        this.tickets = tickets;
        this.routes = routes;
        this.jdbc = jdbc;
        this.tokens = new NimbusJwtEncoder(keys);
        this.connections = connections;
    }

    @BeforeEach
    void install() {
        AuditContexts.run(CONTEXT, this::createResources);
        this.api().users().delete(this.id("retained"));
        JsonNode type = JSON.readTree(this.api().get("/api/v0/ticket-types/" + this.id("type")));
        this.ids.put("template", UUID.fromString(type.path("data").path("currentTemplate").path("id").asString()));
        this.ids.put("oldStatement", this.statement("matrix_old", "object", "GET", "/api/v0/groups", "true"));
        this.ids.put("statement", this.statement("matrix_kept", "object", "GET", "/api/v0/groups", "true"));
        this.ids.put("role", this.role("matrix-role"));
        this.ids.put("oldRole", this.role("matrix-old"));
        this.ids.put("group", this.group("matrix-group"));
        this.ids.put("oldGroup", this.group("matrix-old"));
        this.ids.put("discussion", this.discussion());
        this.ids.put("decision", this.recordedDecision());
    }

    /// Entries are written in order, so once the last request is stored the background writer is idle.
    @AfterEach
    void waitForWriter() {
        this.recordedDecision();
        await()
            .atMost(Duration.ofSeconds(15))
            .until(() -> this.connections.getHikariPoolMXBean().getActiveConnections() == 0);
    }

    /// Verifies that no operation of the API can be added without deciding here who may use it.
    ///
    /// Given: the routes that the running application really serves below {@code /api/v0}.
    /// Expect: the operations of this test reach each of them; the history of a Ticket is tested separately.
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0009")
    @DisplayName("covers every operation that the API serves")
    void shouldNameEveryOperationWhenApiServesIt() {
        // Act
        List<String> covered = OPERATIONS.stream().map(this::route).distinct().toList();

        // Assert
        assertThat(this.routes.routes())
            .extracting(InstalledRoleAccessIntegrationTest::name)
            .hasSizeGreaterThan(40)
            .filteredOn(route -> !route.equals("GET /api/v0/tickets/{ticketId}/history"))
            .containsExactlyInAnyOrderElementsOf(covered);
    }

    /// Verifies the answer of every operation for each installed Role, and for a User who has none.
    ///
    /// Given: a User with exactly this access, valid requests and existing targets.
    /// Expect: the managers get what the installed rules say, only System Operator reaches what reveals the access of
    /// others, and Basic User and a User without a Role reach nothing but their own settings.
    @ParameterizedTest(name = "{0}")
    @EnumSource(Person.class)
    @Tag("requirement:AUTHORIZATION-FR-0009")
    @Tag("requirement:AUTHORIZATION-FR-0010")
    @Tag("requirement:AUTHORIZATION-FR-0015")
    @Tag("requirement:AUTHORIZATION-BR-0014")
    @Tag("requirement:USER-AC-0009")
    @DisplayName("answers every operation as the installed rules say")
    void shouldAnswerAsInstalledRulesSayWhenPersonCallsOperation(Person person) throws Exception {
        // Arrange
        Map<String, String> expected = OPERATIONS.stream().collect(
            Collectors.toMap(Operation::name, operation -> operation.expected(person))
        );

        // Act
        Map<String, String> actual = this.answers(OPERATIONS, person);

        // Assert
        assertThat(actual).containsExactlyInAnyOrderEntriesOf(expected);
    }

    /// Verifies that a manager really sees what is stored, because a rule that hides everything also answers 200.
    ///
    /// Given: a Group, a Role, a Statement and a Ticket that somebody else created.
    /// Expect: each list holds its record, and its total counts exactly the records that it shows.
    @ParameterizedTest(name = "{0}")
    @EnumSource(value = Person.class, names = { "ADMINISTRATOR", "SYSTEM_OPERATOR" })
    @Tag("requirement:AUTHORIZATION-FR-0009")
    @Tag("requirement:AUTHORIZATION-BR-0004")
    @DisplayName("lists the stored records for every manager")
    void shouldListStoredRecordsWhenManagerOpensList(Person person) throws Exception {
        // Arrange
        Map<String, String> stored = Map.of(
            "groups",
            "group",
            "roles",
            "role",
            "statements",
            "statement",
            "tickets",
            "ticket"
        );

        // Act
        Map<String, Listing> lists = this.lists(person, stored.keySet());

        // Assert
        assertThat(lists)
            .hasSize(4)
            .allSatisfy((name, list) -> {
                String record = Objects.requireNonNull(stored.get(name));
                assertThat(list.values()).contains(this.id(record).toString());
                assertThat(list.total()).isEqualTo(list.values().size());
            });
    }

    /// Verifies that a System Operator finds the decision of a request in the ACL log.
    ///
    /// Given: a request that the ACL log has recorded.
    /// Expect: the newest entries of the log hold it.
    @Test
    @Tag("requirement:AUTHORIZATION-FR-0015")
    @DisplayName("lists recorded decisions for a system operator")
    void shouldListRecordedDecisionWhenSystemOperatorOpensAclLog() throws Exception {
        // Act
        Listing log = this.list(Person.SYSTEM_OPERATOR, "/api/v0/acl-logs?pageSize=100", "id");

        // Assert
        assertThat(log.values()).contains(this.id("decision").toString());
    }

    /// Verifies that a refused request leaves no trace in the data of the product.
    ///
    /// Given: every operation that this User may not use, with a request that would succeed for somebody else.
    /// Expect: all are refused, and every table has the same rows as before. The ACL log is not compared, because it
    /// records refused requests on purpose.
    @ParameterizedTest(name = "{0}")
    @EnumSource(Person.class)
    @Tag("requirement:AUTHORIZATION-FR-0009")
    @Tag("requirement:AUTHORIZATION-AC-0018")
    @DisplayName("changes nothing when a request is refused")
    void shouldChangeNothingWhenRequestIsRefused(Person person) throws Exception {
        // Arrange
        List<Operation> refused = OPERATIONS.stream()
            .filter(operation -> !operation.expected(person).startsWith("2"))
            .toList();
        Map<String, String> before = this.contents();

        // Act
        Map<String, String> answers = this.answers(refused, person);

        // Assert
        assertThat(answers.values())
            .isNotEmpty()
            .allMatch(answer -> answer.startsWith("4"));
        assertThat(this.contents()).isEqualTo(before);
    }

    /// Verifies that no installed Role can change the accounts that are protected from everybody.
    ///
    /// Given: the System User, the caller, a retained, a suspended and a disabled User.
    /// Expect: changing or deleting the first three and setting the password of any of the five answers exactly like an
    /// unknown User and changes nothing, while the caller and the retained User can still be read.
    @ParameterizedTest(name = "{0}")
    @EnumSource(value = Person.class, names = { "ADMINISTRATOR", "SYSTEM_OPERATOR" })
    @Tag("requirement:USER-BR-0003")
    @Tag("requirement:USER-BR-0004")
    @Tag("requirement:USER-FR-0008")
    @Tag("requirement:USER-FR-0009")
    @DisplayName("keeps protected accounts unchanged for every manager")
    void shouldKeepProtectedAccountsWhenManagerTargetsThem(Person person) throws Exception {
        // Arrange
        List<Operation> changes = Stream.of("system", "caller", "retained")
            .flatMap(target ->
                Stream.of(
                    managers("PATCH /users/{" + target + "}", "{'lastName':'Changed','roleIds':[]}", UNKNOWN),
                    managers("DELETE /users/{" + target + "}", null, UNKNOWN)
                )
            )
            .toList();
        List<Operation> passwords = Stream.of("system", "caller", "retained", "suspended", "disabled")
            .flatMap(target ->
                Stream.of(
                    managers("GET /users/{" + target + "}/password", null, UNKNOWN),
                    managers(
                        "POST /users/{" + target + "}/password",
                        "{'password':'chosen-passphrase-22','changeRequired':true}",
                        UNKNOWN
                    )
                )
            )
            .toList();
        Map<String, String> before = this.contents();

        // Act
        Map<String, String> changed = this.answers(changes, person);
        Map<String, String> passwordChanged = this.answers(passwords, person);
        String unknown = refusal(this.send(person, "PATCH", "/api/v0/users/{unknown}", "{'lastName':'Changed'}"));
        String hidden = refusal(this.send(person, "PATCH", "/api/v0/users/{system}", "{'lastName':'Changed'}"));

        // Assert
        assertThat(changed)
            .hasSize(6)
            .allSatisfy((_, answer) -> assertThat(answer).isEqualTo(UNKNOWN));
        assertThat(passwordChanged)
            .hasSize(10)
            .allSatisfy((_, answer) -> assertThat(answer).isEqualTo(UNKNOWN));
        assertThat(hidden).isEqualTo(unknown);
        assertThat(this.contents()).isEqualTo(before);
        assertThat(this.send(person, "GET", "/api/v0/users/{caller}", null).statusCode()).isEqualTo(200);
        assertThat(this.send(person, "GET", "/api/v0/users/{retained}", null).statusCode()).isEqualTo(200);
    }

    /// Verifies that an Administrator cannot find out through People that the System User exists.
    ///
    /// Given: a full list, a filter on the username and the address of the System User.
    /// Expect: neither names nor counts the System User or the caller, and the address answers like an unknown one.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0004")
    @DisplayName("hides the System User from an administrator")
    void shouldHideSystemUserWhenAdministratorLooksForPeople() throws Exception {
        // Act
        Listing all = this.people(Person.ADMINISTRATOR, null);
        Listing filtered = this.people(Person.ADMINISTRATOR, "object.username == \"system\"");
        String unknown = refusal(this.send(Person.ADMINISTRATOR, "GET", "/api/v0/users/{unknown}", null));
        HttpResponse<String> system = this.send(Person.ADMINISTRATOR, "GET", "/api/v0/users/{system}", null);

        // Assert
        assertThat(all.values())
            .contains("person", Person.SYSTEM_OPERATOR.username(), Person.BASIC_USER.username())
            .doesNotContain("system", Person.ADMINISTRATOR.username());
        assertThat(all.total()).isEqualTo(all.values().size());
        assertThat(filtered).isEqualTo(new Listing(List.of(), 0));
        assertThat(system.statusCode()).isEqualTo(404);
        assertThat(refusal(system)).isEqualTo(unknown);
    }

    /// Verifies that a System Operator sees every account except the one in use.
    ///
    /// Given: the same list, filter and address that show nothing to an Administrator.
    /// Expect: the System User is listed, counted, found and opened, and only the caller is missing.
    @Test
    @Tag("requirement:AUTHORIZATION-BR-0004")
    @DisplayName("shows the System User to a system operator")
    void shouldShowSystemUserWhenSystemOperatorLooksForPeople() throws Exception {
        // Act
        Listing all = this.people(Person.SYSTEM_OPERATOR, null);
        Listing filtered = this.people(Person.SYSTEM_OPERATOR, "object.username == \"system\"");
        String opened = answer(this.send(Person.SYSTEM_OPERATOR, "GET", "/api/v0/users/{system}", null));

        // Assert
        assertThat(all.values())
            .contains("system", "person", Person.ADMINISTRATOR.username())
            .doesNotContain(Person.SYSTEM_OPERATOR.username());
        assertThat(all.total()).isEqualTo(all.values().size());
        assertThat(filtered).isEqualTo(new Listing(List.of("system"), 1));
        assertThat(opened).isEqualTo(OK);
    }

    /// Verifies who may read the history of a Ticket.
    ///
    /// Given: a Ticket that the caller created and one that somebody else created. Basic User gets a custom Role on top
    /// that reads and changes Tickets, so that a refusal can only come from the history itself.
    /// Expect: every member of the Global Group reads the history of their own Ticket. Only System Operator reads the
    /// other one; for the others it answers exactly like an unknown Ticket, although they can read and change it.
    @Test
    @Tag("requirement:AUDIT-FR-0012")
    @DisplayName("shows the history of a ticket only to its creator and to a system operator")
    void shouldHideHistoryWhenReaderDidNotCreateTicket() throws Exception {
        // Arrange
        this.letBasicUserEditTickets();
        List<Person> limited = List.of(Person.ADMINISTRATOR, Person.BASIC_USER);

        // Act
        List<String> own = this.histories(List.of(Person.values()), "ownTicket");
        List<String> others = this.histories(limited, "ticket");
        List<String> unknown = this.histories(limited, "unknown");
        String operator = this.history(Person.SYSTEM_OPERATOR, "ticket");
        String missing = this.history(Person.SYSTEM_OPERATOR, "unknown");
        String read = answer(this.send(Person.BASIC_USER, "GET", "/api/v0/tickets/{ticket}", null));
        String change = answer(this.send(Person.BASIC_USER, "PATCH", "/api/v0/tickets/{ticket}", "{'title':'Edited'}"));

        // Assert
        assertThat(own).hasSize(4).startsWith("200 with 1", "200 with 1", "200 with 1");
        assertThat(own.getLast()).startsWith(REFUSED);
        assertThat(others)
            .isEqualTo(unknown)
            .allMatch(answer -> answer.startsWith(UNKNOWN_TICKET));
        assertThat(operator).isEqualTo("200 with 1");
        assertThat(missing).startsWith(UNKNOWN_TICKET);
        assertThat(List.of(read, change)).containsOnly(OK);
    }

    private static Operation managers(String request, @Nullable String body, String answer) {
        return new Operation(request, body, answer, answer, REFUSED);
    }

    private static Operation operatorOnly(String request, @Nullable String body, String answer) {
        return new Operation(request, body, REFUSED, answer, REFUSED);
    }

    private static Operation everyone(String request, @Nullable String body, String answer) {
        return new Operation(request, body, answer, answer, answer);
    }

    private static String name(ApiRoute route) {
        return route.method() + " " + route.path();
    }

    /// Returns the status, and the error code of a refusal.
    private static String answer(HttpResponse<String> response) {
        String code = parse(response).path("error").path("code").asString("");
        return (response.statusCode() + " " + code).strip();
    }

    /// Returns all that a refusal tells its caller, without the id that the caller sent.
    private static String refusal(HttpResponse<String> response) {
        JsonNode body = parse(response);
        String text = body.path("message") + " " + body.path("error") + " " + body.path("data");
        return answer(response) + " " + ID.matcher(text).replaceAll("{id}");
    }

    private static JsonNode parse(HttpResponse<String> response) {
        return JSON.readTree(response.body());
    }

    /// Creates the installed access, one person for each of its Roles, and the resources that requests target.
    private void createResources() {
        InstalledAccess installed = InstalledAccess.install(this.authorization, this.groups);
        List<UUID> global = List.of(installed.group("global"));
        this.ids.put("installedGroup", installed.group("global"));
        this.ids.put("installedRole", installed.role("basic-user"));
        this.ids.put("system", this.users.findForAuthentication("system").orElseThrow().id());
        this.ids.put("unknown", UUID.randomUUID());

        this.user(Person.ADMINISTRATOR.username(), List.of(installed.role("administrator")), global);
        this.user(Person.SYSTEM_OPERATOR.username(), List.of(installed.role("system-operator")), global);
        this.user(Person.BASIC_USER.username(), List.of(), global);
        this.user(Person.NO_ROLE.username(), List.of(), List.of());
        for (String username : List.of("person", "leaver", "retained", "suspended", "disabled")) {
            this.user(username, List.of(), global);
        }
        this.jdbc.update("update users set status = 'SUSPENDED' where username = 'suspended'");
        this.jdbc.update("update users set status = 'DISABLED' where username = 'disabled'");

        UUID type = this.ticketTypes.create("matrix-type", "Matrix", List.of()).id();
        this.ids.put("type", type);
        this.ids.put(
            "field",
            this.ticketFields.create("matrixField", Map.of("en", "Field"), TicketFieldType.STRING).id()
        );
        this.ticket("ticket", type, "person");
        for (Person person : Person.values()) {
            this.ticket(person.username() + " ownTicket", type, person.username());
        }
    }

    private void user(String username, List<UUID> roles, List<UUID> memberships) {
        UUID id = this.identity.reconcileUser(username, null, List.of(), "Matrix", "User", roles, memberships).id();
        this.ids.put(username, id);
        this.ids.put(username + " caller", id);
    }

    private void ticket(String name, UUID type, String creator) {
        this.ids.put(name, this.tickets.create(type, name, "OPEN", Map.of(), this.id(creator), null));
    }

    private UUID statement(String code, String scope, String method, String path, String policy) {
        StatementTarget target = new StatementTarget(new StatementApiTarget(method, path));
        return this.api()
            .statements()
            .create(new CreateStatementRequest(code, null, "allow", scope, target, policy));
    }

    private UUID role(String code) {
        return this.api()
            .roles()
            .create(new CreateRoleRequest(code, null, List.of()));
    }

    private UUID group(String code) {
        return this.api()
            .groups()
            .create(new CreateGroupRequest(code, null, List.of(), List.of()));
    }

    private UUID discussion() {
        String discussions = "/api/v0/tickets/" + this.id("ticket") + "/discussions";
        String body = "{\"title\":\"Matrix\",\"description\":\"Text\"}";
        String created = Objects.requireNonNull(
            this.api().send(HttpMethod.POST, discussions, Map.of(), body).getBody()
        );
        return UUID.fromString(JSON.readTree(created).path("data").path("id").asString());
    }

    private void letBasicUserEditTickets() {
        UUID editor = this.role("matrix-editor");
        String ticket = "/api/v0/tickets/[^/]+";
        this.api()
            .roles()
            .replaceStatements(
                editor,
                List.of(
                    this.statement("matrix_request", "request", "*", ticket, "return true;"),
                    this.statement("matrix_read", "object", "GET", ticket, "true"),
                    this.statement("matrix_change", "object", "PATCH", ticket, "true")
                )
            );
        AuditContexts.run(CONTEXT, () ->
            this.user(Person.BASIC_USER.username(), List.of(editor), List.of(this.id("installedGroup")))
        );
    }

    private UUID id(String name) {
        return Objects.requireNonNull(this.ids.get(name), name);
    }

    /// Fills in the ids. The caller and the Ticket that they created differ for each person.
    private String fill(String template, Person person) {
        return NAME.matcher(template).replaceAll(match -> {
            String name = Objects.requireNonNull(match.group(1));
            UUID own = this.ids.get(person.username() + " " + name);
            return (own == null ? this.id(name) : own).toString();
        });
    }

    private String route(Operation operation) {
        String path = this.fill(operation.path(), Person.ADMINISTRATOR).replaceFirst("\\?.*", "");
        return name(this.routes.find(operation.method(), path).orElseThrow());
    }

    private Map<String, String> answers(List<Operation> operations, Person person) throws Exception {
        Map<String, String> answers = new LinkedHashMap<>();
        for (Operation operation : operations) {
            HttpResponse<String> response = this.send(person, operation.method(), operation.path(), operation.body());
            answers.put(operation.name(), answer(response));
        }
        return answers;
    }

    private List<String> histories(List<Person> readers, String ticket) throws Exception {
        List<String> histories = new ArrayList<>();
        for (Person reader : readers) {
            histories.add(this.history(reader, ticket));
        }
        return histories;
    }

    private String history(Person reader, String ticket) throws Exception {
        HttpResponse<String> response = this.send(reader, "GET", "/api/v0/tickets/{" + ticket + "}/history", null);
        return response.statusCode() == 200 ? "200 with " + total(response) : refusal(response);
    }

    private Listing people(Person reader, @Nullable String filter) throws Exception {
        String query = filter == null ? "" : "&filterBy=" + URLEncoder.encode(filter, StandardCharsets.UTF_8);
        return this.list(reader, "/api/v0/users?pageSize=100" + query, "username");
    }

    private Map<String, Listing> lists(Person reader, Collection<String> names) throws Exception {
        Map<String, Listing> lists = new HashMap<>();
        for (String name : names) {
            lists.put(name, this.list(reader, "/api/v0/" + name + "?pageSize=100", "id"));
        }
        return lists;
    }

    private Listing list(Person reader, String path, String field) throws Exception {
        HttpResponse<String> response = this.send(reader, "GET", path, null);
        assertThat(response.statusCode()).as(response.body()).isEqualTo(200);
        List<String> values = parse(response)
            .path("data")
            .valueStream()
            .map(entry -> entry.path(field).asString())
            .toList();
        return new Listing(values, total(response));
    }

    private static long total(HttpResponse<String> response) {
        return parse(response).path("meta").path("pagination").path("offset").path("totalItems").asLong();
    }

    /// Returns a digest of every table that a request of this test could change.
    private Map<String, String> contents() {
        return this.jdbc
            .queryForList(
                """
                select table_name as name,
                    md5(query_to_xml(format('select * from %I t order by t::text', table_name), true, false, '')::text)
                        as digest
                from information_schema.tables
                where table_schema = current_schema()
                    and table_type = 'BASE TABLE'
                    and table_name not like 'acl_log%'
                    and table_name not like 'oauth2_authorization%'
                """
            )
            .stream()
            .collect(
                Collectors.toMap(row -> String.valueOf(row.get("name")), row -> String.valueOf(row.get("digest")))
            );
    }

    /// Sends a request that Access Control decides and returns its id once the ACL log holds the decision.
    private UUID recordedDecision() {
        var headers = this.api().send(HttpMethod.GET, "/api/v0/groups", Map.of(), null).getHeaders();
        UUID id = UUID.fromString(Objects.requireNonNull(headers.getFirst("X-Request-Id")));
        await()
            .atMost(Duration.ofSeconds(15))
            .until(() ->
                Boolean.TRUE.equals(
                    this.jdbc.queryForObject(
                        "select exists (select 1 from acl_log_entries where request_id = ?)",
                        Boolean.class,
                        id
                    )
                )
            );
        return id;
    }

    private HttpResponse<String> send(
        Person person,
        String method,
        String path,
        @Nullable String body
    ) throws Exception {
        HttpRequest.BodyPublisher content =
            body == null
                ? HttpRequest.BodyPublishers.noBody()
                : HttpRequest.BodyPublishers.ofString(this.fill(body, person).replace('\'', '"'));
        return HTTP.send(
            HttpRequest.newBuilder(URI.create("http://localhost:" + this.port() + this.fill(path, person)))
                .header("Authorization", "Bearer " + this.token(person))
                .header("Content-Type", "application/json")
                .method(method, content)
                .build(),
            HttpResponse.BodyHandlers.ofString()
        );
    }

    /// Issues what the token endpoint issues after an interactive sign-in.
    private String token(Person person) {
        AuthenticationInfo user = this.users.findForAuthentication(this.id(person.username())).orElseThrow();
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
            .issuer("http://localhost:" + this.port())
            .subject(user.username())
            .issuedAt(now)
            .expiresAt(now.plusSeconds(300))
            .claim("principal_type", "user")
            .claim("user_id", user.id().toString())
            .claim("principal_username", user.username())
            .claim(CredentialRevisionClaim.NAME, Long.toString(user.credentialRevision()))
            .build();
        return this.tokens.encode(JwtEncoderParameters.from(claims)).getTokenValue();
    }

    /// The four kinds of access that this test compares. The first three are members of the installed Global Group.
    private enum Person {
        ADMINISTRATOR,
        SYSTEM_OPERATOR,
        BASIC_USER,
        NO_ROLE;

        private String username() {
            return "as-" + this.name().toLowerCase(Locale.ROOT).replace('_', '-');
        }
    }

    /// One request and its answer for each kind of access.
    ///
    /// @param request the method and the path below {@code /api/v0}, with names in braces for ids
    /// @param body the JSON body with single quotes, or null for none
    /// @param others the answer for Basic User and for a User without a Role, which never differ here
    private record Operation(
        String request,
        @Nullable String body,
        String administrator,
        String systemOperator,
        String others
    ) {
        private String name() {
            return this.body == null ? this.request : this.request + " " + this.body;
        }

        private String method() {
            return this.request.substring(0, this.request.indexOf(' '));
        }

        private String path() {
            return "/api/v0" + this.request.substring(this.request.indexOf(' ') + 1);
        }

        private String expected(Person person) {
            return switch (person) {
                case ADMINISTRATOR -> this.administrator;
                case SYSTEM_OPERATOR -> this.systemOperator;
                case BASIC_USER, NO_ROLE -> this.others;
            };
        }
    }

    /// One field of every entry of a list, and the total that the list states.
    private record Listing(List<String> values, long total) {}
}
