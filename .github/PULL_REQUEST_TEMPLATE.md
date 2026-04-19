<!--
Thanks for contributing! A quick checklist to keep the library
publishable on every merge.
-->

## Summary

<!-- 1–3 lines on what this PR changes and why. -->

## Checklist

- [ ] Every new or changed event has a fixture under `test/fixtures/synthetic/`
      AND a `vitest` test under `test/differs/` (or `test/core/`).
- [ ] `bun run build` passes (ESM + CJS + declarations emit cleanly).
- [ ] `bun run test` passes locally.
- [ ] No new unused `DiffOptions` fields or dead-code differ branches.
- [ ] Docs updated if the public API changed: `README.md`, JSDoc on
      exports, and (if it's user-visible) a line in `CHANGELOG.md`.
- [ ] No breaking changes, OR the PR is explicitly scoped for the next
      major version.

## Type of change

- [ ] Bug fix (non-breaking change which fixes an issue)
- [ ] New feature (non-breaking change which adds functionality)
- [ ] Breaking change (fix or feature that changes existing behavior)
- [ ] Docs / tooling only

## Notes for reviewers

<!-- Anything that needs a closer look, or context not captured in the
commits. -->
