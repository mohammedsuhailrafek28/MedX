# MedX — Claude Code Project Constitution

## 1. Project Identity

MedX is a prototype federated healthcare AI system demonstrating privacy-preserving cross-hospital learning, medication-safety workflows, clinical human oversight, federation provenance, and Sentinel-based trust evaluation.

This repository is an existing working system.

Do not treat MedX as a greenfield application.

The objective is to improve and verify the existing product without casually replacing working architecture, workflows, proof artifacts, clinical semantics, or federation behavior.

## 2. Current Protected Checkpoint

Before making ANY modification, verify:

```bash
git branch --show-current
git rev-parse HEAD
git status --short
git remote -v
```

Expected checkpoint:

- Branch: `stage9-1-product-repair`
- HEAD: `8831225`
- Commit: `fix(product): repair guided workflow and proof consistency`
- Working tree: clean
- Git remotes: none

Expected recent ancestry:

```
8831225 → 0018bdb → 2be64ba → 2e91ba9 → c13b3b3
```

If the branch, HEAD, working tree, or repository state does not match expectations: **STOP.** Report the discrepancy before modifying anything.

Never silently reset, checkout, clean, restore, rebase, amend, or otherwise alter repository history to make it match this document.

## 3. Git Safety Rules

Unless explicitly instructed otherwise:

- Do not configure a remote.
- Do not fetch.
- Do not pull.
- Do not push.
- Do not create a pull request.
- Do not publish a release.
- Do not rewrite Git history.
- Do not force-reset.
- Do not amend existing commits.
- Do not delete branches.
- Do not run destructive cleanup commands.
- Do not modify files during a read-only review.

Local commits are permitted only when explicitly requested. Preserve existing checkpoint commits.

## 4. Product Architecture

MedX currently includes:

**Frontend**

- Next.js
- React
- TypeScript
- Tailwind-based UI
- guided judge/demo workflow
- doctor workflow
- pharmacist workflow
- federation command center
- Sentinel views
- patient and prescription views
- federation/evidence lineage

**Backend**

- FastAPI
- SQLAlchemy
- Alembic
- persisted clinical workflow state
- evidence and audit records
- deterministic orchestration
- pharmacy workflow
- federation experiment persistence
- Sentinel trust evaluation

**Federation**

MedX uses Flower for real federated-learning execution. The demonstration includes multiple non-IID hospital participants.

Federation behavior and evidence must not be replaced with fake frontend simulation merely to improve presentation.

**Sentinel**

Sentinel evaluates federation contributions using trust/safety signals and can produce outcomes including:

- ACCEPT / ALLOW
- DOWNWEIGHT
- QUARANTINE

The exact existing implementation is authoritative. Do not invent new trust semantics without explicit instruction.

## 5. Critical Product Boundary

MedX contains TWO concepts that must remain clearly separated.

**Current guided clinical journey** — demonstrates the current doctor → pharmacist → federation → cross-hospital workflow.

**Saved Sentinel poisoning proof** — a separate historical/replay proof demonstrating the effect of Sentinel intervention. The existing saved proof includes false negatives `20 → 12`.

This proof is NOT the result of the current guided near-miss journey.

Never imply that the current clinical journey generated the historical Sentinel poisoning result.

UI copy must clearly distinguish **CURRENT / LIVE GUIDED JOURNEY** from **SAVED / HISTORICAL / REPLAYED PROOF**.

This distinction is a protected product requirement.

## 6. Clinical Workflow Semantics

Do not collapse prescription states into generic "completed" or "ready" labels. Different states represent different responsibilities and workflow stages.

Examples include:

- doctor review
- doctor finalisation
- pending pharmacy verification
- pharmacy hold
- modification/re-review
- downstream completed states

A prescription that has moved into a downstream pharmacy state must not automatically become doctor-editable again. Doctor finalisation and pharmacy verification are different events.

Preserve these semantics when modifying UI copy or workflow logic.

## 7. Human Oversight Is Core to the Product

MedX is NOT intended to demonstrate autonomous AI replacing clinicians. The product story requires visible human control.

The judge must be able to understand that:

```
AI agents analyse
        ↓
doctor reviews
        ↓
doctor can override
        ↓
override is auditable
        ↓
pharmacist provides another safety layer
```

Do not remove or visually minimize:

- doctor review
- override capability
- override reason
- audit evidence
- pharmacist review
- pharmacy hold
- human decision points

These are core differentiators.

## 8. Federation Truthfulness

Never fabricate federation metrics for presentation purposes.

Missing data must remain missing/unknown rather than becoming numeric zero unless zero is the actual backend value.

Do not convert `missing` into `0` if that changes the meaning.

Prefer explicit UI states such as `Not reported`, `Unavailable`, or `Not applicable` where appropriate.

## 9. Participant Accounting

Federation UI must maintain understandable accounting of participants where the backend provides the information.

Relevant concepts include:

- selected
- assessed
- aggregated
- downweighted
- quarantined
- excluded

Per-hospital weighting/multiplier/reason information should remain visible where it contributes to explaining Sentinel behavior.

Do not create contradictory participant totals.

## 10. Federation Lifecycle Semantics

Completed federation experiments may contain historical events such as `FLOWER_SERVER_STARTED` and `RUNNING`.

These historical events must not make a completed experiment appear currently active. The existing UI distinguishes historical lifecycle events from current status. Preserve that behavior.

## 11. Sentinel Semantics

A quarantined contribution and an allowed aggregation are not necessarily contradictory. The intended interpretation may be:

> Aggregation allowed after excluding the quarantined contribution.

Do not simplify this into UI language that suggests the quarantined contribution was accepted into aggregation.

Sentinel fallback behavior must also require the actual conditions implemented by the backend. Do not create fallback/abstain states merely because optional thresholds or deltas are absent.

## 12. Judge Demo — Golden Path

The primary judge-facing route is `/demo`.

The expected journey is approximately:

```
Start guided safety journey
        ↓
Hospital A access
        ↓
Doctor review
        ↓
Agent findings / evidence
        ↓
Doctor decision
        ↓
Override + reason + audit visibility
        ↓
Pharmacist safety review
        ↓
Hold / near-miss demonstration
        ↓
Local evidence / lineage
        ↓
Flower cross-hospital collaboration
        ↓
Federation proof
        ↓
Hospital B
        ↓
Hospital B proof layers
        ↓
Counterfactual
        ↓
Re-review / cross-hospital learning evidence
        ↓
Sentinel saved proof replay
        ↓
Completion recap
```

Any UI change affecting `/demo` must be evaluated against this complete journey rather than against an isolated component.

## 13. Judge Comprehension Standard

A technically correct screen can still be a product defect.

During product review, ask: can a judge understand what happened, why it matters, and what they should look at within roughly 5–10 seconds?

Look for:

- unclear hierarchy
- unexplained terminology
- excessive text
- hidden proof
- ambiguous statuses
- contradictory numbers
- weak transitions
- unclear next action
- information appearing below the fold unexpectedly
- excessive scrolling
- blank-looking stage transitions
- visually identical hospitals
- unclear current-vs-historical state
- proof that exists technically but is difficult to discover

Report these separately from functional bugs.

## 14. Design Direction

MedX should feel like a serious healthcare AI / clinical operations product.

Prioritize:

- clarity
- trust
- evidence
- restrained visual design
- strong information hierarchy
- readable clinical states
- professional dashboard composition
- accessible contrast
- consistent spacing
- intentional typography
- meaningful motion
- responsive behavior

Avoid generic AI aesthetics such as:

- glowing AI brains
- excessive gradients
- decorative glassmorphism
- neon cyberpunk styling
- excessive pills
- excessive rounded cards
- meaningless animation
- random floating elements
- fake charts
- fabricated metrics

Visual polish must never reduce clinical or technical credibility.

## 15. Motion

Motion exists to explain state change.

Good uses:

- moving to the next guided stage
- drawing attention to newly revealed evidence
- indicating workflow progression
- clarifying handoffs
- showing state transitions

Bad uses:

- constant decorative movement
- bouncing controls
- unnecessary entrance animations everywhere
- animations that delay judge interaction
- motion that hides information

Always respect `prefers-reduced-motion`. Existing reduced-motion behavior must not regress.

## 16. Accessibility

Do not trade accessibility for visual polish.

Preserve or improve:

- keyboard navigation
- visible focus
- semantic headings
- button/link semantics
- readable contrast
- touch target size
- reduced motion
- useful labels
- responsive layouts

Guided stage changes should maintain sensible focus behavior.

## 17. Browser Verification

For judge-facing frontend work, source inspection alone is insufficient.

When browser tooling is available:

1. Start the required application services.
2. Open the real application.
3. Navigate through the affected workflow.
4. Inspect the rendered UI.
5. Test interactions.
6. Check console/runtime failures where relevant.
7. Test representative desktop viewport.
8. Test representative mobile viewport when the change could affect responsiveness.

For `/demo` changes, execute the complete relevant journey.

Do not declare visual acceptance based only on TSX/CSS inspection.

## 18. Screenshot Review

When screenshots are available, evaluate:

- hierarchy
- clipping
- overflow
- blank regions
- stage positioning
- scroll position
- readability
- state clarity
- CTA prominence
- visual consistency
- evidence discoverability
- current/historical labeling
- Hospital A/Hospital B differentiation
- final completion clarity

Do not modify code during a screenshot-only/read-only review.

## 19. Design Tooling

When Impeccable is available, use it deliberately for frontend review and refinement. Useful operations include `critique`, `audit`, `polish`, `adapt`, `clarify`, `animate`, and `optimize`.

Do not blindly apply every recommendation. MedX product semantics and this document override generic design advice.

A design recommendation that makes the interface prettier but makes clinical, federation, audit, or Sentinel meaning less precise must be rejected.

## 20. Documentation Lookup

When uncertain about framework/library behavior, prefer current documentation rather than guessing.

This particularly applies to:

- Next.js
- React
- TypeScript
- FastAPI
- SQLAlchemy
- Alembic
- Flower
- Playwright

If Context7 or equivalent current-documentation tooling is available, use it for uncertain or version-sensitive APIs.

Do not upgrade dependencies merely because newer versions exist.

## 21. Existing Known Limitation

The system is a prototype.

Do not silently claim or implement superficial language suggesting production guarantees for:

- clinical deployment
- regulatory compliance
- differential privacy
- secure aggregation
- production authentication
- production authorization
- real hospital deployment

Do not represent prototype mechanisms as certified healthcare infrastructure.

## 22. Flower Warning

Flower may currently emit an upstream deprecation warning involving `start_numpy_client`.

Treat the known warning as non-blocking unless investigation shows that it causes functional failure.

Do not perform an unrelated Flower migration during product-polish work solely to eliminate the warning.

## 23. Database / Alembic Caution

The project has documented differences between the SQLite URL used by Alembic CLI workflows and the async SQLite runtime configuration.

Do not "normalize" this configuration without first proving that it is defective.

Never experiment destructively against the user's working database. Use disposable/test databases for migration verification where appropriate.

## 24. Required Verification

After code changes, run the relevant verification suite. The Stage 9.1 full acceptance suite is:

```bash
npm run test:frontend
npm run lint
npm exec tsc -- --noEmit
python -m pytest -q
npm run build
npm run test:e2e
```

Do not claim tests passed unless they were actually executed in the current work session.

Distinguish clearly between `PASS — personally executed` and `REPORTED PASS — read from existing documentation`.

If a test cannot run, report why.

## 25. Root-Cause Rule

Do not patch symptoms blindly.

For each defect:

1. reproduce or verify the issue
2. identify the root cause
3. identify affected files
4. determine whether the issue is functional, semantic, visual, or test-related
5. implement the smallest coherent repair
6. add/update tests where appropriate
7. verify the rendered behavior
8. run relevant regression checks

Avoid broad rewrites when a targeted repair is sufficient.

## 26. No Fake Proof

Never improve the demo by inventing:

- metrics
- hospital results
- federation rounds
- patient outcomes
- trust scores
- audit records
- clinical findings
- model performance
- Sentinel decisions

Every displayed proof must come from existing legitimate application state, deterministic seeded demonstration data, persisted evidence, or explicitly labeled demonstration fixtures.

## 27. Preserve Determinism

Parts of MedX intentionally use deterministic seeds, ordering, hashes, evidence, and replay behavior.

Do not introduce nondeterministic behavior into judge-critical proof without explicit justification.

Reproducibility is part of the demonstration.

## 28. Stage 9.1 Protected Repairs

Do not regress the following repaired areas:

1. guided workflow stage navigation/scroll/focus
2. federation missing-metric handling
3. sample distribution truthfulness
4. federation lifecycle labeling
5. participant accounting
6. Sentinel fallback policy
7. Sentinel aggregation semantics
8. clinical readiness/status semantics
9. override single-flight/idempotence protection
10. current-vs-historical proof labeling
11. journey completion recap

Changes touching these areas require explicit regression verification.

## 29. Read-Only Review Mode

When asked to inspect, review, audit, recover, analyze screenshots, verify repository state, or identify defects, assume READ ONLY unless modification is explicitly requested.

In read-only mode:

- do not edit files
- do not format files
- do not generate migrations
- do not install packages
- do not modify lockfiles
- do not commit
- do not change Git state

Report findings first.

## 30. Acceptance Report Format

For substantial reviews, classify findings as `CRITICAL`, `HIGH`, `MEDIUM`, or `LOW`.

For each defect provide:

```
ID
Severity
Surface
Observed behavior
Expected behavior
Evidence
Likely root cause
Recommended repair
Regression risk
```

Separate:

- FUNCTIONAL DEFECTS
- SEMANTIC / PROOF DEFECTS
- UX / JUDGE-COMPREHENSION DEFECTS
- VISUAL POLISH
- KNOWN LIMITATIONS

Do not inflate severity merely to produce findings. If no defects exist in a category, say so.

## 31. Stage Gate

Do not automatically begin "Stage 9.2" merely because Stage 9.1 exists.

First establish whether Stage 9.1 passes:

```
repository verification
        +
automated tests
        +
browser acceptance
        +
judge-flow review
        +
proof consistency
```

Only recommend another implementation stage when concrete defects or meaningful judge-facing improvements justify it.

A clean acceptance result is allowed. Do not invent work.

## 32. Core Principle

MedX should win trust through demonstrable evidence.

When choosing between *more impressive-looking* and *more understandable, truthful, auditable and reproducible*, choose the second.

The ideal result is both. But correctness, proof integrity, human oversight, and judge comprehension come first.
