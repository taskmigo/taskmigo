package io.taskmigo.authorization.statement;

import java.util.HashMap;
import java.util.Map;

/// Compares the target paths of Statements with each other and with the routes of the API.
///
/// One instance answers the questions about one change of access or one target. It reads each path once and does a
/// bounded amount of work. When that is used up, it answers what gives the most access, so an expensive change is refused
/// rather than slow. A request must not need this each time.
public final class StatementTargetPaths {

    private static final long MAX_WORK = 5_000_000;

    private final Map<String, PathLanguage> expressions = new HashMap<>();
    private final Map<String, PathLanguage> templates = new HashMap<>();
    private final PathLanguage.Work work;

    /// Starts with the work that one change of access may take.
    public StatementTargetPaths() {
        this(MAX_WORK);
    }

    /// Starts with an own limit of work, for questions that a request may ask.
    public StatementTargetPaths(long maxWork) {
        this.work = new PathLanguage.Work(maxWork);
    }

    /// Returns whether an API address may exist that both target paths cover.
    public boolean overlap(String path, String other) {
        return path.equals(other) || this.expression(path).intersects(this.expression(other), this.work);
    }

    /// Returns whether a target path certainly covers every address that the other one covers.
    public boolean includes(String path, String other) {
        return path.equals(other) || this.expression(path).includes(this.expression(other), this.work);
    }

    /// Returns whether a target path may cover an address of a route.
    ///
    /// @param template the path of the route, where a name in braces stands for any single name
    public boolean mayCover(String path, String template) {
        return this.expression(path).intersects(this.template(template), this.work);
    }

    /// Returns whether a target path certainly covers every address of a route.
    ///
    /// @param template the path of the route, where a name in braces stands for any single name
    public boolean coversAll(String path, String template) {
        return this.expression(path).includes(this.template(template), this.work);
    }

    private PathLanguage expression(String path) {
        PathLanguage known = this.expressions.get(path);
        if (known == null) {
            known = PathLanguage.ofExpression(path, this.work);
            this.expressions.put(path, known);
        }
        return known;
    }

    private PathLanguage template(String template) {
        return this.templates.computeIfAbsent(template, PathLanguage::ofTemplate);
    }
}
