Feature: Installation
  Requirements: docs/product/workspace.md.

  Rule: Installation

    @feature/installation @feature/tickets @INSTALLATION-FR-0001 @integration @high @automated
    Scenario: WORKSPACE-TC-0022: The first installation creates one example Ticket, also when two run at once.

    @feature/installation @feature/ticket-types @feature/ticket-fields @feature/tickets @INSTALLATION-AC-0001 @integration @medium @automated
    Scenario: WORKSPACE-TC-0023: Without the example, Field and Type exist and no Ticket is added later.

    @feature/installation @INSTALLATION-AC-0002 @integration @high @automated
    Scenario: WORKSPACE-TC-0024: Running again restores managed data and leaves the rest.

    @feature/installation @INSTALLATION-FR-0001 @integration @high @automated
    Scenario: WORKSPACE-TC-0025: A failed installation or upgrade leaves nothing behind.

    @feature/installation @INSTALLATION-FR-0001 @integration @high @automated
    Scenario: WORKSPACE-TC-0026: An older version refuses to run on newer data.

    @feature/installation @feature/organizations @INSTALLATION-FR-0007 @INSTALLATION-AC-0003 @integration @high @automated
    Scenario: WORKSPACE-TC-0027: A fresh or supported existing installation has one deterministic default Organization and no Project, and repeat or concurrent migration does not duplicate it or change existing work.

    @feature/installation @feature/access @feature/organizations @INSTALLATION-FR-0007 @AUTHORIZATION-AC-0024 @AUTHORIZATION-FR-0019 @integration @high @automated
    Scenario: WORKSPACE-TC-0098: After a new installation the default Organization has the managed Role Organization Administrator, and only the admin account has it, also after two more migrations at once.

    @feature/installation @feature/access @feature/organizations @AUTHORIZATION-AC-0024 @AUTHORIZATION-FR-0019 @integration @high @automated
    Scenario: WORKSPACE-TC-0099: When a manager added a Role to the default Organization and removed the grant of the admin account, another migration leaves both as they are.

    @feature/installation @feature/people @INSTALLATION-AC-0002 @integration @high
    Scenario: WORKSPACE-TC-0103: Every installed User belongs to Global, also one whose declaration does not name it, and a repeated migration keeps the membership and records no change.
