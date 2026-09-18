## Purpose

Price every turnover VAT-inclusively in halalas, invoice the host weekly
with an auditable non-deletable sequence, correct honestly with credit notes
rather than edits, charge a saved card with sane retries, and settle every
partner's payout weekly against exactly the tasks that were actually
verified.

## Requirements

### Requirement: Every price shown or stored is VAT-inclusive, in integer halalas

The system SHALL store and display every price as an integer number of
halalas with Saudi VAT (15%) already included, and SHALL NOT add VAT on top
of a displayed price at any later step.

#### Scenario: A task's price is locked at creation

- **WHEN** a turnover task is created and priced from the active
  `price_book`
- **THEN** its stored price is an integer halalas amount that already
  includes 15% VAT
- **AND** that price does not change later even if the price book changes
  before the task is billed

#### Scenario: A host views upcoming tasks after connecting a calendar

- **WHEN** a host finishes connecting a calendar during onboarding
- **THEN** upcoming tasks show their VAT-inclusive price immediately, with no
  separate VAT line added afterward

### Requirement: A task deducts from the unit's active monthly plan balance when one exists, otherwise it is priced as pay-as-you-go or overage

The system SHALL deduct a generated task from its unit's active monthly
plan's remaining turnover balance when the unit is enrolled in a plan, and
SHALL price it as an overage (if the plan's included turnovers are used up)
or as standalone pay-as-you-go (if the unit has no active plan) otherwise.

#### Scenario: Unit has an active plan with remaining turnovers

- **WHEN** a task is created for a unit enrolled in a monthly plan that still
  has turnovers remaining in the current period
- **THEN** the task consumes one turnover from that plan's balance
- **AND** the task itself is not separately invoiced (it was already prepaid
  via the plan)

#### Scenario: Unit's plan is exhausted for the period

- **WHEN** a task is created for a unit whose plan has no turnovers left in
  the current period
- **THEN** the task is priced at the plan's overage rate and added to the
  next invoice

#### Scenario: Unit has no active plan

- **WHEN** a task is created for a unit with no active monthly plan
- **THEN** it is priced at the standalone pay-as-you-go rate and added to
  the next invoice

### Requirement: Host invoices are issued weekly, with a QR code and a sequence that is never deleted or reused

The system SHALL generate a weekly invoice per host organization covering
that period's billable (overage, pay-as-you-go, and kit) charges, each
carrying a simplified-tax-invoice QR code and a sequence number that is
never deleted, skipped-and-reused, or altered after issue.

#### Scenario: A billing week closes with billable charges

- **WHEN** a host organization has one or more tasks that reached `verified`
  during the current billing week and were not already covered by a plan
- **THEN** a single invoice is generated for that organization for the week,
  with a QR code and the next unused sequence number

#### Scenario: An issued invoice is never edited in place

- **WHEN** an error is found in an already-issued invoice
- **THEN** the invoice itself is never modified or deleted — a correction
  happens only via a credit note (see below), keeping the original sequence
  entry intact

### Requirement: A billing correction is always a credit note against the original invoice, never a retroactive edit

The system SHALL issue a credit note, with its own sequence, whenever an
already-billed amount must be reduced (e.g. a dispute resolved with a
partial deduction), and SHALL NOT alter the amount on the original invoice.

#### Scenario: A dispute is resolved with a partial deduction

- **WHEN** ops resolves a dispute by approving a partial deduction from an
  already-invoiced task
- **THEN** a credit note is issued for the deducted amount, referencing the
  original invoice
- **AND** the original invoice's stored amount is unchanged

### Requirement: Verified tasks are charged to the host's saved card, with two retries before new tasks are blocked

The system SHALL charge the host's saved payment card (registered with 3DS
before the first task runs) when a task reaches `verified`, and on failure
SHALL retry at 24 hours and again at 72 hours; after a third failure, SHALL
stop creating new tasks for that host's units until the card is updated or
the host's prepaid balance is topped up.

#### Scenario: Card charge succeeds on first attempt

- **WHEN** a task reaches `verified` and the host's saved card is charged
  successfully
- **THEN** the corresponding invoice/payment record is marked paid

#### Scenario: First charge attempt fails

- **WHEN** a charge attempt fails
- **THEN** a retry is scheduled 24 hours later, and no new-task block is
  applied yet

#### Scenario: Third consecutive attempt fails

- **WHEN** the charge has failed on the original attempt, the 24-hour retry,
  and the 72-hour retry
- **THEN** new task creation is blocked for that host's units until the card
  is updated or a prepaid balance covers the amount owed
- **AND** already-scheduled or in-progress tasks are not cancelled by this
  block

### Requirement: Partner payouts are settled weekly, matching exactly the tasks verified in that period, via the licensed split-payment provider

The system SHALL aggregate each partner's verified tasks for the week into a
single payout, transferred through the licensed marketplace split-payment
provider (so FoumN never itself holds partner funds), and the payout amount
SHALL reconcile exactly to the underlying verified tasks — never a task that
is still `disputed` or not yet `verified`.

#### Scenario: Weekly payout run executes

- **WHEN** the weekly payout schedule fires
- **THEN** each partner receives one transfer covering exactly the tasks
  that reached `verified` for them during that period
- **AND** a disputed-but-unresolved task from that period is excluded and
  carried to the next payout once resolved

### Requirement: A late cancellation is priced according to a fixed ladder

The system SHALL price a booking cancellation according to a fixed ladder —
free of charge more than 24 hours before the task window, a partial fee
inside 24 hours, and the full task price if cancelled within 2 hours of the
window or after a worker has already marked "en route."

#### Scenario: Cancellation well in advance

- **WHEN** a booking tied to a not-yet-started task is cancelled more than 24
  hours before that task's window start
- **THEN** no cancellation fee is charged

#### Scenario: Cancellation after the worker is en route

- **WHEN** a booking is cancelled after its task's worker has already marked
  "en route"
- **THEN** the task is charged at its full price, as if completed
