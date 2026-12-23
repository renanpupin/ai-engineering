# Synthetic loan applications

Fictional SMB applications for trying the case workflow (Phase 4). Each file is a `CaseSubmission` (packages/contracts). The expected outcome follows the synthetic credit policy:

| File | Profile | Expected |
|---|---|---|
| `strong-bakery.json` | DSCR ≈ 1.7, leverage 2.5, 10 years, EUR 120k | approve (bands A–C) |
| `borderline-logistics.json` | DSCR ≈ 1.17 (policy 4.2 referral band), 45 % customer concentration | refer |
| `weak-retail.json` | DSCR < 1.10, leverage > 4.5 | reject (always escalated to a human) |

Run one with `pnpm case:demo data/applications/strong-bakery.json`.
