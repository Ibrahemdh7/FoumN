## Purpose

Make notification delivery honest. A scheduled run that cannot deliver says so
instead of reporting success, a backlog that stops draining becomes visible to
ops within minutes, a retry never turns into a second message for the
recipient, an alert that keeps failing eventually stops instead of repeating
forever, and the secret that authorises scheduled delivery is not readable by
everyone who connects.

## ADDED Requirements

### Requirement: A scheduled delivery run that cannot dispatch reports failure

The system SHALL record a scheduled notification delivery run as failed,
carrying a reason that distinguishes "not configured" from "delivery refused",
whenever that run is unable to make an outbound delivery call, and SHALL NOT
record such a run as successful.

#### Scenario: The delivery address or its shared secret is not configured

- **WHEN** a scheduled delivery run starts on an installation where the address
  of the delivery service, or the shared secret that authenticates calls to it,
  has not been configured
- **THEN** the run is recorded as failed with a "not configured" reason that
  names which piece of configuration is missing
- **AND** the run is not recorded as succeeded
- **AND** ops is alerted within one run interval

#### Scenario: Sixty green runs that sent nothing

- **WHEN** scheduled delivery runs have each reported success once per minute
  for 60 consecutive minutes while no outbound delivery call was made in that
  hour
- **THEN** that hour is accounted for as 60 failed runs, not 60 successful runs
- **AND** the reason recorded on each of those runs states that no delivery
  call was made

### Requirement: Delivery health is measured by messages actually sent

The system SHALL derive the reported health of notification delivery from the
number of outbound deliveries actually attempted and acknowledged within the
most recent 15 minutes, SHALL report delivery as unhealthy whenever
notifications are queued and undelivered while zero deliveries were attempted
in that window, and SHALL NOT report delivery as healthy on the sole basis that
scheduled runs completed.

#### Scenario: Thirty-six queued notifications while the schedule reads green

- **WHEN** 34 WhatsApp notifications and 2 in-app notifications sit queued and
  undelivered, and every scheduled run in the last hour reported success while
  zero deliveries were attempted
- **THEN** notification delivery is reported as unhealthy
- **AND** ops sees the queued count and the age of the oldest queued
  notification
- **AND** the health signal does not read healthy because the scheduled runs
  completed

#### Scenario: Deliveries are flowing normally

- **WHEN** notifications are queued and at least one delivery has been
  acknowledged by a delivery provider within the last 15 minutes
- **THEN** notification delivery is reported as healthy

### Requirement: An aging delivery backlog raises an operational alert

The system SHALL alert ops when any queued notification has waited longer than
15 minutes for its first delivery attempt, SHALL state in that alert the number
of queued notifications and the age of the oldest one, and SHALL repeat the
alert at most once per hour while the backlog persists.

#### Scenario: A backlog that has been growing since seeding

- **WHEN** the oldest queued notification has been waiting since 23:16
  Asia/Riyadh and 36 notifications are queued
- **THEN** ops is alerted that 36 notifications are queued and that the oldest
  has waited far beyond 15 minutes
- **AND** the alert is repeated at most once per hour until the backlog drains
- **AND** the backlog does not grow past 15 minutes without any alert being
  raised

#### Scenario: The backlog alert does not depend on the stalled path

- **WHEN** the backlog alert is raised at a moment when notification delivery
  itself cannot dispatch anything
- **THEN** ops still sees the alert, through a path that does not depend on the
  stalled notifications being delivered first

### Requirement: Delivery attempts are capped and an exhausted notification stops retrying

The system SHALL attempt delivery of a notification at most 5 times, SHALL then
move it to a terminal failed state listed for ops together with its last
failure reason, SHALL NOT attempt it again until an ops actor explicitly
requeues it, and SHALL increase the delay between successive attempts rather
than retrying at a fixed five-minute interval indefinitely.

#### Scenario: A send that was accepted but never recorded

- **WHEN** a "new offer" notification to a partner_admin is accepted by the
  delivery provider but the run ends before the send is recorded, and the same
  failure recurs on each following run
- **THEN** the notification is attempted at most 5 times in total
- **AND** after the fifth attempt it enters the terminal failed state
- **AND** it is not re-attempted every five minutes without end

#### Scenario: Delay grows between attempts

- **WHEN** a delivery attempt for a queued notification fails
- **THEN** the next attempt is scheduled after a longer delay than the one that
  preceded the failed attempt

#### Scenario: Ops requeues an exhausted notification

- **WHEN** ops requeues a notification that had reached the terminal failed
  state
- **THEN** its attempt budget starts again from zero
- **AND** the requeue is attributed to the ops actor who performed it

### Requirement: A retry reuses the original send identity so the recipient never sees a duplicate

The system SHALL give every queued notification a delivery identity that stays
the same across all of its retries, SHALL present that identity to the delivery
provider on each attempt, and SHALL treat a provider response stating that this
identity was already accepted as a successful delivery rather than as a failure
to retry.

#### Scenario: The run crashes after the provider accepted the message

- **WHEN** a WhatsApp "new offer" message for a partner_admin is accepted by
  the provider and the delivery run terminates before recording the send
- **THEN** the next run retries that same notification using the identity it
  used on the first attempt
- **AND** the partner_admin receives that message exactly once, not once per
  retry
- **AND** the notification finishes in the sent state rather than the terminal
  failed state

### Requirement: The scheduling shared secret is unreadable from application and client sessions

The system SHALL keep the shared secret that authenticates scheduled delivery
calls, and the credentials of any delivery provider, unreadable by any session
opened for a host_owner, partner_admin, worker, or ops user and by any request
arriving over the publicly reachable data API, and SHALL NOT make that secret a
value that every session inherits by default the moment it connects.

#### Scenario: A partner session tries to read the scheduling secret

- **WHEN** a session authenticated as partner_admin over the publicly reachable
  data API attempts to read the shared secret that authenticates scheduled
  delivery calls
- **THEN** no secret value is returned
- **AND** the result is the same whether or not a secret is currently
  configured, so the attempt reveals nothing about it

#### Scenario: The application's own session inherits no secret

- **WHEN** the application opens a session with its least-privileged role and
  reads every configuration value that session can see
- **THEN** the scheduling shared secret is not among them
- **AND** scheduled delivery still authenticates successfully

#### Scenario: The secret is rotated

- **WHEN** ops rotates the scheduling shared secret
- **THEN** a call presenting the previous secret is refused
- **AND** the new secret takes effect without redeploying the application

### Requirement: Low-stock alerts are sent once per threshold crossing, not once per consumption

The system SHALL alert a partner_admin at most once when a partner's stock for
a kit crosses below its low-stock threshold, SHALL NOT alert again for that same
partner and kit while the stock stays at or below the threshold, SHALL re-arm
the alert only after that stock rises back above the threshold, and SHALL send
at most one low-stock alert per partner per kit per Asia/Riyadh day under all
circumstances.

#### Scenario: Four completed turnovers in one afternoon

- **WHEN** a partner's stock for a kit is already below its threshold and that
  partner completes 4 turnover tasks the same afternoon, each consuming that kit
- **THEN** the partner_admin receives at most one low-stock alert for that kit
- **AND** ops receives at most one matching alert
- **AND** no alert is sent for the second, third, or fourth consumption
- **AND** the partner_admin does not receive two notifications for every
  completed task

#### Scenario: Stock is replenished and later drops again

- **WHEN** the partner's stock for that kit rises above its threshold and, more
  than one Asia/Riyadh day after the previous alert, falls below it again
- **THEN** exactly one new low-stock alert is sent

#### Scenario: Stock flaps around the threshold within one day

- **WHEN** a partner's stock for a kit crosses above and back below its
  threshold three times within the same Asia/Riyadh day
- **THEN** at most one low-stock alert is sent to that partner_admin for that
  kit that day

### Requirement: Identical notifications to the same recipient are collapsed within a short window

The system SHALL suppress a queued notification whose recipient, message type,
and subject match a notification already delivered to that recipient within the
preceding 10 minutes, SHALL record each suppression with its reason so ops can
see the message was withheld deliberately, and SHALL NOT discard a notification
without such a record.

#### Scenario: The same offer notification is queued twice

- **WHEN** two notifications of the same message type, for the same
  partner_admin, about the same task are queued 30 seconds apart
- **THEN** only the first is delivered
- **AND** the second is recorded as suppressed as a duplicate
- **AND** ops can see the suppressed notification and the reason it was withheld

#### Scenario: A different message type about the same task

- **WHEN** a partner_admin is sent an "offer" notification and, 2 minutes
  later, an "escalated" notification about the same task
- **THEN** both are delivered, because their message types differ
