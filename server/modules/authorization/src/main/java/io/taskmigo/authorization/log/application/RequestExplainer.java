package io.taskmigo.authorization.log.application;

import io.taskmigo.authorization.log.ObjectState;
import io.taskmigo.authorization.log.RecordedObject;
import io.taskmigo.authorization.log.RecordedRequest;
import io.taskmigo.authorization.log.application.AclLogEntry.Access;
import io.taskmigo.authorization.log.application.AclLogEntry.Actor;
import io.taskmigo.authorization.log.application.AclLogEntry.Evaluation;
import io.taskmigo.authorization.log.application.AclLogEntry.HeldStatement;
import io.taskmigo.authorization.object.ObjectAttributeSource;
import io.taskmigo.authorization.object.application.api.ObjectAuthorizationSimulation;
import io.taskmigo.authorization.object.application.api.ObjectAuthorizationSimulation.ResourceReading;
import io.taskmigo.authorization.request.AuthorizationEvidence;
import io.taskmigo.authorization.request.AuthorizationPrincipal;
import io.taskmigo.authorization.request.DelegationRuling;
import io.taskmigo.authorization.request.StatementSource;
import io.taskmigo.authorization.request.application.api.StatementPlayground.Outcome;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementSourceResolver.Resolution;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementSourceResolver.SourcedStatement;
import io.taskmigo.authorization.request.application.service.RequestConditions;
import io.taskmigo.authorization.request.application.service.StatementAssessor;
import io.taskmigo.authorization.request.application.service.StatementAssessor.Assessment;
import io.taskmigo.authorization.request.application.service.StatementAssessor.Compiled;
import io.taskmigo.authorization.request.application.service.StatementAssessor.Ruling;
import io.taskmigo.authorization.statement.Effect;
import io.taskmigo.authorization.statement.Scope;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.foundation.redaction.Redaction;
import io.taskmigo.query.QueryFieldDescriptor;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.UUID;
import java.util.stream.Collectors;
import org.jspecify.annotations.Nullable;

/// Explains a finished request with the Statements that really decided it.
final class RequestExplainer {

    private static final int FORBIDDEN = 403;
    private static final int FIRST_ERROR = 400;

    private final StatementAssessor assessor;
    private final ObjectAuthorizationSimulation objects;
    private final List<ObjectAttributeSource> attributes;
    private final ExchangeMasking masking;

    RequestExplainer(
        StatementAssessor assessor,
        ObjectAuthorizationSimulation objects,
        List<ObjectAttributeSource> attributes,
        ExchangeMasking masking
    ) {
        this.assessor = assessor;
        this.objects = objects;
        this.attributes = List.copyOf(attributes);
        this.masking = masking;
    }

    /// Reads the attributes of one object, or nothing when it does not exist.
    Optional<Map<String, Object>> attributes(RecordedObject object) {
        UUID id = object.id();
        return id == null
            ? Optional.empty()
            : this.attributes
                  .stream()
                  .filter(source -> source.owns(object.schema()))
                  .findFirst()
                  .orElseThrow(() ->
                      new IllegalStateException("No attribute source for operation " + object.schema().operation())
                  )
                  .read(id, object.context());
    }

    /// @param held what the actor holds
    /// @param compiled the policies compiled so far with the fields of this request
    AclLogEntry explain(RecordedRequest request, Resolution held, Map<StatementInfo, Compiled> compiled) {
        AuthorizationEvidence evidence = request.evidence();
        RecordedObject object = evidence.granted() ? request.object() : null;
        Map<String, Object> found = this.found(object);
        ObjectState state = state(object, found);
        // Conditions on a collection hold for each object, so they are only checked for errors here.
        ResourceReading reading =
            object == null || state == ObjectState.MISSING
                ? null
                : this.objects.read(object.schema(), object.context(), found == null ? Map.of() : found);

        Map<UUID, List<StatementSource>> sources = held
            .statements()
            .stream()
            .collect(Collectors.toMap(sourced -> sourced.statement().id(), SourcedStatement::sources));
        List<Assessment> assessments = this.assess(evidence, sources, compiled, reading);

        Ruling ruling = Ruling.of(assessments, state == ObjectState.FOUND);
        boolean collection = state == ObjectState.COLLECTION;
        boolean objectFails =
            collection &&
            assessments.stream().anyMatch(each -> each.stage() == Scope.OBJECT && each.outcome() == Outcome.FAILS);
        DelegationRuling delegation = request.delegation();
        boolean refusedCollection =
            delegation == null && (objectFails || (collection && request.exchange().status() == FORBIDDEN));
        // The object may have changed since; a successful response proves that access was allowed.
        boolean outdated = state == ObjectState.FOUND && !ruling.decision().allowed() && succeeded(request);
        boolean allowed =
            delegation == null
                ? evidence.granted() && !refusedCollection && (outdated || state != ObjectState.FOUND || allows(ruling))
                : delegation.allowed();

        List<Evaluation> evaluations = new ArrayList<>();
        Set<String> compared = new TreeSet<>();
        for (Assessment assessment : assessments) {
            boolean perObject = collection && assessment.stage() == Scope.OBJECT;
            boolean decides = refusedCollection
                ? perObject && assessment.outcome() == Outcome.FAILS
                : delegation == null && !outdated && ruling.isDecidedBy(assessment);
            boolean fails = assessment.outcome() == Outcome.FAILS;
            compared.addAll(assessment.comparedAttributes());
            evaluations.add(
                new Evaluation(
                    assessment.statement(),
                    perObject && !fails ? null : assessment.outcome(),
                    !perObject && assessment.comparesAbsent(),
                    assessment.error(),
                    decides
                )
            );
        }
        evaluations.addAll(evaluations(delegation));
        boolean erased = object != null && object.before() != null && this.attributes(object).isEmpty();
        return new AclLogEntry(
            request.requestId(),
            request.occurredAt(),
            actor(request, erased),
            access(evidence, held, sources),
            evidence.request().accessScope(),
            evidence.request().method(),
            evidence.request().path(),
            request.exchange().status(),
            allowed,
            decidedIn(delegation, refusedCollection, ruling),
            state,
            object == null ? null : object.id(),
            erased ? Map.of() : values(found, compared),
            evaluations,
            this.masking.mask(request.exchange())
        );
    }

    /// Lists what the Delegation Statements said. A later stage is reached only when the one before allowed the request.
    private static List<Evaluation> evaluations(@Nullable DelegationRuling delegation) {
        if (delegation == null) {
            return List.of();
        }
        List<Assessment> assessments = delegation
            .verdicts()
            .stream()
            .map(verdict ->
                new Assessment(
                    verdict.statement(),
                    List.of(),
                    Scope.DELEGATION,
                    outcome(verdict),
                    false,
                    Set.of(),
                    verdict.error()
                )
            )
            .toList();
        Ruling ruling = Ruling.of(assessments, Scope.DELEGATION);
        return assessments
            .stream()
            .map(assessment ->
                new Evaluation(
                    assessment.statement(),
                    assessment.outcome(),
                    false,
                    assessment.error(),
                    ruling.isDecidedBy(assessment)
                )
            )
            .toList();
    }

    private static Outcome outcome(DelegationRuling.Verdict verdict) {
        if (verdict.error() != null) {
            return Outcome.FAILS;
        }
        if (!verdict.matches()) {
            return Outcome.DOES_NOT_MATCH;
        }
        return verdict.statement().effect() == Effect.ALLOW ? Outcome.ALLOWS : Outcome.DENIES;
    }

    private static Scope decidedIn(@Nullable DelegationRuling delegation, boolean refusedCollection, Ruling ruling) {
        if (delegation != null) {
            return Scope.DELEGATION;
        }
        return refusedCollection ? Scope.OBJECT : ruling.decision().decidedIn();
    }

    /// A request that erases an object, such as deleting a User for good, must not bring its data back. That includes the
    /// names of users who erase themselves.
    private static Actor actor(RecordedRequest request, boolean erased) {
        AuthorizationPrincipal principal = request.evidence().principal();
        RecordedObject object = request.object();
        if (erased && object != null && principal.id().equals(object.id())) {
            return new Actor(principal.id(), null, null);
        }
        return new Actor(principal.id(), principal.username(), request.actorName());
    }

    private List<Assessment> assess(
        AuthorizationEvidence evidence,
        Map<UUID, List<StatementSource>> sources,
        Map<StatementInfo, Compiled> compiled,
        @Nullable ResourceReading reading
    ) {
        RequestConditions conditions = new RequestConditions(
            evidence.principal(),
            evidence.request(),
            evidence.functions()
        );
        List<Assessment> assessments = new ArrayList<>();
        for (StatementInfo statement : evidence.statements()) {
            Assessment assessment = this.assessor.assess(
                statement,
                sources.getOrDefault(statement.id(), List.of()),
                evidence.request().method(),
                evidence.request().path(),
                evidence.fields(),
                compiled,
                conditions,
                reading,
                new HashSet<>()
            );
            if (assessment != null) {
                assessments.add(assessment);
            }
        }
        return assessments;
    }

    private @Nullable Map<String, Object> found(@Nullable RecordedObject object) {
        if (object == null || object.id() == null) {
            return null;
        }
        RecordedObject.Before before = object.before();
        Map<String, Object> all = before == null ? this.attributes(object).orElse(null) : before.attributes();
        if (all == null) {
            return null;
        }
        // An operation offers only some attributes of its object to Statements.
        Set<String> offered = object
            .schema()
            .fields(object.context())
            .stream()
            .map(QueryFieldDescriptor::path)
            .map(path -> path.text())
            .collect(Collectors.toSet());
        Map<String, Object> result = new TreeMap<>();
        all.forEach((path, value) -> {
            if (offered.contains(path)) {
                result.put(path, plain(value));
            }
        });
        return result;
    }

    private static ObjectState state(@Nullable RecordedObject object, @Nullable Map<String, Object> found) {
        if (object == null) {
            return ObjectState.NONE;
        }
        if (object.id() == null) {
            return ObjectState.COLLECTION;
        }
        return found == null ? ObjectState.MISSING : ObjectState.FOUND;
    }

    /// Statements are compared as they were at the time of the request. A path is unknown when the grant was removed
    /// before the entry was written.
    private static Access access(
        AuthorizationEvidence evidence,
        Resolution held,
        Map<UUID, List<StatementSource>> sources
    ) {
        List<HeldStatement> statements = evidence
            .statements()
            .stream()
            .sorted(Comparator.comparing(StatementInfo::id))
            .map(statement ->
                new HeldStatement(
                    statement,
                    sources
                        .getOrDefault(statement.id(), List.of())
                        .stream()
                        .sorted(Comparator.comparing(StatementSource::toString))
                        .toList()
                )
            )
            .toList();
        return new Access(held.roles(), held.groups(), statements);
    }

    private static Map<String, @Nullable Object> values(@Nullable Map<String, Object> found, Set<String> compared) {
        Map<String, @Nullable Object> values = new TreeMap<>();
        if (found != null) {
            compared.forEach(path -> values.put(path, Redaction.field(path, found.get(path))));
        }
        return values;
    }

    private static Object plain(Object value) {
        return switch (value) {
            case Number _, Boolean _ -> value;
            case List<?> items -> items.stream().map(String::valueOf).toList();
            default -> value.toString();
        };
    }

    private static boolean allows(Ruling ruling) {
        return ruling.decision().allowed();
    }

    private static boolean succeeded(RecordedRequest request) {
        return request.exchange().status() < FIRST_ERROR;
    }
}
