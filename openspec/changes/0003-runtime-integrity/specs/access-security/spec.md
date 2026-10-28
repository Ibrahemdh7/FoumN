## Purpose

Make per-row isolation something the system proves rather than something it
assumes. The live deployment answers requests from the public internet, so
isolation is the only wall between a stranger and every host's and partner's
data. This change closes the ways that wall is currently bypassable: a caller
running with authority that exempts it from isolation, an empty identity that
opens instead of closes, a convenience listing that shows more than the direct
read, a door code that stays readable long after the job ends, a worker who can
author the very condition that unlocks that code, self-service edits that reach
system-assigned standing, and a phone number accepted as an identity with no
one-time code ever delivered or verified.

## ADDED Requirements

### Requirement: No user-facing request is served with isolation-bypassing authority

The system SHALL refuse to serve any user-facing request over a connection or
credential whose authority exempts it from per-row isolation, SHALL fail to
start and report an outage when configured with such a credential, and SHALL
NOT degrade silently into a mode where every caller sees every row.

#### Scenario: Application is configured with data-owning authority

- **WHEN** the application is started with a credential that owns the stored
  data and is therefore exempt from every per-row isolation rule
- **THEN** startup fails with an explicit isolation error and no request is
  served
- **AND** the condition is raised as an outage to `ops`, not written to a log
  and ignored

#### Scenario: Owner-privileged and least-privileged connections are compared

- **WHEN** the same read of `turnover` tasks is issued with no caller identity
  established, once over a data-owning connection and once over the
  application's least-privileged connection
- **THEN** both return 0 rows
- **AND** today's measured outcome — 11 tasks returned over the data-owning
  connection against 0 over the least-privileged one — is a failing condition
  that blocks the deployment

#### Scenario: A request from a browser or worker device carries the bypassing secret

- **WHEN** a request originating from any host, partner, worker, or ops client
  presents the secret credential that bypasses isolation
- **THEN** the request is rejected before any data is read
- **AND** no rows are returned even though the credential would otherwise grant
  full visibility

### Requirement: An absent caller identity denies every row

The system SHALL treat a missing, empty, or unreadable caller identity as
authorising nothing, SHALL return 0 rows and reject every write for such a
caller, and SHALL NOT let an ownership comparison resolve to "permitted"
merely because the identity being compared against is absent.

#### Scenario: Ownership comparison runs with no organization identity established

- **WHEN** a request reaches the data layer with no organization identity
  established and reads the units, bookings, or tasks of organization A
- **THEN** 0 rows are returned
- **AND** the caller is not treated as "an organization other than A" and
  therefore allowed through

#### Scenario: Write attempted without an established identity

- **WHEN** a caller with no established identity attempts to move a task from
  `scheduled` to `cancelled`, or to change its price
- **THEN** the write is rejected, the task stays `scheduled`, and no event is
  recorded

#### Scenario: Identity is present but names an organization that does not exist

- **WHEN** a caller presents an organization identity that matches no
  organization
- **THEN** 0 rows are returned for every role-scoped record, and every write is
  rejected

### Requirement: A derived listing never returns more than the direct read

The system SHALL ensure that every pre-joined, aggregated, or convenience
listing returns exactly the rows the same caller would obtain by reading the
underlying records directly under their own identity, SHALL evaluate such a
listing under the caller's own authority rather than its author's, and SHALL
apply every scope restriction the direct read applies — including the worker's
today-and-tomorrow restriction.

#### Scenario: Worker opens the partner task listing

- **WHEN** a `worker` who is assigned 2 tasks today and 1 task 9 days from now
  opens the partner task listing
- **THEN** exactly the 2 tasks scheduled for today or tomorrow are returned
- **AND** the result is identical, row for row, to what that same worker obtains
  by reading those task records directly

#### Scenario: Worker of partner A opens a listing that internally spans partners

- **WHEN** a `worker` employed by partner A opens any listing whose underlying
  data covers several partners
- **THEN** no row belonging to partner B is returned
- **AND** the listing does not widen visibility by virtue of being pre-joined

#### Scenario: Host opens a listing built from records of many organizations

- **WHEN** a `host_owner` of organization A opens any summary or listing built
  over data spanning organizations
- **THEN** only organization A's rows are returned, and the same query issued by
  a `host_owner` of organization B returns a disjoint set

### Requirement: An access code is revealed only while the task is actually live

The system SHALL reveal a unit's access code only while the requesting worker's
assigned task is `en_route` or `in_progress`, only when the current time falls
inside that task's window, and SHALL stop revealing it as soon as the task
reaches `completed`, `verified`, `billed`, or `cancelled`, or the window closes
— whichever happens first.

#### Scenario: Worker requests the code a week after finishing

- **WHEN** a `worker` whose task reached `completed` on 1 March, and was later
  `verified` and `billed`, requests that unit's access code on 8 March
- **THEN** no code is returned
- **AND** the refused attempt is recorded with the worker's identity and the
  time of the attempt

#### Scenario: Worker requests the code after the window closed on the same day

- **WHEN** a worker's task window ended at 14:00 Asia/Riyadh, the task is still
  `in_progress`, and the worker requests the code at 14:40 Asia/Riyadh
- **THEN** no code is returned, because the decision compares the current time
  against the window, not the time of any earlier action the worker performed

#### Scenario: Assigned worker on site inside the window

- **WHEN** an assigned `worker` whose task is `en_route` requests the code at
  11:15 Asia/Riyadh for a task whose window runs 11:00–14:00 Asia/Riyadh
- **THEN** the code is returned
- **AND** the successful reveal is recorded with the worker's identity and the
  current timestamp

### Requirement: A worker cannot author the condition that unlocks a privileged reveal

The system SHALL derive every task event from the transition that actually
occurred, SHALL reject any event a worker submits whose type, timing, or the
task's current state does not match a transition that worker is entitled to
make at that moment, SHALL record the server's own time rather than a
caller-supplied time, and SHALL NOT let a worker-submitted record be the only
condition standing between that worker and an access code.

#### Scenario: Worker submits an arrival event for a task that is still `offered`

- **WHEN** an assigned `worker` submits an arrival event for a task whose state
  is `offered`
- **THEN** the event is rejected and nothing is recorded
- **AND** no access code becomes readable as a result

#### Scenario: Worker backdates an arrival into a window that has closed

- **WHEN** a worker submits an arrival event carrying a timestamp of 11:30
  Asia/Riyadh while the true current time is 16:05 Asia/Riyadh
- **THEN** the caller-supplied timestamp is discarded and the event is either
  rejected or recorded at the true current time
- **AND** the access code is not revealed on the strength of that event

#### Scenario: Worker submits an event type reserved for another role

- **WHEN** a `worker` submits an event of a type that only `ops` may produce,
  such as a verification outcome or a dispute resolution
- **THEN** the event is rejected and the task's state is unchanged

### Requirement: Self-service edits never reach system-assigned standing

The system SHALL limit what a `partner_admin` or a `worker` may change about
their own record to contact and presentation details, and SHALL reject any
self-submitted change to reliability or trust rating, dispatch standing,
activation status, or which organization the person or company belongs to —
those values change only by an `ops` action or a system computation.

#### Scenario: Partner raises their own reliability rating

- **WHEN** a `partner_admin` submits a change to their own record raising their
  reliability rating from 62 to 100
- **THEN** the change is rejected and the rating stays 62
- **AND** the ordering of the next dispatch offer is unaffected by the attempt

#### Scenario: Worker reassigns themselves to another partner

- **WHEN** a `worker` employed by partner A submits a change to their own record
  naming partner B as their employer
- **THEN** the change is rejected and the worker remains attached to partner A
- **AND** no task belonging to partner B becomes visible to that worker

#### Scenario: Partner edits a detail they are allowed to edit

- **WHEN** a `partner_admin` updates their own display name and contact phone
  number
- **THEN** the change is accepted, and no rating, standing, activation, or
  affiliation value changes with it

### Requirement: A privileged operation resolves only the system's own definitions

The system SHALL execute every operation that runs with more authority than its
caller against the system's own definitions only, and SHALL NOT resolve any
object the caller created inside their own session in place of a system
definition, whatever that object is named.

#### Scenario: Caller plants a same-named object before invoking a privileged operation

- **WHEN** a `worker` creates, inside their own session, an object named
  identically to one a privileged operation depends on, then invokes that
  operation
- **THEN** the system's own definition is used, the caller's object is never
  resolved, and no elevated authority is exercised on the caller's behalf

#### Scenario: Privileged operation invoked from a session with caller-controlled resolution order

- **WHEN** any privileged operation is invoked from a session whose name
  resolution order prefers caller-owned objects
- **THEN** the operation behaves identically to the same call made from a clean
  session
- **AND** the caller gains no read or write it did not already have

### Requirement: Every intermediate state of a deployment is at least as restrictive as the final one

The system SHALL never widen access as a step toward narrowing it: applying the
isolation rules in full, partially, out of order, or by re-applying an earlier
step alone SHALL at no point leave any caller able to read or change rows
outside their own scope, and each role SHALL be granted only the specific access
it needs rather than blanket access that a later step withdraws.

#### Scenario: An earlier setup step is re-applied on its own

- **WHEN** the isolation setup step that predates this hardening is applied by
  itself against the live deployment, without the steps that follow it
- **THEN** no caller gains visibility of rows outside their own organization
- **AND** no unfiltered duplicate of any listing becomes readable to any role

#### Scenario: Deployment is interrupted partway through

- **WHEN** a deployment of isolation rules stops after 4 of its 9 steps
- **THEN** the resulting state is at least as restrictive as the state before
  the deployment began, never more permissive

#### Scenario: A role is granted read access to records it has no rule for

- **WHEN** any deployment step would grant a role read access to every stored
  record type at once
- **THEN** the step is rejected, and access is granted only per record type with
  its per-role rule already in force

### Requirement: Isolation is proven on every deployment, not assumed

The system SHALL verify on every deployment to a live environment, before that
deployment counts as successful, that each of `host_owner`, `partner_admin`,
`worker`, and `ops` reads only its own scope, that a caller with no identity
reads 0 rows of every role-scoped record, and SHALL fail the deployment when any
of those checks does not hold.

#### Scenario: Anonymous probe runs as part of the deployment check

- **WHEN** the deployment check reads every role-scoped record type with no
  caller identity established, over every connection the application can use
- **THEN** every read returns 0 rows
- **AND** any non-zero result fails the deployment and the previous version
  stays live

#### Scenario: A new record type ships without a per-role rule

- **WHEN** a deployment introduces a record type holding host, partner, worker,
  or task data that has no rule defined for one or more of the four roles
- **THEN** the deployment fails and that record type is reachable by no caller

#### Scenario: Cross-role probe

- **WHEN** the deployment check reads organization B's tasks as a `host_owner`
  of organization A, and partner B's workers as a `partner_admin` of partner A
- **THEN** both reads return 0 rows, and any other result fails the deployment

### Requirement: A phone number becomes an identity only after a delivered one-time code is verified

The system SHALL treat a phone number as unverified until a one-time code that
was actually delivered to that number through a configured delivery channel has
been submitted back and verified, SHALL NOT confirm any phone number
automatically, and SHALL refuse sign-in and registration outright when no
delivery channel is configured rather than admitting the caller without a code.

#### Scenario: No delivery channel is configured

- **WHEN** a `host_owner` attempts to sign in by phone while no message delivery
  channel is configured
- **THEN** sign-in fails as unavailable, no confirmed identity is created, and
  no session is issued
- **AND** the condition is raised as an outage to `ops`

#### Scenario: Someone registers a phone number they do not control

- **WHEN** a caller submits the phone number of an existing `partner_admin` and
  never submits a one-time code
- **THEN** no confirmed identity is created and no session is issued
- **AND** that caller reads no host, partner, worker, or task data

#### Scenario: Correct code submitted within its validity

- **WHEN** a `host_owner` submits, within its validity period, the one-time code
  delivered to the phone number they are registering
- **THEN** a confirmed identity is established and a session is issued
- **AND** that identity's scope is limited to their own organization

#### Scenario: Wrong or expired code submitted

- **WHEN** a caller submits a one-time code that is incorrect, already used, or
  past its validity period
- **THEN** no confirmed identity is created, no session is issued, and repeated
  attempts are rate-limited
