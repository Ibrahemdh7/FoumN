## Purpose

Let a cleaning company's manager — often dispatching from a car between jobs
— accept offers and assign workers in one tap or one WhatsApp reply, see a
board of today's tasks with early warning of what will not make it, and
track kit inventory and weekly payouts without a spreadsheet.

## Requirements

### Requirement: New offers show a visible countdown and can be accepted from the board or by WhatsApp reply

The system SHALL show each open offer's remaining time on the partner board,
and SHALL accept an offer either through the board's accept action or
through an inbound WhatsApp reply of "قبول" ("accept") to the offer's
message, treating both as equivalent.

#### Scenario: Manager accepts from the board

- **WHEN** a partner manager taps "accept" on an open offer from the board
  before its deadline
- **THEN** the task is assigned to that partner
- **AND** if the task had been broadcast to a backup partner too, that
  backup's offer closes immediately

#### Scenario: Manager accepts by WhatsApp

- **WHEN** a partner manager replies "قبول" to the offer's WhatsApp message
  before its deadline
- **THEN** the acceptance is processed identically to a board tap — the task
  is assigned, and any parallel offer closes

#### Scenario: Countdown reaches zero unanswered

- **WHEN** an offer's deadline passes with no accept or decline
- **THEN** the offer is treated as declined and dispatch proceeds per the
  `dispatch` capability (offer to backup, or escalate)

### Requirement: A manager assigns a worker to an accepted task from a short list

The system SHALL let a partner manager assign one of their own workers to
an accepted task, and SHALL notify the assigned worker in their configured
language as soon as the assignment is made.

#### Scenario: Manager assigns a worker

- **WHEN** a partner manager selects a worker for an accepted task
- **THEN** the task's `assigned_worker_id` is set
- **AND** the worker is notified of the assignment in their own language
  (Arabic, English, or Urdu)

### Requirement: The board reflects the task state machine and flags tasks that will not make it before ops sees them

The system SHALL show tasks on the partner board grouped by the same status
values used everywhere else in the system, and SHALL visually flag a task
predicted to miss its window (per the `dispatch` capability's predictive
escalation) directly on the board, with a one-tap action to broadcast it to
the backup partner from that flagged position.

#### Scenario: A task is predicted to miss its window

- **WHEN** a task assigned to this partner is predicted to miss its window
  and "en route" has not been pressed
- **THEN** the board visually flags that task as at risk before it reaches
  the ops escalation queue
- **AND** a "broadcast to backup" action is available directly from the
  flagged task

### Requirement: A private partner sees only their inviting host's units

The system SHALL restrict a private partner's (a host's own worker or
company, invited directly) board and inventory view to only the units of the
host who invited them, never units belonging to other hosts.

#### Scenario: Private partner opens their board

- **WHEN** a private partner (invited by one specific host) opens their
  partner board
- **THEN** only tasks for that inviting host's units appear
- **AND** no task belonging to another host's units is visible

### Requirement: Kit inventory is tracked as a ledger that matches deliveries against consumption

The system SHALL maintain a per-partner kit inventory ledger recording
deliveries in and task consumption out, SHALL alert when a partner's
remaining stock falls under one week of typical consumption, and SHALL let a
partner manager see their current balance reconciled against that ledger.

#### Scenario: Kit is consumed on a completed task

- **WHEN** a worker confirms kit usage by photo on a task (per
  `task-execution`)
- **THEN** the partner's inventory ledger records a deduction referencing
  that task

#### Scenario: Stock drops below a week's consumption

- **WHEN** a partner's remaining kit stock falls under their typical weekly
  consumption rate
- **THEN** the partner manager and ops are both alerted

#### Scenario: Balance always matches the ledger

- **WHEN** a partner manager views their current kit balance
- **THEN** it equals the sum of all ledger entries (deliveries in, task
  consumption out, manual adjustments) for that partner — never a number
  that requires reconciliation

### Requirement: The weekly statement matches verified tasks exactly

The system SHALL produce a weekly payout statement for each partner that
lists exactly the tasks verified (billable) in that period, with an amount
that reconciles to those tasks and nothing else.

#### Scenario: Partner reviews their weekly statement

- **WHEN** a partner manager opens the current weekly statement
- **THEN** every line corresponds to a task that reached `verified` status
  within that period
- **AND** the total matches the sum of those tasks' partner-share amounts,
  with no task counted that was still `disputed` or not yet `verified`
