---
type: Architecture
title: "ACL log"
description: "How access decisions are recorded, explained, masked and deleted."
tags:
  - architecture
  - security
  - authorization
---

# ACL log

Records why access rules allowed or refused each API request ([AUTHORIZATION-FR-0012](../product/access.md#authorization-fr-0012--record-why-a-request-was-allowed-or-not)).

```mermaid
flowchart LR
    browser["Browser"] --> bff["Web host"]
    bff -->|"original address, cookie names"| filter["Request ID and ACL log filters"]
    filter --> request["Request"]
    request -->|"Statements used, object addressed"| filter
    filter -->|"after the response"| queue["Queue in memory"]
    queue --> explain["Explain and mask"]
    explain --> tables["acl_log_* tables"]
    worker["Worker, hourly"] -->|"delete old entries"| tables
```

## Recording

- **A request only adds itself to a queue.** One background thread explains, masks and writes. A full queue drops entries and logs how many; a failed write logs the Request ID. Neither affects the request.
- **The explanation uses the Statements that the request really used**, evaluated by the same code as the Statement playground. The [decision about given access](access-scopes.md#giving-access) is the exception: it depends on the state before the change, so the request itself keeps what each Delegation Statement answered. It also uses the real response: when a request succeeded although its object no longer matches, the entry is marked allowed and names no deciding Object Statement.
- **Values of a changed object are read before the change.** Values of an object that is only read are fetched in the background, so the response time does not reveal whether a hidden object exists.
- **Resource owners provide values** through [`ObjectAttributeSource`](../../server/modules/authorization/src/main/java/io/taskmigo/authorization/object/ObjectAttributeSource.java). An operation with its own Query Schema and an identifier in its path needs one.
- **The web host describes the browser request** in `X-Taskmigo-Original-Url` and `X-Taskmigo-Cookies`, because the API does not see the browser's address or cookies. Cookie values never leave the web host. Another API client can send any value, so treat both as a hint; method and path always come from the real request. A HEAD request is decided and recorded as the GET request it stands for.

## Storage

`acl_log_entries` has one row per request. What many requests share is stored once under the hash of its content: a set of grants in `acl_log_access`, a version of a Statement in `acl_log_statements`. An entry therefore still shows a Statement that was changed or deleted later.

## Reading

- **The lists use the shared query language**, so filters, sorts and pages run in the database and a Statement can limit which entries a User reads.
- **An entry names the access scope in which the request was decided**, and a stored Statement the one that owns it, because two Statements can have the same code. A refused selection is not recorded: no Statement decided it.
- **Whether a Statement took part is computed when it is read.** An entry stores the grants and the evaluated Statements; the others follow from the difference, and their reason from the recorded action.
- **The Statements of an entry are authorized as reading that entry.** They have no Statement scope of their own.

## Limits

- Permission probes of the navigation and reads of the log are recorded like any other request.
- An invitation to a Project adds the invited Organization at once when the User may also answer for it. That second decision, made in the invited Organization, is not recorded; the entry of the request names the Organization that invites. The history of the Project says who added it.

- Roles and Groups are read right after the request, normally within a second. A grant that is removed in that moment appears without its source.
- Entries that wait in memory are lost when the process is killed. A normal shutdown writes them first.
- A User who is erased within that same moment can keep their username in the entries of their last requests until those are deleted.

## Settings

| Variable                     | Process | Default | Meaning                             |
| ---------------------------- | ------- | ------- | ----------------------------------- |
| `TASKMIGO_ACL_LOG_RECORDING` | Web     | `true`  | Whether requests are recorded       |
| `TASKMIGO_ACL_LOG_RETENTION` | Worker  | `30d`   | How long entries are kept; positive |
