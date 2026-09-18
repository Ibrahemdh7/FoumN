## Purpose

Give ops full visibility and full override power across every table, with
every manual action carrying a reason and landing in an audit trail, so the
pilot can be run partly by hand without that hand-running being invisible or
unaccountable.

## Requirements

### Requirement: The SLA board surfaces predicted misses before they happen, across all four "not yet safe" states

The system SHALL show ops a board of tasks in states that are not yet
resolved and at risk — no acceptance yet, no "en route" yet, not started
inside its window, or `pending_upload` — ranked so a task predicted to miss
its window surfaces before it actually does, using the same predictive
calculation as the `dispatch` capability.

#### Scenario: A task is unaccepted with the window approaching

- **WHEN** a task has no accepted offer and its window is approaching
- **THEN** it appears on the SLA board with enough lead time for ops to
  intervene before the window starts

#### Scenario: A task is predicted to miss its window

- **WHEN** the predictive calculation (`now + travel + duration >
  window_end`, "en route" not pressed) turns negative for a task
- **THEN** it surfaces on the SLA board, ranked ahead of tasks not yet at
  risk

### Requirement: A task that exhausts primary and backup dispatch lands in an escalation queue that supports one-action re-dispatch

The system SHALL move a task whose primary and backup offers both lapsed or
were declined into an escalation queue, and SHALL let ops re-offer it — to
another partner, or by rebroadcast — in a single action from that queue.

#### Scenario: A task escalates from dispatch

- **WHEN** a task's status becomes `escalated` (per the `dispatch`
  capability)
- **THEN** it appears in the ops escalation queue immediately
- **AND** ops can re-offer it to a specific partner or rebroadcast it in one
  action from the queue, without navigating elsewhere

### Requirement: A dispute is resolved within the stated 24-hour window, with one of three outcomes, and billing resumes automatically

The system SHALL let ops resolve a `disputed` task with one of: approve as
billed, approve a partial deduction (issuing a credit note per
`billing-and-vat`), or order a `reclean` task billed to the at-fault
partner — and SHALL resume normal billing automatically once resolved,
without a separate manual "unblock" step.

#### Scenario: Ops approves the task as billed

- **WHEN** ops reviews a dispute's photos and finds the work acceptable
- **THEN** the task's dispute is resolved as approved, and billing (held
  since the dispute was opened) proceeds normally

#### Scenario: Ops approves a partial deduction

- **WHEN** ops resolves a dispute with a partial deduction
- **THEN** a credit note is issued per `billing-and-vat`, and the task's
  dispute status clears

#### Scenario: Ops orders a re-clean

- **WHEN** ops resolves a dispute by ordering a re-clean
- **THEN** a `reclean` task is created as a child of the disputed task,
  billed to the partner at fault, and the original task's dispute status
  clears

### Requirement: A pending block requiring host confirmation is visible and actionable from the ops console

The system SHALL show ops any calendar block still awaiting host
confirmation (`status = block_pending`) that has been pending an unusual
length of time, so a stuck confirmation does not silently sit unnoticed.

#### Scenario: A block has been pending confirmation for an extended period

- **WHEN** a `block_pending` event has not been confirmed by its host within
  an operationally unusual window
- **THEN** it is visible in the ops console's pending-blocks view for
  follow-up

### Requirement: Every manual override requires a reason and is written to the audit log

The system SHALL require a reason for any manual override ops performs on
any record (task status, price, assignment, inventory, or otherwise), and
SHALL write every such override to `audit_log` with the acting user, the
table and row affected, and the before/after values.

#### Scenario: Ops manually reassigns a stuck task

- **WHEN** ops manually reassigns a task to a different partner outside the
  normal dispatch flow
- **THEN** the action requires a reason before it is accepted
- **AND** an `audit_log` entry is written with the actor, the table/row, and
  the before/after state

#### Scenario: Override attempted without a reason

- **WHEN** ops attempts a manual override without supplying a reason
- **THEN** the action is rejected

### Requirement: The audit log is append-only and queryable by table, row, and actor

The system SHALL keep `audit_log` as an append-only record, never edited or
deleted after the fact, and SHALL support querying it by affected table,
affected row, or acting user, so any manual change can be traced.

#### Scenario: Ops investigates a task's history

- **WHEN** ops looks up the audit log filtered to a specific task's row
- **THEN** every manual change ever made to that row is listed in order,
  each with its actor and reason
