package io.taskmigo.testing.postgres;

import org.springframework.test.context.TestContext;
import org.springframework.test.context.support.AbstractTestExecutionListener;

/// Restores the context's database before JUnit scenario setup and Spring test transactions.
public final class PostgresResetTestExecutionListener extends AbstractTestExecutionListener {

    @Override
    public int getOrder() {
        return 3500;
    }

    @Override
    public void beforeTestMethod(TestContext testContext) {
        testContext.getApplicationContext().getBean(PostgresDatabaseReset.class).reset();
    }
}
