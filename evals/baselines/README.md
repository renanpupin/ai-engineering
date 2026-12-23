# Eval baselines

`<suite>.<profile>.json` holds the accepted metrics of a suite for a model profile. A run fails the regression gate when a blocking metric misses its target or is more than 2 percentage points worse than its baseline (specs/evals.md).

Update a baseline only on purpose, in the pull request that justifies it: `pnpm eval:quality --suite <suite> --update-baseline`.
