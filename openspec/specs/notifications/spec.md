## Purpose

Get the right WhatsApp message and the right OTP to the right person in
their own language, exactly once even when the drain job overlaps itself,
and let a WhatsApp reply drive real actions (like accepting an offer)
instead of just sitting as unread text.

## Requirements

### Requirement: Notifications are queued in an outbox and drained without duplicate sends under concurrent runs

The system SHALL write every outbound notification to a `notifications`
outbox table via a trigger at the moment the triggering event happens, and
SHALL drain that outbox on a per-minute schedule using row locking (`FOR
UPDATE SKIP LOCKED`) and a "sending" status, so that an overlapping drain
run never sends the same notification twice.

#### Scenario: A triggering event enqueues a notification

- **WHEN** a task event occurs that has a corresponding notification (e.g. a
  task is offered)
- **THEN** a row is appended to the outbox with the right template, language,
  and payload, without waiting for the next drain cycle to compute it

#### Scenario: Two drain runs overlap

- **WHEN** the scheduled drain job is still processing a batch when the next
  minute's run starts
- **THEN** the second run skips rows already locked by the first (`SKIP
  LOCKED`) rather than picking them up again
- **AND** no recipient receives the same notification twice because of the
  overlap

#### Scenario: A send fails

- **WHEN** an attempted send fails (provider error, timeout)
- **THEN** the notification's `attempts` counter increments and it remains
  eligible for a later drain run, rather than being marked sent

### Requirement: Roughly twelve WhatsApp templates cover the task lifecycle, each in three languages

The system SHALL provide Meta-approved WhatsApp templates for the key task
lifecycle events — including at minimum: task scheduled, new offer, worker
assigned, en route, completed (with report link), disputed, escalated, and
kit-reminder — each available in Arabic, English, and Urdu, and SHALL select
the template language from the recipient's configured language, not the
sender's.

#### Scenario: A worker who reads Urdu is assigned a task

- **WHEN** a task is assigned to a worker whose configured language is `ur`
- **THEN** the "worker assigned" notification is sent using the Urdu
  template, in naskh script

#### Scenario: A host receives a completion notification

- **WHEN** a task reaches `completed`
- **THEN** the host receives the Arabic "completed" template with a report
  link that opens without requiring an additional login

### Requirement: Inbound WhatsApp replies are received via webhook, verified, and matched to the action they represent

The system SHALL receive inbound WhatsApp messages (partner replies, worker
messages) through a signed webhook, SHALL verify the signature before
processing, SHALL de-duplicate by the provider's message id, and SHALL match
a reply like "قبول" to the specific open offer it responds to.

#### Scenario: A valid, correctly signed reply arrives

- **WHEN** a webhook delivery for an inbound "قبول" reply arrives with a
  valid signature
- **THEN** it is matched to the sender's most recent open offer and treated
  as an acceptance identical to a board tap

#### Scenario: A reply arrives with an invalid signature

- **WHEN** a webhook delivery's signature does not verify
- **THEN** it is rejected and not processed as any action

#### Scenario: The same webhook delivery is retried by the provider

- **WHEN** the WhatsApp provider retries a delivery with the same message id
  (its own idempotency behaviour)
- **THEN** the system recognizes the duplicate by message id and processes
  it only once

### Requirement: A reply opens a 24-hour free-messaging window, and consent is recorded at sign-up

The system SHALL track, per recipient, that an inbound reply opens a
24-hour window in which subsequent messages are free-form rather than
template-billed, and SHALL record WhatsApp opt-in consent at the moment a
host or partner registers, not retroactively.

#### Scenario: Recipient replies to a template message

- **WHEN** a recipient sends any WhatsApp reply
- **THEN** the system records that their 24-hour free window is open from
  that reply's timestamp

#### Scenario: Host completes registration

- **WHEN** a host finishes phone verification during sign-up
- **THEN** their `whatsapp_opt_in_at` timestamp is recorded at that moment

### Requirement: OTP is delivered exclusively through a local Saudi SMS gateway or a WhatsApp authentication template, never a foreign SMS provider

The system SHALL send one-time-password codes for phone verification and
login only through a registered local Saudi SMS gateway (Unifonic or
Msegat) or an approved WhatsApp authentication template, and SHALL NOT route
OTP delivery through an international SMS aggregator, since messages from
such providers are commonly filtered for Saudi numbers.

#### Scenario: A host requests an OTP for login

- **WHEN** a host requests a login OTP
- **THEN** the code is delivered through the configured local gateway or the
  WhatsApp authentication template — never a foreign SMS route
