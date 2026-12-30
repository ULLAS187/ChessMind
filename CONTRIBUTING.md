# Contributing to ChessMind

Read the [engineering guide](AGENTS.md), [roadmap](ROADMAP.md) and [architecture](docs/architecture/overview.md) first. The owner has yet to select a project license. Discuss contribution terms before submitting code or assets for redistribution.

## Report a problem

Use the [bug template](.github/ISSUE_TEMPLATE/bug.md). Give a short reproducible sequence, expected and actual outcomes, browser and tool versions. Include board orientation, player color and engine settings for gameplay problems. A synthetic FEN or short PGN without player metadata helps reproduce chess errors.

Keep private games, databases, player identifiers, API keys and unredacted logs out of issues. For sensitive security reports, contact the maintainer privately before sharing details. Use the [proposal template](.github/ISSUE_TEMPLATE/proposal.md) for changes to behavior or scope.

## Make a change

1. Confirm scope with the maintainer. Work on one change in a topic branch from a clean checkout.
2. Follow [setup](docs/development/setup.md). Install with frozen lockfiles. Keep services on loopback and exercise profile changes with a temporary database.
3. Add a failing regression case for a bug. Prefer deterministic positions, fake provider transports and seeded inputs. Preserve strict TypeScript and annotated Python. Keep chess rules, browser state, engine work, adaptation and HTTP transport separate.
4. Document algorithm parameters and measured effects. Distinguish synthetic simulations from observed human play. Check dependency provenance and [licenses](docs/release/licenses.md). Include intentional manifest and lockfile updates together.
5. Run the [verification suite](docs/development/testing.md). For UI changes, check keyboard, mobile layout, both themes and recovery. For schema changes, test migration on an isolated copy and describe rollback risks.
6. Update relevant guides and the unreleased changelog. Use the [pull request template](.github/pull_request_template.md) to report scope, commands, results and remaining limits. Include sanitized screenshots when useful.

Run `git diff --check` and inspect changed files before submission. Keep generated engines, local environments, raw datasets, training runs and personal exports outside the change. CI checks the code. Deployment and release decisions stay with the owner.
