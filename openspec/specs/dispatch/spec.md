## Purpose

Get every turnover task in front of the right partner fast enough to make
its window, favouring the unit's fixed primary partner (so the same cleaner
who knows the unit keeps it) while never letting a tight-slack task sit
unoffered, and catching a task that is about to miss its window before it
actually does.

## Requirements

### Requirement: A task is offered to the unit's fixed primary partner first, then its backup

The system SHALL offer a new task to the unit's configured
`primary_partner_id` first. If that offer is not accepted within its
deadline or is declined, the system SHALL offer it to the unit's
`backup_partner_id` next.

#### Scenario: Primary partner accepts within the deadline

- **WHEN** a task is offered to the primary partner and they accept before
  the offer's deadline
- **THEN** the task is assigned to the primary partner
- **AND** no offer is sent to the backup partner

#### Scenario: Primary partner declines or times out

- **WHEN** the primary partner explicitly declines, or the offer's deadline
  passes with no response
- **THEN** the task is offered to the backup partner next

### Requirement: The offer deadline is the lesser of 30 minutes or a third of the task's slack

The system SHALL set each sequential offer's deadline to `min(30 minutes,
slack_minutes / 3)`, so that tasks with ample slack get a full 30 minutes to
respond and tasks with tight slack get a proportionally shorter deadline.

#### Scenario: Ample slack

- **WHEN** a task has 300 minutes of slack
- **THEN** its offer deadline is 30 minutes (the 30-minute cap applies)

#### Scenario: Tight slack

- **WHEN** a task has 60 minutes of slack
- **THEN** its offer deadline is 20 minutes (a third of slack, below the
  30-minute cap)

### Requirement: A task with less than 24 hours of slack is broadcast to both partners at once

The system SHALL broadcast a task to the primary and backup partner
simultaneously — instead of offering sequentially — whenever its slack is
under 24 hours, and SHALL assign it to whichever partner accepts first.

#### Scenario: A task is created with under 24 hours of slack

- **WHEN** a new task's slack is 90 minutes
- **THEN** the system sends the offer to both the primary and backup partner
  at the same time
- **AND** whichever one accepts first is assigned the task, and the other's
  offer is closed immediately

#### Scenario: A sequential offer's remaining slack drops below 24 hours while still with the primary

- **WHEN** a task that started as a sequential (ample-slack) offer to the
  primary partner has its slack recomputed downward below 24 hours (e.g. the
  next booking moved earlier) before the primary has responded
- **THEN** the system broadcasts the still-open offer to the backup partner
  as well, rather than waiting for the primary's deadline to lapse first

### Requirement: A task neither partner accepts is escalated to ops

The system SHALL mark a task `escalated` and notify ops immediately once
both the primary and backup partner have declined or timed out (sequential
mode) or the broadcast window has closed with no acceptance (broadcast
mode).

#### Scenario: Both partners decline

- **WHEN** the primary partner declines and the backup partner subsequently
  also declines or times out
- **THEN** the task's status becomes `escalated`
- **AND** ops is notified immediately, with the task available for manual
  re-offer from the ops console

### Requirement: Partner capacity is checked per time slice, not per day

The system SHALL evaluate a partner's capacity to accept a task against
their configured capacity for the task's specific time slice (e.g.
12:00–16:00), SHALL NOT reject an offer solely because the partner already
has tasks earlier or later the same day outside that slice.

#### Scenario: Partner is full for one slice but free for another

- **WHEN** a partner's 12:00–16:00 slot on a given date is at capacity, and a
  new task's window falls entirely within 16:00–20:00 the same date
- **THEN** the new task's offer is not blocked by the 12:00–16:00 capacity

#### Scenario: Partner is full for the task's own slice

- **WHEN** a partner's slot for the task's time slice is at capacity
- **THEN** the offer is not sent to that partner for that slot, and dispatch
  proceeds to the next eligible partner (backup, or broadcast) as if the
  primary had declined

### Requirement: A task predicted to miss its window is escalated before it actually does

The system SHALL predict whether an accepted task will miss its window —
using current time, estimated travel time, and expected execution duration
against the window end — and SHALL escalate proactively rather than waiting
for the window to actually pass.

#### Scenario: The worker has not marked "en route" and the prediction turns negative

- **WHEN** an accepted task's assigned worker has not pressed "en route," and
  `now + estimated_travel_time + expected_duration > window_end` becomes
  true
- **THEN** the partner is alerted first
- **AND** if the partner does not resolve it, ops is alerted next
- **AND** the task is marked at risk (surfaced on the predictive SLA board)
  before its window actually closes

#### Scenario: "En route" is pressed with time to spare

- **WHEN** a worker presses "en route" 30 minutes before the window starts
  and the prediction remains positive
- **THEN** no escalation occurs

### Requirement: Changing a unit's primary partner applies to future offers only

The system SHALL apply a change to a unit's `primary_partner_id` only to
offers created after the change, SHALL NOT retroactively reassign a task
already offered or accepted under the previous primary partner.

#### Scenario: Host changes primary partner mid-task

- **WHEN** a host changes a unit's primary partner while an existing task is
  already `accepted` by the old primary partner
- **THEN** that in-flight task remains with the old primary partner
- **AND** the next task created for that unit is offered to the new primary
  partner first
