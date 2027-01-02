# Taskmigo

Taskmigo is an open-source project management platform and a modern alternative to Redmine.

This repository is the main development home for Taskmigo. It contains the application source, deployment resources, and tests.

## Contributing

Contributions are welcome. Before making a change, read [`CONTRIBUTING.md`](CONTRIBUTING.md) for repository-wide development requirements, verification steps, and pull request guidelines.

Please keep contributions focused, add or update tests and documentation when applicable, and ensure the relevant checks pass before requesting review.

Repository-specific instructions for automated contributors are documented in [`AGENTS.md`](AGENTS.md).

## Repository

Taskmigo is developed as a monorepo. The main areas are:

- [`client/`](client/) — Client application.
- [`server/`](server/) — Server applications and shared server code.
- [`helm/`](helm/) and [`deploy/`](deploy/) — Deployment resources.
- [`e2e/`](e2e/) — End-to-end tests.
- [`visual/`](visual/) — Screenshot tests.
- [`design/`](design/) — OpenPencil design library and its checks.
- [`testing/cases/`](testing/cases/README.md) — Product Test Case catalogues and their traceability to tests.

Explore the [engineering knowledge base](docs/index.md) for architecture, implementation guides, troubleshooting, and operational references.
