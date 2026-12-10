package io.taskmigo.testing.postgres;

import java.lang.annotation.ElementType;
import java.lang.annotation.Inherited;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.TestExecutionListeners;
import org.springframework.test.context.TestPropertySource;

/// Provides a resettable PostgreSQL fixture scoped to the cached Spring test context.
/// Restores the initialized database before each sequential test method, ahead of scenario setup.
/// Evict the context separately if mutable bean state cannot be reused.
@Target(ElementType.TYPE)
@Inherited
@Retention(RetentionPolicy.RUNTIME)
@Import(ResettablePostgresTestConfiguration.class)
@TestExecutionListeners(
    listeners = PostgresResetTestExecutionListener.class,
    mergeMode = TestExecutionListeners.MergeMode.MERGE_WITH_DEFAULTS
)
@TestPropertySource(
    properties = { "spring.datasource.hikari.allow-pool-suspension=true", "spring.datasource.hikari.minimum-idle=0" }
)
public @interface ResettablePostgresTest {}
