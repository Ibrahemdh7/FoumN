## Purpose

Keep each unit's booking calendar accurate by reading Gathern and Airbnb iCal
feeds on a schedule, reconciling what may be the same booking appearing on
two feeds at once, and telling the difference between a real booking, a
host-initiated block, and a feed that has gone quiet — without ever
inventing or losing a checkout.

## Requirements

### Requirement: Feeds are polled on a fixed cadence and on demand

The system SHALL fetch the iCal feed for every active channel connection
every 15 minutes, and SHALL also allow a host to trigger an immediate fetch
for their own unit's connections on demand.

#### Scenario: Scheduled fetch runs for every active connection

- **WHEN** 15 minutes have elapsed since the last scheduled sync run
- **THEN** the system fetches the current iCal feed for every
  `channel_connections` row that is active
- **AND** each connection's `last_synced_at` is updated on a successful fetch

#### Scenario: Host requests an immediate refresh

- **WHEN** a host presses "update now" for one of their units
- **THEN** the system fetches that unit's connections immediately, outside
  the 15-minute schedule, without affecting other units' schedules

### Requirement: Calendar events are classified before they become bookings

The system SHALL classify every parsed iCal `VEVENT` as either a booking
("Reserved") or a pending block ("Not available"), and SHALL NOT generate a
turnover task from a pending block until the host confirms it.

#### Scenario: A "Reserved" event is treated as a booking

- **WHEN** a fetched feed contains an event whose summary indicates a
  reservation
- **THEN** the system records it as a booking with `status = confirmed`
- **AND** the booking becomes eligible for turnover task generation

#### Scenario: A "Not available" event is held for host confirmation

- **WHEN** a fetched feed contains an event whose summary indicates a block
  rather than a reservation
- **THEN** the system records it with `status = block_pending`
- **AND** no turnover task is generated for it
- **AND** the block is shown to the host once for confirmation, not on every
  sync

#### Scenario: Host confirms a pending block

- **WHEN** a host confirms a `block_pending` event as a legitimate block
- **THEN** the event's status is updated to reflect the host's confirmation
- **AND** it is never re-surfaced for confirmation again on subsequent syncs
  of the same event

### Requirement: Bookings for the same unit are merged across sources by date overlap

The system SHALL merge events from different channel connections for the
same unit into a single booking when their date ranges overlap, so that a
booking synced to both Gathern and Airbnb produces exactly one booking and
exactly one turnover task.

#### Scenario: The same stay appears on two feeds

- **WHEN** a sync run finds a Gathern event and an Airbnb event for the same
  unit whose checkin/checkout date ranges overlap
- **THEN** the system records a single booking with both connections listed
  as its sources
- **AND** exactly one turnover task is generated for the resulting checkout,
  regardless of how many more times either feed is re-synced

#### Scenario: Re-syncing a already-merged booking does not duplicate it

- **WHEN** a subsequent sync run re-fetches both feeds and finds the same
  overlapping events again
- **THEN** no additional booking or task is created for that stay

### Requirement: A booking is not cancelled until it has been absent for three consecutive successful syncs

The system SHALL NOT cancel a booking the first time it disappears from a
feed. It SHALL cancel a booking only after it has been absent across three
consecutive *successful* sync runs for that connection, and SHALL match a
modified (date-shifted) booking by date overlap before considering it
cancelled.

#### Scenario: A booking disappears once and reappears

- **WHEN** a booking present in the previous sync is missing from the feed on
  one sync run, then present again (same or overlapping dates) on the next
  sync run
- **THEN** the booking is never cancelled
- **AND** its `missing_syncs` counter resets to zero once it reappears

#### Scenario: A booking is genuinely cancelled by the guest

- **WHEN** a booking is missing from three consecutive successful sync runs
  for the connection it came from
- **THEN** the system cancels the booking (`status = cancelled`)
- **AND** if a worker had already been marked "en route" for the task tied to
  that booking, a late-cancellation fee rule applies rather than a silent
  cancellation

#### Scenario: A booking's dates shift instead of disappearing

- **WHEN** a sync run finds an event whose date range overlaps an existing
  booking's dates but does not exactly match them (extended or shortened
  stay)
- **THEN** the system matches it to the existing booking by overlap rather
  than treating it as cancelled-and-new
- **AND** the tied turnover task's window is recomputed, not deleted, and the
  partner already holding the offer is notified of the new time rather than
  losing the assignment

### Requirement: A failed or unresponsive feed is surfaced, not silently ignored

The system SHALL retain the last successful snapshot of a feed when a fetch
fails, and SHALL escalate a feed that stays unresponsive.

#### Scenario: A single fetch fails

- **WHEN** one scheduled fetch for a connection fails (timeout, HTTP error)
- **THEN** the system keeps the last successful snapshot's bookings unchanged
- **AND** does not cancel or alter any booking based on the failed fetch

#### Scenario: A feed stays unresponsive past one hour

- **WHEN** 60 minutes pass with no successful sync for a connection
- **THEN** the unit is marked "sync delayed" and the host is notified

#### Scenario: A feed stays unresponsive past six hours

- **WHEN** 6 hours pass with no successful sync for the same connection
- **THEN** ops is notified in addition to the host

### Requirement: A host can create a booking manually outside any feed

The system SHALL let a host create a turnover task for a checkout that is not
in any connected calendar, or mark that the guest has already left, without
that manual entry later duplicating if the same stay subsequently appears on
a synced feed.

#### Scenario: Host requests a manual turnover with no matching feed entry

- **WHEN** a host creates a manual cleaning request for a unit and date not
  present in any of that unit's feeds
- **THEN** a task is generated through the same pipeline as a synced booking
- **AND** if that same stay later appears on a synced feed, the system
  matches it to the existing manual booking by date overlap instead of
  creating a second task

#### Scenario: Host declares the guest has already left

- **WHEN** a host presses "guest has left" for a unit with an active or
  upcoming booking
- **THEN** the turnover task's window start moves earlier to reflect the
  actual departure time
- **AND** the assigned/offered partner is notified of the earlier start

### Requirement: Guest-identifying data from feeds is never stored as plaintext

The system SHALL NOT persist guest names, phone numbers, or emails read from
iCal feeds. Where a feed's description field carries incidental
guest-identifying data (e.g. Airbnb embeds a booking link and the last 4
digits of a phone number in `DESCRIPTION`), the system SHALL store only a
hash of that field, never its plaintext.

#### Scenario: An Airbnb event description contains a phone fragment

- **WHEN** a synced event's `DESCRIPTION` field contains a booking link and
  partial phone number, as Airbnb's feeds do
- **THEN** the system stores a hash of that description
- **AND** the plaintext description is never written to any table or log
