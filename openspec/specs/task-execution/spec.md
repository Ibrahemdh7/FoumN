## Purpose

Let a worker execute a turnover task from a phone, on a weak connection,
without typing — en route, arrived, access revealed only when it should be,
mandatory photo evidence before and after, a room-by-room checklist, linen
and kit tracking, and a way to flag a problem with one tap and a photo.

## Requirements

### Requirement: A worker marks "en route," which starts the access-code eligibility window

The system SHALL record an `en_route` task event when a worker presses "en
route," and SHALL treat this event as a precondition (alongside being within
the task window) for revealing the unit's access code later.

#### Scenario: Worker presses "en route" before the window starts

- **WHEN** a worker presses "en route" 20 minutes before their task's window
  begins
- **THEN** an `en_route` event is recorded with a timestamp
- **AND** the task's status updates to `en_route`

### Requirement: The access code is revealed only after "arrived," only within the task window, and every read is logged

The system SHALL reveal a unit's access code to a worker only after an
`arrived` event has been recorded for their task and only while the current
time is within the task's window, and SHALL log every reveal.

#### Scenario: Worker presses "arrived" within the window

- **WHEN** a worker presses "arrived" while the current time is within their
  task's window
- **THEN** the access code becomes visible to that worker
- **AND** the reveal is recorded as a task event, including who read it and
  when

#### Scenario: Worker has not pressed "arrived" yet

- **WHEN** a worker who has pressed "en route" but not "arrived" attempts to
  view the access code
- **THEN** the code is not revealed

#### Scenario: A request for the code falls outside the task window

- **WHEN** an access-code read is attempted for a task outside its window
  (e.g. far too early, or after the window has closed)
- **THEN** the code is not revealed, regardless of whether "arrived" was
  pressed

### Requirement: "Before" photos are mandatory before any checklist item can be completed

The system SHALL require the full set of "before" photos to be captured
before a worker can mark any checklist item complete, just as strictly as
"after" photos are required to finish the task.

#### Scenario: Worker tries to check off a checklist item before completing "before" photos

- **WHEN** a worker has not yet captured all required "before" photos and
  attempts to mark a checklist item complete
- **THEN** the action is blocked until the before-photo set is complete

#### Scenario: Before photos are complete

- **WHEN** all required "before" photos for the task have been captured
- **THEN** the checklist becomes available for the worker to work through

### Requirement: A room-by-room checklist, sourced from the unit's template with host overrides, must be completed to finish

The system SHALL present the worker a checklist derived from the task's
unit-type template, adjusted by any unit-specific overrides, and SHALL NOT
allow the task to finish until every required item (and every required
"after" photo) is complete.

#### Scenario: A unit has a checklist override

- **WHEN** a unit's configuration adds or removes an item from the default
  unit-type checklist template
- **THEN** the worker's checklist for that unit's tasks reflects the
  override, not the bare template

#### Scenario: Required items remain incomplete

- **WHEN** a worker attempts to finish a task while a required checklist item
  or required "after" photo is missing
- **THEN** the finish action is blocked and the missing items are shown

### Requirement: Linen is tracked per unit's linen mode, and kit usage is confirmed by photo

The system SHALL let a worker record linen set usage against the unit's
linen counter when the unit's `linen_mode` is `host_stock`, and SHALL
require a confirmation photo of the kit in place before deducting it from
the partner's kit inventory when the unit has a kit assigned.

#### Scenario: Unit uses host-stock linen

- **WHEN** a worker records that one linen set was used on a unit configured
  `linen_mode = host_stock`
- **THEN** the unit's on-site linen set counter decrements by one
- **AND** the host is alerted if the counter reaches one remaining set

#### Scenario: Unit uses partner-laundry linen

- **WHEN** a worker records linen usage on a unit configured `linen_mode =
  partner_laundry`
- **THEN** the sets taken out and sets returned are both recorded, rather
  than decrementing an on-site counter

#### Scenario: Kit is confirmed with a photo

- **WHEN** a worker photographs the kit placed in the unit for a task that
  has a kit assigned
- **THEN** the kit usage is recorded against the task and deducted from the
  partner's inventory ledger
- **AND** without that photo, the kit is not marked confirmed or deducted

### Requirement: A worker reports an issue with one icon and one photo, and it reaches the host and ops immediately

The system SHALL let a worker report a problem (e.g. damage, missing items,
guest still present, unable to access, excessive mess) by selecting an icon
and attaching a photo, and SHALL deliver that report to the host and ops
without delay, independent of the task's checklist completion state.

#### Scenario: Worker reports damage found before starting

- **WHEN** a worker selects the "damage" issue icon and attaches a photo
  before beginning the checklist
- **THEN** the issue is recorded against the task with the photo
- **AND** the host is notified immediately, so they can pursue their
  protection program if applicable

#### Scenario: Worker reports the guest is still present on arrival

- **WHEN** a worker selects "guest present" after arriving
- **THEN** the task's window is paused and its deadline is recalculated from
  the moment the guest actually leaves
- **AND** a wait exceeding 30 minutes triggers a waiting fee to the host

### Requirement: A task finished with incomplete photo uploads is marked "pending upload," not blocked

The system SHALL let a worker finish a task whose checklist and required
photo captures are complete even if some captured photos have not yet
finished uploading, marking the task `completed` with `pending_upload =
true` until every required photo has reached storage, working from a local
queue that survives an intermittent connection.

#### Scenario: Worker finishes with photos still queued

- **WHEN** a worker finishes a task whose checklist and captures are
  complete but some photos are still in the local upload queue
- **THEN** the task becomes `completed` with `pending_upload = true`
- **AND** the host is notified of completion immediately, not held back by
  the pending upload

#### Scenario: Queued uploads complete

- **WHEN** all remaining queued photos for a `pending_upload` task finish
  uploading
- **THEN** the flag clears and no other task field is affected

#### Scenario: Uploads do not complete within two hours

- **WHEN** a task has remained `pending_upload` for more than two hours
- **THEN** the partner is notified to help the worker complete the upload
