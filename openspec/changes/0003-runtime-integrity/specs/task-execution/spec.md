## Purpose

Task execution is where the only durable record of a turnover is made: the moments a
worker reports as they progress, and the photos they take before and after. Once a task
closes, that record is what every later claim is settled against — a damage charge, a
re-clean, a dispute, an invoice. So this capability has to guarantee not only that a
worker can do the job from a phone, but that the record of the job cannot be quietly
altered, duplicated, or hidden from the worker who has to do it.

## ADDED Requirements

### Requirement: Task photos cannot be altered or deleted after the task is completed

The system SHALL reject any attempt by a worker to replace or delete a photo attached to
a task once that task has reached `completed`, and SHALL keep rejecting it for every
status the task reaches afterwards, including `verified`, `billed`, `disputed`,
`escalated` and `cancelled`.

#### Scenario: Worker tries to delete an "after" photo of a completed task

- **WHEN** a worker attempts to delete an "after" photo of a task that reached
  `completed` 3 hours earlier
- **THEN** the attempt is rejected and the photo is still retrievable, unchanged
- **AND** the rejected attempt is visible to ops

#### Scenario: Worker tries to swap evidence while the task is disputed

- **WHEN** a worker attempts to replace a "before" photo of a task whose status is
  `disputed`
- **THEN** the attempt is rejected
- **AND** the dispute is settled against the photo as it was originally captured

#### Scenario: Damage claim is raised after the task is billed

- **WHEN** a host opens a damage claim on a task that is already `billed` and asks for
  its "before" and "issue" photos
- **THEN** every photo captured for that task is still present and identical to what was
  captured at the time

### Requirement: A worker may correct their own photos while the task is in progress, and every correction is logged

The system SHALL accept a worker's replacement or deletion of a photo that worker
captured themselves while the task is still `in_progress`, and SHALL record every such
replacement or deletion in the task's history with who did it and when.

#### Scenario: Worker retakes a blurry "before" photo mid-task

- **WHEN** a worker who has captured 6 "before" photos on a task that is `in_progress`
  deletes one blurry photo and captures a replacement
- **THEN** the replacement is accepted and the "before" set still counts 6 photos
- **AND** both the deletion and the replacement appear in the task's history against that
  worker

### Requirement: Evidence outlives the worker's access to it

The system SHALL end a worker's read access to a task's photos once that task reaches
`billed` or `cancelled`, and SHALL keep serving the same photos to the host who owns the
unit, to the partner that held the assignment, and to ops.

#### Scenario: Worker opens an old task after it is billed

- **WHEN** a worker asks for the photos of a task assigned to them that reached `billed`
  2 days earlier
- **THEN** no photo is returned to that worker
- **AND** the same photos are still returned to the host who owns the unit and to ops

#### Scenario: A departed worker's evidence stays available

- **WHEN** a worker's account is deactivated after they leave the partner company
- **THEN** every photo they captured remains available to the host, the partner and ops

### Requirement: A worker records only their own progress, and only in the order the work allows

The system SHALL accept from a worker only the events that mark that worker's own
progress on a task assigned to them, SHALL reject any event whose predecessor along
`accepted → en_route → in_progress → completed` has not been recorded for that task by
that worker, and SHALL reject any event of a kind that belongs to the host, the partner,
ops or the system. The time on record for an event SHALL be the time the system received
it, never a time supplied by the client.

#### Scenario: Worker forges "arrived" to unlock the access code

- **WHEN** a worker who has not recorded "en route" records an "arrived" event on their
  assigned task in order to make the unit's access code eligible for reveal
- **THEN** the event is rejected and no arrival is on record
- **AND** the access code stays hidden and the task's status is unchanged

#### Scenario: Arrival recorded nine hours before the window opens

- **WHEN** a worker records "arrived" at 02:10 Asia/Riyadh for a task whose window is
  11:00–15:00 Asia/Riyadh that same day
- **THEN** the event is rejected as outside the arrival window
- **AND** the access code stays hidden

#### Scenario: Worker marks their own work verified

- **WHEN** a worker records, on their own `completed` task, the event ops uses to accept
  a turnover
- **THEN** the event is rejected and the task stays `completed`
- **AND** the task is not billed

#### Scenario: Worker records an event on someone else's task

- **WHEN** a worker records "en route" on a task assigned to a different worker in the
  same partner company
- **THEN** the event is rejected and the other worker's task is unchanged

#### Scenario: Arrival cannot be re-recorded or back-dated

- **WHEN** a worker who already recorded "arrived" at 11:04 records a second "arrived"
  event, or records one claiming an earlier time
- **THEN** the attempt is rejected
- **AND** the arrival time on file stays 11:04, as observed by the system, not as claimed
  by the client

### Requirement: One booking produces at most one live task, even under simultaneous calendar syncs

The system SHALL hold at most one live task — any status other than `cancelled` — for a
given unit and booking at any moment, and SHALL make a second attempt to create a task
for that same booking resolve to the task that already exists instead of creating another
one, even when both attempts are processed at the same instant.

#### Scenario: Two calendar syncs race on the same checkout

- **WHEN** two calendar syncs for the same unit are processed at the same instant and
  both read the same checkout on 2026-03-14 at 11:00 Asia/Riyadh
- **THEN** exactly one task exists for that checkout once both have finished
- **AND** one offer reaches the partner, one worker is assigned, and the host is billed
  once

#### Scenario: A booking is cancelled and then rebooked

- **WHEN** the only task for a booking is `cancelled` and that same checkout appears in
  the calendar again
- **THEN** a single new task is created for it
- **AND** the cancelled task stays in the record, so its history is not lost

#### Scenario: A manual task cannot duplicate a generated one

- **WHEN** ops creates a `turnover` task by hand for a checkout that a calendar sync has
  already turned into a live task
- **THEN** the duplicate is refused and ops is shown the task that already exists

### Requirement: No client role can change a task's status or its amounts directly

The system SHALL reject every direct write from a client to a task's status and to every
monetary amount the task carries, for each of the four roles — host_owner,
partner_admin, worker and ops — and SHALL let those values change only as the outcome of
an action that validates the transition from the current value and records it in the
task's history.

#### Scenario: Worker jumps their task straight to verified

- **WHEN** a client authenticated as a worker writes directly to their assigned task to
  move it from `in_progress` to `verified`
- **THEN** the write is rejected, the status stays `in_progress`, and no event is
  recorded

#### Scenario: Host zeroes out the amount they owe

- **WHEN** a client authenticated as host_owner writes directly to a `completed` task on
  their own unit to change the amount billed to them from 8500 halalas to 0
- **THEN** the write is rejected and the amount stays 8500 halalas

#### Scenario: Partner inflates the short-notice surcharge

- **WHEN** a client authenticated as partner_admin writes directly to a task assigned to
  their own company to raise the short-notice surcharge from 3000 to 9000 halalas
- **THEN** the write is rejected and the surcharge stays 3000 halalas

#### Scenario: Ops skips verification and marks a task billed

- **WHEN** a client authenticated as ops writes directly to a `completed` task to set its
  status to `billed`
- **THEN** the write is rejected and the task stays `completed` until it passes
  verification

#### Scenario: Every amount is protected, not only the headline one

- **WHEN** any of the four roles writes directly to any amount that decides what the host
  is billed or what the partner is paid for a task — the base price, the short-notice
  surcharge, the consumables kit, the waiting fee, or the total
- **THEN** each of those writes is rejected on its own, for each role on its own
- **AND** the task is left exactly as it was after every rejected attempt

### Requirement: An assigned worker sees their own tasks for today and tomorrow

The system SHALL show a worker every task assigned to them whose window falls on the
current or the next calendar day in Asia/Riyadh, SHALL keep a task visible to its
assigned worker while it is `en_route` or `in_progress` even after the day has rolled
over, and SHALL show a worker no task assigned to anyone else.

#### Scenario: Assigned worker opens the app the evening before

- **WHEN** a worker assigned to a task whose window is 11:00–15:00 Asia/Riyadh tomorrow
  opens their task list at 22:30 Asia/Riyadh today
- **THEN** that task is listed, with its unit, its window and its checklist
- **AND** the worker can start it when the window opens, with nobody re-assigning it
  first

#### Scenario: A task just after midnight in Riyadh is tomorrow's, not today's

- **WHEN** a worker is assigned a task whose window opens at 01:30 Asia/Riyadh tomorrow —
  22:30 UTC today — and opens their list at 23:00 Asia/Riyadh today
- **THEN** the task is listed as tomorrow's task
- **AND** the day boundary applied is midnight in Asia/Riyadh, never midnight UTC

#### Scenario: A worker's list holds their task and only their task

- **WHEN** 4 tasks fall within today and tomorrow for one partner company and exactly 1
  of them is assigned to a given worker
- **THEN** that worker's list contains exactly that 1 task
- **AND** the other 3 are not listed for them

#### Scenario: A task three days out is not shown

- **WHEN** a worker assigned to a task whose window is on the day after tomorrow opens
  their task list
- **THEN** that task is not listed

#### Scenario: Work in progress survives the midnight rollover

- **WHEN** a worker starts a task at 23:40 Asia/Riyadh and is still `in_progress` at
  00:20 the following day
- **THEN** the task stays visible to that worker until they finish it
- **AND** their checklist and their captured photos are unaffected by the date change
