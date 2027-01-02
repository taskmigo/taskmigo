---
type: Product Specification
title: "Email"
description: "The Instance mail server, test email and how Taskmigo delivers mail."
tags:
  - email
  - instance
  - security
---

# Email

## Overview

A System Operator configures one mail server for the Instance and sends a test email to check it. Taskmigo records every message that it is asked to send, sends it in the background and reports what happened. Features that need to send mail later use the same delivery without knowing anything about the mail server. Organizations and Projects have no mail settings of their own.

The mail server itself and RabbitMQ are services that the installation's operator provides and runs. RabbitMQ is required: Taskmigo does not run without it. The mail server is optional.

## Actors and Permissions

Only a System Operator can see or change the mail server, send a test email or see the last test ([EMAIL-BR-0001](#email-br-0001--only-system-operators-manage-email)).

## Business Model

- The **mail server** configuration is one per Instance: host, port, transport, sender name and address, an optional reply-to address and, optionally, a user name together with a password. Every save gives it a new version. A version is never used twice, also after removal.
- A **delivery** is one message to one recipient. It has a category (security, ordinary or operational), a language, the time after which it must no longer be sent, and one current state.
- The **last test** is the newest test email of the Instance.
- Each stored secret records which deployment key encrypted it. The deployment supplies one active key and any number of previous keys; all of them can decrypt.

## Lifecycle

### EMAIL-BR-0002 — Keep one state for every message

- **EMAIL-BR-0002:** A delivery is Queued, Sending or Retrying while it is unfinished, and ends as exactly one of Sent, Failed, Unknown, Cancelled or Expired. A final state is never left. At most one send of a delivery is under way at any time, also when the same work is handed out twice or several copies of the application run. **Sent** means that the mail server accepted the message, not that it arrived. **Unknown** means that the server may or may not have accepted it. A change of state and what the feature that asked for the message does with it succeed or fail together.

## Business Rules

### EMAIL-BR-0001 — Only System Operators manage email

- **EMAIL-BR-0001:** Reading, saving and removing the mail server, sending a test and reading the last test are allowed to System Operators only. Every direct request is checked, and the Administrator Role, custom Roles that allow those requests, and Organization or Project administrators are refused. Save and remove check the account and the access rules again at the moment the change is stored, so a permission that was lost meanwhile cannot be used. There is no way to do any of this for an Organization or a Project.

### EMAIL-BR-0003 — Retry only when nothing was accepted

- **EMAIL-BR-0003:** A message is sent again automatically only when it is certain that the mail server did not accept it and the cause can pass by itself. Retries wait 1, 5 and 30 minutes and then 2 hours, so there are at most 5 attempts; after the last one the message is Failed with the last reason. Nothing changes these times in a deployment. Once the content was being handed over and no definite answer came back, the message is Unknown and is never sent again by itself; a person decides. Each attempt is one message to one recipient, and every attempt of a delivery carries the same message identifier.

| What happens                                                                                    | Result and reason                     |
| ----------------------------------------------------------------------------------------------- | ------------------------------------- |
| The server cannot be reached, or the connection is lost or times out before the content is sent | Retry, `connection_failed`            |
| The server answers with a temporary error at any step                                           | Retry, `temporary_server_error`       |
| The server offers no STARTTLS                                                                   | Failed, `tls_unavailable`             |
| The certificate is not trusted, expired or for another host                                     | Failed, `certificate_invalid`         |
| Sign-in is refused, or a user name is set and the server offers no usable sign-in               | Failed, `authentication_failed`       |
| The sender is refused                                                                           | Failed, `sender_refused`              |
| The recipient is refused                                                                        | Failed, `recipient_refused`           |
| The server refuses the conversation before that                                                 | Failed, `server_refused`              |
| The server refuses the content                                                                  | Failed, `message_rejected`            |
| The stored password cannot be decrypted although its key is present                             | Failed, `secret_unreadable`           |
| The recipient address cannot be used                                                            | Failed, `invalid_recipient`           |
| No mail server is configured                                                                    | Failed, `not_configured`              |
| The key of the stored password is missing                                                       | Retry, then Failed, `key_unavailable` |
| Any other error before the content is sent                                                      | Failed, `processing_error`            |
| The outcome after the content was being sent is not known                                       | Unknown, `send_interrupted`           |

### EMAIL-BR-0004 — Send in time or not at all

- **EMAIL-BR-0004:** No attempt starts after the time by which the message must be sent, and none starts before its retry time. A message that was never attempted in time is Expired. A message whose next retry would fall after that time is Failed at once with the last reason.

### EMAIL-BR-0005 — Protect the mail server password

- **EMAIL-BR-0005:** The password can be set and replaced but never read back. It is stored only encrypted, and saving the same password twice stores different values. Changing the host, port, user name or transport requires the password again, so a stored password never goes to another destination. Mail is never sent without encryption.

### EMAIL-BR-0006 — Keep addresses and content out of records

- **EMAIL-BR-0006:** Passwords, email addresses, subjects, message content and the server's reply texts do not appear in logs, measurements, traces, the queue between the application's parts, the ACL log or audit history.

## Functional Requirements

### EMAIL-FR-0001 — Configure the mail server

- **EMAIL-FR-0001:** A System Operator saves a host name or IP address (at most 253 characters), a port from 1 to 65535, the transport (STARTTLS required, or TLS), a sender name (at most 100 characters, any language) and sender address, an optional reply-to address, and optionally a user name (at most 255 characters) together with a password (at most 1024 characters): both or neither. Addresses are at most 254 characters, have an ASCII local part, and may have an internationalized domain, which is used in its ASCII form. Line breaks are refused. An unusable value is refused and changes nothing. A change applies to the next message without a restart. Saving needs the version that was read, so of two concurrent changes only the first succeeds.

### EMAIL-FR-0002 — Remove the mail server

- **EMAIL-FR-0002:** A System Operator removes the configuration, or turns authentication off, which removes the user name and password together. Removal needs the version that was read. A pending test is cancelled; a message already being sent finishes.

### EMAIL-FR-0003 — Send a test email

- **EMAIL-FR-0003:** A System Operator sends a test email with the saved configuration to one address that they enter. It is delivered the same way as all other mail. The request is refused, creates nothing and does not count when email is not set up, the address is unusable, the page's version is not the saved one, the previous test is being sent, or the same person already had 5 accepted tests within 10 minutes. A test must be sent within 24 hours. Its subject is "Taskmigo test email" and its text "This is a test message from Taskmigo, requested at {time} (UTC+00:00). No action is needed.", in the language of the requester (English, Vietnamese or Japanese). It contains no link, person or Organization name.

### EMAIL-FR-0004 — Keep one last test

- **EMAIL-FR-0004:** The newest test and its state stay visible to System Operators. A new test cancels a previous one that is still waiting, as `superseded`. Saving or removing the configuration cancels a waiting test as `configuration_changed`; a test already being sent finishes and is marked as belonging to an earlier configuration. At the moment of sending, a test is also cancelled when the configuration changed, or when its requester is no longer active or may no longer send a test, as `requester_not_allowed`.

### EMAIL-FR-0005 — Connect securely

- **EMAIL-FR-0005:** Taskmigo connects with TLS or upgrades with STARTTLS, and checks the certificate and host name. It trusts the usual public authorities and, in addition, the certificate authorities that the deployment supplies. There is no option to trust everything, and the authorities cannot be changed in the application.

### EMAIL-FR-0006 — Survive interruptions

- **EMAIL-FR-0006:** A request for a message is stored together with the change that caused it. While RabbitMQ is down, requests are accepted and sent after it returns. A database outage fails no message. Stopping the application waits for messages being sent. When a process is lost before sending, the message is sent by another one; when it is lost while sending, the message is Unknown. Lost or undeliverable queue messages are found again or ended with a reason, and one message that cannot be processed does not block the others. While RabbitMQ is unavailable, the Web and Worker applications stay alive but are not ready, and they are ready again without a restart once it returns. Work that is stored by then is kept. Waiting, failed, unknown and undeliverable messages are measured and logged.

### EMAIL-FR-0007 — Remove finished messages after 90 days

- **EMAIL-FR-0007:** 90 days after a delivery reaches a final state, its record is removed and, if it was the last test, the last test is cleared. Audit history stays.

### EMAIL-FR-0008 — Erase a deleted person's mail data

- **EMAIL-FR-0008:** When a User is tombstoned, unfinished messages where that User is the recipient or the requester are cancelled as `account_erased`, the addresses of all such messages are erased, and the last test is cleared if that User requested it. A message already being sent cannot be recalled, and its later outcome restores no address.

### EMAIL-FR-0009 — Require the broker, work without a mail server

- **EMAIL-FR-0009:** The Web and Worker applications require a RabbitMQ 4.3 or newer. Without its address, a user name and a password, or while that broker cannot be reached or refuses the application, they do not start, and they say why without showing a configured value. They never connect to a default server. No mail server is needed: without one the applications run and report that email is not set up. The migration needs no RabbitMQ. Without an active key, a configuration without authentication can still be saved and removed, and a password cannot be saved. Without a public address, mail that would contain links is not available.

## User Experience

### EMAIL-UI-0001 — Email page

- **EMAIL-UI-0001:** **System settings** offers **Email** in the System group, at `/instance/settings/email`, with the description "Configure the mail server and send a test". The page has one form with **Server**, **Authentication** and **Sender**, followed by **Test**.
  - A new configuration starts with STARTTLS and port 587. Changing the transport changes 587 and 465 into each other unless the port was edited. Host, port, transport, sender name and address are required.
  - A saved password shows as **Password set** with **Replace**. A blank field never clears it. Changing the host, port, user name or transport asks for the password again and says why, until the change is undone. The entered password is cleared after a failed save.
  - A successful save is announced. When somebody else saved meanwhile, the entered values stay, the page explains it and offers to load the saved ones.
  - Removing the configuration and turning authentication off ask for confirmation, which says that waiting messages will fail and that email will not be set up after removal.
  - When no mail server is saved, the page says that email is not set up. It also names a missing deployment value and what cannot be done without it. A missing public address only warns that mail with links is unavailable. A stored password whose key is missing asks to enter the password again.
  - Actions that the User may not take are not shown; a User who may only view sees a read-only page.
  - Leaving with unsaved changes warns as described in [WORKSPACE-UI-0007](workspace.md#workspace-ui-0007--warn-before-losing-unsaved-changes).

### EMAIL-UI-0002 — Send a test from the page

- **EMAIL-UI-0002:** The test address is not part of the form: editing it does not disable **Send test email** and does not warn on leaving. It starts as the requester's first email address in alphabetical order, or empty. **Send test email** is disabled, with the reason, when nothing is saved, there are unsaved changes, the key of the password is unavailable, or the last test is being sent. The page shows the last test's address, state and time in the User's time zone with its offset, refreshes it while it can still change (every 2 seconds while waiting or being sent, every 30 seconds while retrying), announces only changes of state and says when a refresh failed, with a way to try again.

| State     | Shown                                                                                     |
| --------- | ----------------------------------------------------------------------------------------- |
| Queued    | Waiting. After 30 seconds also that the background worker or RabbitMQ may be unavailable  |
| Sending   | Being sent                                                                                |
| Retrying  | The reason and the time of the next attempt, with the same hint once that time has passed |
| Sent      | The server accepted the message; check the inbox. Arrival is not guaranteed               |
| Failed    | The reason and what to check                                                              |
| Unknown   | The server may or may not have accepted it; check the inbox before trying again           |
| Cancelled | Why                                                                                       |
| Expired   | Not sent within 24 hours; check the background worker and RabbitMQ                        |

| Reason                                                         | What to check                                                   |
| -------------------------------------------------------------- | --------------------------------------------------------------- |
| `connection_failed`                                            | Host, port, transport, firewall                                 |
| `tls_unavailable`                                              | Transport and port                                              |
| `certificate_invalid`                                          | Host name, certificate validity, internal certificate authority |
| `authentication_failed`                                        | User name, password, whether the server offers sign-in          |
| `sender_refused`, `recipient_refused`                          | The sender or recipient address and the server's rules          |
| `server_refused`, `message_rejected`, `temporary_server_error` | The mail server's own log                                       |
| `key_unavailable`, `secret_unreadable`                         | Deployment keys; enter the password again                       |
| `invalid_recipient`                                            | The recipient address                                           |
| `not_configured`                                               | Save a configuration                                            |
| `send_interrupted`                                             | The inbox                                                       |
| `processing_error`                                             | Worker logs                                                     |

## Acceptance Criteria

The requirements above are accepted when it is verified that only System Operators can read, save, remove and test the mail server; that a stored password is never answered and is encrypted; that one delivery is sent at most once and ends in exactly one final state; that a temporary failure is retried and a permanent one is not; that an outage of the database or of RabbitMQ loses no message; that mail leaves only over a trusted encrypted connection; that an erased User's addresses do not return; and that the page never overwrites settings that its User has not seen.
