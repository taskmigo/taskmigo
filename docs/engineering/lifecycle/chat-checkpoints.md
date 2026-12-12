---
type: Engineering Standard
title: "Chat communication and checkpoints"
description: "Chat-mode lifecycle checkpoints and communication."
tags:
  - delivery
  - ai-dlc
---

# Chat communication and checkpoints

## Skill transparency

Chat agents announce repository skills after reading them and before applying their guidance to task work.
The same rule applies when resuming a task; previously read, still-applicable guidance may be reused in the same
conversation. Announce a newly selected skill before applying it, but do not repeat unchanged skill lists in routine
progress updates. At handoff, summarize the skills actually applied, or state that none were applied.

Example user-visible updates (illustrative, not execution evidence):

- Start or resume: `Skills: aidlc-chat, taskmigo-delivery`.
- Stage transition with unchanged skills: `Stage: verification. Checking current-head CI.`
- Handoff: `Skills used: aidlc-chat, taskmigo-delivery. Native hooks and gates not executed.`

A profile, stage, engineering standard or runbook is not a skill. List those separately when useful. Do not report
unread or unused skills as active. If required guidance cannot be read, report the blocker. This disclosure is an
agent communication obligation, not ChatGPT host-level tracing or proof of compliance; no new native hooks,
checkpoint fields or workflow engine are introduced.

For manual verification in Chat, start a non-trivial task, resume it in a fresh conversation, and observe the
initial skill announcement in both cases. In a task that needs another repository skill, observe its announcement
before use. If no additional skill is available, record that scenario as untested rather than inventing one.
Observe a stage transition with unchanged skills and confirm no repeated list, then check the handoff summary
against the actual skills applied. CI checks repository integration but cannot certify these conversational behaviors.

## Checkpoint contract

Use the marker `<!-- taskmigo-ai-dlc:v1 -->` on its own line, followed by a fenced JSON block. The complete example
is in the chat skill. The checkpoint has these fields:

- `issue`: positive GitHub issue number matching the comment's issue.
- `profile`: non-empty upstream profile name.
- `stage`: `inception`, `approval`, `construction`, `verification`, or `ready`.
- `proposal`: null or an object with positive `comment_id` and ISO UTC `updated_at` for the proposal comment.
- `approval`: `pending`, `session`, `external`, or `not-required`. This is descriptive metadata, not proof.
- `pr` and `head`: null or the linked PR number and its full 40-character Git commit SHA, respectively.
- `next`: concise next action or blocker.

A checkpoint must reference a proposal if approval is pending, session-based, or external. An approval-stage
checkpoint requires pending approval. PR and head must be present together; verification requires both. Ready
without a PR is allowed for research-only work. Read the actual proposal revision, PR head, and required checks
before acting. Append checkpoints rather than editing old comments. A malformed or conflicting checkpoint is not
permission to advance. The CI validator checks checkpoint shape, not approval provenance or CI success.

Switching between Chat and native harnesses is an explicit handoff via the linked GitHub issue and intent references.
The receiving agent validates evidence and runs its own required gates. There is no automatic synchronization of
native workflow internals, and no fake native audit records.
