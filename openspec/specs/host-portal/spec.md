## Purpose

Give a host — who may be checking between meetings, or running 25 units from
a desk — reassurance in seconds that today's checkouts are covered, who is
entering their unit, and proof afterward, without forcing a decision unless
something actually needs one.

## Requirements

### Requirement: Onboarding a first unit takes under 3 minutes with no password

The system SHALL let a new host authenticate by phone number and OTP (no
password, no mandatory email), configure a first unit, connect a calendar,
and see it "connected," within 3 minutes of starting.

#### Scenario: Host signs up and connects a unit

- **WHEN** a new host enters their phone number, receives an OTP via the
  local SMS gateway, enters it, sets a unit's name/district/type/times/access
  mode/linen mode, and pastes an iCal link
- **THEN** the unit shows "connected" within 30 seconds of the link being
  pasted
- **AND** the entire flow from phone entry to "connected" is completable in
  under 3 minutes

#### Scenario: Pending blocks surface once for confirmation

- **WHEN** a newly connected calendar contains block events
- **THEN** they are shown to the host once for confirmation as part of
  onboarding, not repeated on every later sync

### Requirement: The "today" view shows coverage at a glance, with the worker's identity before the door

The system SHALL show, for the current day, every departure and arrival for
the host's units and each task's status, and SHALL show the assigned
worker's name, photo, and company ("verified by partner") on any task that
has an assigned worker — before any access code is revealed to anyone.

#### Scenario: All of today's checkouts are covered

- **WHEN** a host opens the today view and every departure for today has an
  accepted or in-progress task
- **THEN** the view reflects that all departures are covered, without
  requiring the host to open each unit individually

#### Scenario: A task is at risk

- **WHEN** a task on today's view is predicted to miss its window (per the
  `dispatch` capability's predictive escalation)
- **THEN** that task is visibly flagged as at risk on the today view, not
  only in the ops console

#### Scenario: Worker card shown before access

- **WHEN** a task has an assigned worker
- **THEN** the host can see that worker's name, photo, and partner company
  from the today view before the worker's access-code reveal happens

### Requirement: The photo report opens on before/after photos first, then checklist, then linen and kit, then notes

The system SHALL present a task's report to the host in this fixed order:
before/after photos side by side, then the checklist results, then linen and
kit usage, then free-text notes — evidence before opinion.

#### Scenario: Host opens a completed task's report

- **WHEN** a host opens the report for a `completed` or later task
- **THEN** the before/after photos are the first thing shown
- **AND** checklist results, then linen/kit, then notes follow in that order

#### Scenario: Report link works without a fresh login

- **WHEN** a host receives a WhatsApp completion message with a report link
- **THEN** opening that link shows the report without requiring an
  additional login step

### Requirement: The dispute window stays open until 24 hours after the next guest's arrival, after which the task auto-verifies

The system SHALL let a host dispute a completed task's report at any time up
until 24 hours after the next guest's arrival for that unit, and SHALL
auto-verify (and thereby make eligible for billing) any task not disputed by
that deadline.

#### Scenario: Host disputes within the window

- **WHEN** a host opens a dispute with a reason (and optional photo) before
  the 24-hours-after-next-arrival deadline
- **THEN** the task's status becomes `disputed`
- **AND** billing for that task is held pending an ops decision

#### Scenario: The window passes with no dispute

- **WHEN** 24 hours have passed since the next guest's arrival with no
  dispute raised
- **THEN** the task auto-verifies and becomes eligible for billing

### Requirement: A rating is requested only on exception, never by default

The system SHALL NOT prompt a host to rate a partner or worker for a normal,
undisputed completion. It SHALL prompt for a rating only when an exception
occurred (e.g. a dispute was raised, a no-show happened).

#### Scenario: A task completes with no issues

- **WHEN** a task completes with no dispute and no reported issue
- **THEN** the host is not prompted to rate anything for it

#### Scenario: A task was disputed

- **WHEN** a dispute on a task is resolved
- **THEN** the host is prompted to rate that specific task's execution

### Requirement: A host can request a manual clean or declare an early departure at any time

The system SHALL let a host request a cleaning task for a checkout not
present in any connected calendar, and SHALL let a host declare that a
guest has already left to bring forward a task's window start (see
`turnover-generation`), both without needing to wait for the next scheduled
calendar sync.

#### Scenario: Host requests a manual clean

- **WHEN** a host submits a manual cleaning request for a unit and time not
  tied to any synced booking
- **THEN** a task of kind `manual` is created and dispatched through the same
  pipeline as a booking-generated task

#### Scenario: A later sync would have produced the same booking

- **WHEN** the calendar later syncs and reveals a booking that overlaps the
  manual task's dates
- **THEN** the system matches them by overlap instead of creating a second
  task for the same checkout
