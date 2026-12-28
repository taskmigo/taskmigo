package io.taskmigo.authorization.log.application;

import io.taskmigo.authorization.core.AccessScope;
import io.taskmigo.authorization.log.RecordedObject;
import io.taskmigo.authorization.log.RecordedObject.Before;
import io.taskmigo.authorization.log.RecordedRequest;
import io.taskmigo.authorization.log.application.api.AclLogRecorder;
import io.taskmigo.authorization.object.ObjectAttributeSource;
import io.taskmigo.authorization.object.application.api.ObjectAuthorizationSimulation;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementSourceResolver;
import io.taskmigo.authorization.request.application.resolution.EffectiveStatementSourceResolver.Resolution;
import io.taskmigo.authorization.request.application.service.StatementAssessor;
import io.taskmigo.authorization.request.application.service.StatementAssessor.Compiled;
import io.taskmigo.authorization.statement.StatementInfo;
import io.taskmigo.query.QueryFieldContext;
import io.taskmigo.query.QuerySchemaView;
import java.time.Duration;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/// Explains and writes recorded requests in one background thread, so requests neither wait nor fail.
///
/// Requests of the same user that arrive together share one look-up of what the user holds.
public final class AclLogQueue implements AclLogRecorder {

    private static final Logger LOGGER = LoggerFactory.getLogger(AclLogQueue.class);
    private static final int CAPACITY = 1_000;
    private static final int BATCH = 100;
    /// Gathers requests that arrive together, while Roles and Groups are still read close to the time of the request.
    private static final Duration GATHER = Duration.ofMillis(200);
    private static final Duration POLL = Duration.ofMillis(500);
    private static final Duration STOP = Duration.ofSeconds(10);

    private final BlockingQueue<RecordedRequest> waiting = new ArrayBlockingQueue<>(CAPACITY);
    private final AtomicLong lost = new AtomicLong();
    private final Thread writer = new Thread(this::run, "acl-log");
    private final EffectiveStatementSourceResolver effective;
    private final RequestExplainer explainer;
    private final AclLogStore store;
    private volatile boolean stopping;

    public AclLogQueue(
        EffectiveStatementSourceResolver effective,
        StatementAssessor assessor,
        ObjectAuthorizationSimulation objects,
        List<ObjectAttributeSource> attributes,
        RequestBodyReader bodies,
        AclLogStore store
    ) {
        this.effective = effective;
        this.explainer = new RequestExplainer(assessor, objects, attributes, new ExchangeMasking(bodies));
        this.store = store;
        this.writer.setDaemon(true);
    }

    /// Starts writing.
    public void start() {
        this.writer.start();
    }

    /// Writes what is still waiting, for a limited time.
    public void stop() {
        this.stopping = true;
        try {
            this.writer.join(STOP);
        } catch (InterruptedException _) {
            Thread.currentThread().interrupt();
        }
    }

    @Override
    public RecordedObject object(
        QuerySchemaView schema,
        QueryFieldContext context,
        @Nullable UUID id,
        boolean changes
    ) {
        RecordedObject object = new RecordedObject(schema, context, id, null);
        if (id == null || !changes) {
            return object;
        }
        try {
            Before before = new Before(this.explainer.attributes(object).orElse(null));
            return new RecordedObject(schema, context, id, before);
        } catch (RuntimeException exception) {
            LOGGER.warn("The ACL log cannot read the object of {} before it changes", schema.operation(), exception);
            return object;
        }
    }

    @Override
    public void record(RecordedRequest request) {
        if (!this.waiting.offer(request)) {
            this.lost.incrementAndGet();
        }
    }

    private void run() {
        while (!this.stopping || !this.waiting.isEmpty()) {
            try {
                List<RecordedRequest> batch = this.next();
                if (!batch.isEmpty()) {
                    this.write(batch);
                }
            } catch (InterruptedException _) {
                Thread.currentThread().interrupt();
                return;
            }
        }
    }

    private List<RecordedRequest> next() throws InterruptedException {
        RecordedRequest first = this.waiting.poll(POLL.toMillis(), TimeUnit.MILLISECONDS);
        if (first == null) {
            return List.of();
        }
        if (!this.stopping) {
            Thread.sleep(GATHER);
        }
        List<RecordedRequest> batch = new ArrayList<>(BATCH);
        batch.add(first);
        this.waiting.drainTo(batch, BATCH - 1);
        return batch;
    }

    private void write(List<RecordedRequest> batch) {
        long skipped = this.lost.getAndSet(0);
        if (skipped > 0) {
            LOGGER.warn("The ACL log lost {} requests because too many were waiting", skipped);
        }
        List<AclLogEntry> entries = this.explain(batch);
        try {
            this.store.save(entries);
        } catch (RuntimeException exception) {
            LOGGER.debug("The ACL log retries {} entries one by one", entries.size(), exception);
            entries.forEach(this::writeAlone);
        }
    }

    /// Keeps the others when one entry cannot be written. It also repeats a batch that collided with another server
    /// process, which stored the same Statement at the same moment.
    private void writeAlone(AclLogEntry entry) {
        try {
            this.store.save(List.of(entry));
        } catch (RuntimeException exception) {
            LOGGER.warn("The ACL log cannot store request {}", entry.requestId(), exception);
        }
    }

    private List<AclLogEntry> explain(List<RecordedRequest> batch) {
        Map<Holder, Resolution> held = new HashMap<>();
        // A policy depends on the runtime fields of its request.
        Map<QueryFieldContext, Map<StatementInfo, Compiled>> compiled = new HashMap<>();
        List<AclLogEntry> entries = new ArrayList<>();
        for (RecordedRequest request : batch) {
            try {
                Holder holder = new Holder(
                    request.evidence().request().accessScope(),
                    request.evidence().principal().id()
                );
                Resolution resolution = held.computeIfAbsent(holder, this::held);
                entries.add(
                    this.explainer.explain(
                        request,
                        resolution,
                        compiled.computeIfAbsent(request.evidence().fields(), _ -> new HashMap<>())
                    )
                );
            } catch (RuntimeException exception) {
                LOGGER.warn("The ACL log cannot explain request {}", request.requestId(), exception);
            }
        }
        return entries;
    }

    private Resolution held(Holder holder) {
        try {
            return this.effective.resolve(holder.accessScope(), holder.userId(), null, Set.of());
        } catch (RuntimeException exception) {
            // The decision is still worth keeping, for example when the user has just been deleted.
            LOGGER.warn("The ACL log cannot read what user {} holds", holder.userId(), exception);
            return new Resolution(List.of(), List.of(), List.of(), List.of());
        }
    }

    /// Somebody who sent a request, and where it was decided.
    private record Holder(AccessScope accessScope, UUID userId) {}
}
