## Purpose

Make what the host is actually charged match what the host was promised: one
charge per turnover no matter how the dispute path runs, one invoice per
organization per week, a real pay-as-you-go base price per unit type instead
of a surcharge standing in for it, a surcharge counted once, a partial credit
that actually reduces the bill, and VAT that stays inside the price.

## ADDED Requirements

### Requirement: A verified turnover is billed exactly once, however many times it reaches verified

The system SHALL charge a host for a given turnover exactly once, and SHALL
NOT add a second charge or increase any invoice total when that same turnover
leaves `verified` and returns to `verified`.

#### Scenario: Task is disputed and re-verified inside the same billing week

- **WHEN** a turnover task reaches `verified`, is moved to `disputed`, and is
  then returned to `verified` within the same billing week
- **THEN** exactly one charge for that turnover exists for that organization
- **AND** the organization's invoice total for that week is identical to what
  it was immediately after the first `verified`

#### Scenario: Task is re-verified after its invoice was already issued

- **WHEN** a turnover that was already charged on an issued invoice is moved
  to `disputed` and returned to `verified` in a later billing week
- **THEN** no additional charge for that same turnover appears on any invoice
- **AND** any resulting amount change reaches the host only as a credit note
  against the invoice that carried the original charge

### Requirement: A unit with no active plan is priced at the published pay-as-you-go rate for its unit type

The system SHALL price a turnover for a unit with no active monthly plan at
the published pay-as-you-go rate for that unit's type, and SHALL NOT
substitute a surcharge, a fee, or any other fallback amount for that base
price.

#### Scenario: Studio turnover with no active plan and a normal window

- **WHEN** a turnover is generated for a `studio` unit whose organization has
  no active monthly plan, with a window that is not short-notice
- **THEN** the task's base price is the published pay-as-you-go rate for
  `studio` — 7,000 halalas (70.00 SAR)
- **AND** the base price is not the urgency surcharge amount of 3,000 halalas
  (30.00 SAR)

#### Scenario: Four unit types priced on the same day

- **WHEN** turnovers are generated on the same day for a `studio`, a `1br`, a
  `2br` and a `3br` unit, none of them enrolled in a monthly plan
- **THEN** each task's base price equals the published pay-as-you-go rate for
  its own unit type
- **AND** two of those tasks carry the same base price only when their unit
  types have the same published rate

### Requirement: The urgency surcharge is added at most once and is never part of the base price

The system SHALL include the urgency surcharge in a task's price at most
once, and SHALL NOT let that surcharge also serve as, or be folded into, the
same task's base price.

#### Scenario: Short-notice studio turnover with a consumables kit

- **WHEN** a `studio` turnover for a unit with no active plan falls inside the
  short-notice window and a consumables kit priced at 2,500 halalas (25.00
  SAR) is added
- **THEN** the task price is 7,000 base + 3,000 urgency + 2,500 kit = 12,500
  halalas (125.00 SAR)
- **AND** the 3,000-halala urgency surcharge is counted exactly once, rather
  than once as the base and once as the surcharge for a total of 8,500
  halalas (85.00 SAR)

#### Scenario: The same turnover scheduled with enough notice

- **WHEN** that same `studio` turnover with the same consumables kit is
  scheduled with enough notice to fall outside the short-notice window
- **THEN** no urgency surcharge is included
- **AND** the task price is 7,000 + 2,500 = 9,500 halalas (95.00 SAR)

### Requirement: A manually created task is priced from the same published rates as a generated task

The system SHALL price a task created by ops from the published rate for that
unit type and task type, and SHALL apply the urgency surcharge to it under
exactly the same short-notice condition that applies to a generated turnover.

#### Scenario: Ops creates a manual task with a normal window

- **WHEN** ops creates a `manual` task for a `2br` unit with a window that is
  not short-notice
- **THEN** its price is the published base rate for a `2br` `manual` task
- **AND** its price is not the urgency surcharge amount

#### Scenario: Ops creates a manual task inside the short-notice window

- **WHEN** ops creates a `manual` task for a `2br` unit whose window falls
  inside the short-notice window
- **THEN** the urgency surcharge is added once on top of that unit type's
  published base rate

### Requirement: Pricing fails loudly when no published rate matches, and never falls back to zero

The system SHALL refuse to create or price a task when no published rate
covers that unit type and task type, SHALL report the refusal with the
missing combination named, and SHALL NOT create, verify, or bill a task at a
price of 0 halalas as a result of a missing rate.

#### Scenario: Ops creates a task for a combination with no published rate

- **WHEN** ops creates a task for a unit type and task type that no published
  rate covers
- **THEN** creation is rejected with an error naming the unit type and task
  type that have no published rate
- **AND** no task is created, and no charge of 0 halalas is recorded

#### Scenario: A missing rate is discovered at verification time

- **WHEN** a task reaches `verified` and no published rate covers it
- **THEN** it is not charged to the host at 0 halalas
- **AND** ops is alerted that the turnover cannot be priced, before any
  invoice for that week is issued

### Requirement: A host organization has at most one invoice per billing period

The system SHALL keep at most one invoice per host organization per billing
period, and concurrent or retried billing attempts for that same organization
and period SHALL converge on that one invoice rather than creating a second.

#### Scenario: Two tasks for one organization are verified simultaneously

- **WHEN** two tasks belonging to the same host organization and the same
  billing week reach `verified` at the same moment
- **THEN** exactly one invoice exists for that organization and that week
- **AND** both charges appear on that single invoice

#### Scenario: A weekly billing run is retried after a partial failure

- **WHEN** a weekly billing run for an organization is retried after failing
  partway through
- **THEN** it uses the invoice already issued for that organization and period
  instead of issuing a second one
- **AND** the invoice sequence gains no extra entry for that organization and
  period

### Requirement: A dispute resolved with a partial credit reduces what the host is charged

The system SHALL, when ops resolves a dispute by granting a partial credit,
reduce the host's net amount owed for that turnover by exactly the granted
amount through a credit note against the invoice that carried the charge, and
SHALL NOT report the resolution as successful when no such reduction reaches
the host.

#### Scenario: Ops grants a 25.00 SAR partial credit on an 85.00 SAR turnover

- **WHEN** ops resolves a dispute on a turnover already billed at 8,500
  halalas (85.00 SAR) by granting a partial credit of 2,500 halalas (25.00
  SAR)
- **THEN** a credit note for exactly 2,500 halalas is issued against the
  invoice that carried the 8,500-halala charge
- **AND** the host's net amount owed for that turnover becomes 6,000 halalas
  (60.00 SAR)
- **AND** the original invoice's stored total is unchanged at 8,500 halalas

#### Scenario: The credit cannot be issued

- **WHEN** a partial-credit resolution cannot produce a credit note
- **THEN** the resolution is reported to ops as failed and the task remains
  `disputed`
- **AND** the host is never left charged the full 8,500 halalas while the
  resolution is reported as successful

### Requirement: VAT stays inside the price and every invoice reconciles exactly

The system SHALL present each invoice with a VAT-inclusive total, a net
amount, and a 15% VAT amount that is the inclusive portion of that total,
such that net plus VAT equals the total exactly in halalas, and SHALL NOT add
VAT on top of a displayed total at any step, including after a price
correction.

#### Scenario: An 85.00 SAR invoice reconciles

- **WHEN** a host invoice totals 8,500 halalas (85.00 SAR)
- **THEN** it shows 7,391 halalas net and 1,109 halalas VAT
- **AND** 7,391 plus 1,109 equals 8,500 exactly, with no VAT line added on
  top of the 8,500

#### Scenario: Corrected pay-as-you-go pricing stays VAT-inclusive

- **WHEN** the corrected pay-as-you-go pricing raises a turnover's total to
  12,500 halalas (125.00 SAR)
- **THEN** the invoice shows 10,870 halalas net and 1,630 halalas VAT
- **AND** 10,870 plus 1,630 equals 12,500 exactly, and the host is shown no
  additional VAT amount beyond the 12,500
