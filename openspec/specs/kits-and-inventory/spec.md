## Purpose

Keep FoumN consumable kits (the optional add-on covering items like toilet
paper and trash bags — not linen) moving from bulk purchase to partner
storage to task consumption as an auditable ledger, never a number anyone
has to reconcile by hand.

## Requirements

### Requirement: A kit template defines its contents per unit type

The system SHALL define kit templates with a fixed set of contained items,
selectable per unit type, and SHALL let a unit optionally be assigned a
default kit (kits are optional per unit, not mandatory).

#### Scenario: A unit is configured with a kit

- **WHEN** a host sets a `default_kit_id` on a unit during setup
- **THEN** every task generated for that unit is created with that kit
  attached, unless the host removes it later

#### Scenario: A unit has no kit

- **WHEN** a unit has no `default_kit_id` set
- **THEN** tasks generated for it are created with no kit, and are marked
  "no kit" rather than defaulting to one silently

### Requirement: Every kit movement is an append-only ledger entry with a reason

The system SHALL record every change to a partner's kit stock — delivery in,
task consumption out, or manual adjustment — as an append-only entry in
`inventory_ledger` carrying a `reason` (`delivery | task | adjustment`), and
SHALL derive a partner's current balance as the sum of their ledger entries,
never a separately maintained counter that can drift from it.

#### Scenario: Kit is delivered to a partner

- **WHEN** ops or a partner records a kit delivery to a partner's storage
- **THEN** a ledger entry with `reason = delivery` and a positive delta is
  appended
- **AND** the partner's balance reflects it immediately

#### Scenario: Kit is consumed on a task

- **WHEN** a worker confirms kit placement by photo on a task (per
  `task-execution`)
- **THEN** a ledger entry with `reason = task`, a negative delta, and the
  task's id is appended
- **AND** if the task is later cancelled before the kit was actually placed,
  no such entry exists to reverse — the entry is only created on confirmed
  placement, not on task creation

### Requirement: A low-stock alert fires when a partner's balance drops under a week of typical consumption

The system SHALL alert both the partner and ops when a partner's kit balance
for a given kit falls under that partner's typical weekly consumption rate
for it.

#### Scenario: Balance crosses the weekly-consumption threshold

- **WHEN** a task's kit deduction brings a partner's balance for that kit
  below their typical weekly consumption
- **THEN** the partner manager and ops are both notified

#### Scenario: A task has no kit available

- **WHEN** a task's assigned kit has zero balance available at the partner
  at the time of confirmation
- **THEN** the task is marked "no kit" instead of blocking task completion,
  and the kit line is excluded from that task's invoice

### Requirement: A manual adjustment always requires a reason and is attributed to whoever made it

The system SHALL require a free-text reason for any manual inventory
adjustment, and SHALL record who made it, keeping the adjustment as an
ordinary ledger entry rather than a privileged silent correction.

#### Scenario: Ops corrects a miscount

- **WHEN** ops enters a manual adjustment for a partner's kit balance
  (positive or negative) with a reason
- **THEN** a ledger entry with `reason = adjustment`, the given delta, the
  reason text, and the acting ops user's id is appended
- **AND** it appears in the partner's balance and in the audit log
  identically to how it appears in the ledger

#### Scenario: Adjustment attempted without a reason

- **WHEN** a manual adjustment is submitted with no reason text
- **THEN** it is rejected — every adjustment must carry a reason
