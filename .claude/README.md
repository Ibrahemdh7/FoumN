# `.claude/` — Agents, skills and commands for FoumN

This directory configures Claude Code (and any Claude-based agent runtime) for the
FoumN monorepo: who to launch for which job, how to keep the build honest while
~12 agents work in parallel, and the process rules (OpenSpec, Arabic/RTL) baked
into repeatable skills and slash commands.

## What's in here

```
.claude/
├── README.md            — this file
├── settings.json         — project permissions + env (TZ) for Claude Code
├── agents/
│   ├── INDEX.md           — FoumN-owned: full agent roster + routing table
│   ├── business/          — vendored (see below)
│   ├── design/            — vendored
│   ├── engineering/       — vendored
│   ├── ops/                — vendored
│   ├── product/            — vendored
│   ├── quality/             — vendored
│   ├── security/            — vendored
│   └── foumn/               — FoumN-owned: four FoumN-specific specialist agents
├── skills/
│   ├── brainstorming/ …fourteen Superpowers skills…   — vendored (see below)
│   ├── foumn-watchtower/     — FoumN-owned: the monitoring skill
│   ├── foumn-arabic-ui/      — FoumN-owned: Arabic/RTL UI correctness
│   └── foumn-openspec-flow/  — FoumN-owned: this repo's OpenSpec change flow
└── commands/               — FoumN-owned: slash commands
    ├── watchtower.md
    ├── stitch.md
    ├── newchange.md
    └── status.md
```

## Where the vendored sets came from

### Agents — `agents/{business,design,engineering,ops,product,quality,security}/*.md`

Sourced from **github.com/msitarzewski/agency-agents**, MIT licence, pinned at the
commit recorded when they were copied into this repo (see the top of each
division's first agent file, or `git log --follow` on any one file for the import
commit). 66 agent definitions total, curated into seven divisions that already
existed upstream. **Do not edit these files locally.** If an agent needs a
FoumN-specific instruction, brief, or constraint that the vendored version
doesn't carry, don't patch the vendored file — write a new agent under
`agents/foumn/` that either extends the idea or is invoked alongside it, and
route to it from `agents/INDEX.md` instead.

### Skills — `skills/{brainstorming,dispatching-parallel-agents,executing-plans,
finishing-a-development-branch,receiving-code-review,requesting-code-review,
subagent-driven-development,systematic-debugging,test-driven-development,
using-git-worktrees,using-superpowers,verification-before-completion,
writing-plans,writing-skills}/`

Sourced from **github.com/obra/superpowers**, MIT licence, pinned at the commit
recorded at import time. 14 skills covering the general engineering discipline
(TDD, systematic debugging, plan writing/execution, code review, git worktrees).
**Do not edit these files locally either.** FoumN-specific process (the
monitoring pass, Arabic/RTL UI rules, the OpenSpec change flow used in this
repo) lives in the three FoumN-owned skills next to them instead.

## How to update a vendored set

1. Re-clone or re-fetch the upstream repo at the commit/tag you want.
2. Diff its `agents/<division>/` or its skills directory against what's here —
   review the diff like any dependency bump, since agent instructions and skill
   procedures are exactly as load-bearing as code.
3. Copy the changed files in wholesale (don't hand-merge). Update the pinned
   commit reference wherever it's recorded (agent file headers / this README).
4. Re-check `agents/INDEX.md` — a renamed or removed upstream agent breaks the
   routing table and needs a matching edit there.
5. Never fold a local FoumN customization into the vendored copy during an
   update; if one crept in by accident, move it into `agents/foumn/` first.

## The no-local-edits rule

Vendored files (`agents/{business,design,engineering,ops,product,quality,
security}/*.md`, and the 14 Superpowers skill folders) are treated as read-only
dependencies, the same way you wouldn't hand-edit a file under `node_modules`.
This keeps future updates a clean re-copy instead of a conflict-resolution
exercise, and keeps FoumN-specific knowledge (turnover rules, RLS policy,
worker PWA constraints, the brand tokens) in one place — `agents/foumn/` and
the three `foumn-*` skills — instead of scattered as edits inside upstream
files. **Fork, don't patch:** any FoumN-specific need becomes a new file under
`agents/foumn/` or `skills/foumn-*/`, cross-linked from `agents/INDEX.md`.

## Everything else in this directory

`agents/INDEX.md`, `agents/foumn/*.md`, `skills/foumn-*/`, `commands/*.md` and
`settings.json` are owned and maintained directly in this repo — no upstream
pin, edit them freely as FoumN's needs change, and keep `PROGRESS.md` /
`LESSONS.md` in sync with anything that changes how the build is run.
