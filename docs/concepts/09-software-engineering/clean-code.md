# Clean Code

> Code that reveals its intent and is easy to read, test and change.

## What it is

Clean code favors clear names, small functions, explicit types, no hidden side effects, consistent formatting and tests that document behavior.

## Why it matters

Code is read far more than it is written — by teammates, reviewers and AI coding assistants. Clean code reduces defects and speeds up every future change.

## How it works

Enforced, not hoped for: `tsc --strict` and Biome (lint + format) for TypeScript, `ruff` and `mypy` for the Python ML code, layer rules, small pull requests, review checklists. Names follow the ubiquitous language (`Recommendation`, not `result`).

## In Lumen

- Zero lint and type errors on `main` (NFR-M03).

## Pitfalls and trade-offs

- Clever code over clear code.
- Comments explaining *what* instead of *why*.

## Related

**Specs:** NFR-M03

**See also:** [DDD](ddd.md), [SOLID](solid.md)

**References:** Robert C. Martin, *Clean Code* (2008)
