# Migration lifecycle

The dedicated Migration application runs Flyway and then reconciles managed resources. Web and Worker do not independently migrate the database.

## Choose the correct extension point

| Intent                                                                           | Mechanism                                                                                |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Maintain system-owned User, Group, Role, Statement or OAuth Client configuration | Update the existing declarative migration resources                                      |
| Create ordinary data only during installation                                    | Register an `InstallationInitializer` Spring component                                   |
| Transform existing historical data                                               | Design a versioned migration for the actual transformation; no generic runner exists yet |
| Change the database schema                                                       | Follow the current Flyway policy in the root AGENTS.md                                   |

Initializers receive an immutable `InstallationContext` containing the installation plan, System User ID, and first Ticket option. They share the managed provisioning transaction, audit attribution and bounded retry. Use domain-owned APIs, avoid external side effects inside retryable transactions, and declare ordering only for a real initializer dependency.

The current first-install predicate is creation of the reserved System User. An existing installation must not replay ordinary seed data. An explicit persistent installation marker and immutable schema evolution remain tracked in [issue #359](https://github.com/taskmigo/taskmigo/issues/359); this extension point does not establish support for upgrading arbitrary historical database schemas.

The Migration integration tests exercise initial provisioning, retries/concurrency, rollback, the disabled example option, and repeated installation. Add a regression test for each new initializer's actual domain behavior.
