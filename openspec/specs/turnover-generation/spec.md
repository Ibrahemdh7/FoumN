## Purpose

Turn a confirmed booking's checkout into a turnover task with a correctly
computed time window, a slack budget that drives how urgently it gets
dispatched, and the right kind of task (routine turnover, deep clean,
re-clean, or manual) — and keep that computation correct as bookings around
it change.

## Requirements

### Requirement: A confirmed booking's checkout generates exactly one turnover task

The system SHALL create a `turnover_task` for every confirmed booking's
checkout, triggered by the booking's insert or update, and SHALL NOT create
more than one active task per checkout regardless of how many times the
underlying booking is re-synced.

#### Scenario: A new confirmed booking is inserted

- **WHEN** a booking is inserted with `status = confirmed`
- **THEN** a `turnover_task` of kind `turnover` is created for its checkout
- **AND** the task is priced at that moment (price is locked, not
  recalculated later if the price book changes)

#### Scenario: The same booking is re-synced without change

- **WHEN** a sync run re-confirms a booking whose dates are unchanged
- **THEN** no additional task is created for the same checkout

### Requirement: The task window runs from unit checkout to the next arrival

The system SHALL compute a task's window start as the unit's configured
checkout time on the booking's checkout date, and its window end as the
configured check-in time of the next confirmed booking for that unit, or 24
hours after window start if there is no next booking.

#### Scenario: A next booking exists the same day

- **WHEN** a unit's checkout is 12:00 and the next confirmed booking for that
  unit checks in at 16:00 the same day
- **THEN** the task window is 12:00–16:00

#### Scenario: No next booking is known yet

- **WHEN** a unit's checkout is 12:00 and there is no confirmed booking after
  it
- **THEN** the task window is 12:00 to 12:00 the next day (24 hours)

### Requirement: Slack is the window minus expected execution time, and drives urgency

The system SHALL compute `slack_minutes` as the task window's duration minus
the expected execution duration for the unit's type, and SHALL treat smaller
slack as requiring shorter dispatch deadlines and earlier broadcast (see the
`dispatch` capability), through the same computation used everywhere windows
are calculated (Asia/Riyadh, Friday prayer exclusion, Ramadan hours).

#### Scenario: Ample slack

- **WHEN** a task's window is 6 hours and expected execution is 2 hours
- **THEN** `slack_minutes` is 240

#### Scenario: Tight slack

- **WHEN** a task's window is 2 hours and expected execution is 2 hours
- **THEN** `slack_minutes` is 0 or negative, and the task is treated as
  urgent by the dispatch capability

### Requirement: Task kind is turnover by default, deep for long stays, and re-clean or manual on explicit request

The system SHALL default a booking-generated task to kind `turnover`, SHALL
automatically generate kind `deep` for a stay of 7 nights or more, and SHALL
support kind `reclean` (host- or ops-initiated, billed to the partner at
fault) and kind `manual` (host-initiated, not tied to any booking) as
explicit creations rather than automatic ones.

#### Scenario: A short stay checks out

- **WHEN** a booking's stay length is fewer than 7 nights
- **THEN** its generated task has kind `turnover`

#### Scenario: A long stay checks out

- **WHEN** a booking's stay length is 7 nights or more
- **THEN** its generated task has kind `deep` automatically, without the host
  having to request it
- **AND** the deep-clean price multiplier applies

#### Scenario: Ops orders a re-clean after a dispute

- **WHEN** ops resolves a dispute by ordering a re-clean
- **THEN** a task of kind `reclean` is created as a child of the disputed
  task (`parent_task_id` set)
- **AND** it is billed to the at-fault partner, not the host

### Requirement: Changing a unit's checkout/checkin time recomputes only tasks that have not started

The system SHALL recompute the window of any task that has not yet started
when its unit's checkout or checkin time setting changes, and SHALL leave
tasks already in progress or completed untouched.

#### Scenario: Host changes checkout time before any task for it has started

- **WHEN** a host changes a unit's default checkout time
- **THEN** every `scheduled` or `offered` task for that unit recomputes its
  window using the new time
- **AND** any task already `en_route`, `in_progress`, `completed`, or later
  keeps its original window

### Requirement: Inserting, cancelling, or shifting the next booking recomputes the preceding task's window

The system SHALL recompute the window of a task whose window end depends on
the *next* booking (checkin) whenever that next booking is inserted,
cancelled, or its dates shift.

#### Scenario: A new next-booking is inserted after a task already exists

- **WHEN** a task's window end was set to "+24 hours" (no next booking known)
  and a new booking is then confirmed for that unit with an earlier check-in
- **THEN** the task's window end recomputes to that check-in time
- **AND** its slack is recalculated accordingly

#### Scenario: The next booking is cancelled

- **WHEN** the booking immediately following a task's checkout is cancelled
- **THEN** the task's window end recomputes to the *new* next booking's
  check-in, or to +24 hours if none remains

### Requirement: A host declaring the guest has left moves the window start earlier

The system SHALL let a task's window start move earlier than the unit's
default checkout time when the host declares the guest has already left,
and SHALL recompute slack and notify the assigned or offered partner of the
earlier start.

#### Scenario: Guest leaves before the default checkout time

- **WHEN** a host presses "guest has left" for a unit whose default checkout
  is 12:00, at 10:30
- **THEN** the tied task's window start moves to 10:30
- **AND** slack increases accordingly, and the currently offered or accepted
  partner is notified of the earlier start
