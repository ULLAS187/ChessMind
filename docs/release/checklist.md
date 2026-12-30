# Release preparation checklist

Use a fresh copy for each candidate. Record the revision, operating system, tool versions, commands, results and unresolved risks. This checklist ends at local verification. The owner controls licensing, distribution and deployment.

## Reproduce the candidate

- [ ] Inspect `git status --short` and `git diff --check`. Include the roadmap, changelog, templates, tests and screenshots. Exclude private files, databases, credentials, local environments and generated engine binaries.
- [ ] From the repository root, make a new local checkout of the recorded revision. The clone contains committed files only.

```sh
checkout="$(mktemp -d)/source"
git clone --local --no-hardlinks . "$checkout"
cd "$checkout"
git rev-parse HEAD
git status --short
```

- [ ] Follow [setup](../development/setup.md). Confirm both Python locks and the pnpm lock install without changes. Record whether package caches were used.
- [ ] Run [format, lint, type, unit, API, research, build and browser checks](../development/testing.md). Record failures and rerun after fixes. Keep CI checks-only.
- [ ] Run [native production verification](local.md). Check the migration, model response, engine license, WASM, local feedback, dashboard, profile persistence and API outage recovery. Keep verification data isolated.
- [ ] Validate `docker compose config --quiet`. Where image sources are available and approved, build and smoke test both Linux targets. Record untested paths explicitly.
- [ ] Verify responsive layouts, keyboard navigation and both color schemes. Recreate the [screenshots](../development/testing.md#release-screenshots) and inspect them for private content and accuracy.
- [ ] Review relative links, API examples, diagrams, assumptions and [benchmark methods](../../benchmarks/quality.md). Keep measured results distinct from simulations.
- [ ] Recheck [attribution and license questions](licenses.md), including transitive dependencies, images, artwork and corresponding engine source. Record the owner's license decision separately.
- [ ] Review the unreleased [changelog](../../CHANGELOG.md), known limitations, backup and recovery steps. Stop for owner review. No tag, release, upload, hosting connection or deployment follows from these checks.
