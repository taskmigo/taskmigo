# Changelog fragments

Run `mise exec -- pnpm run repo changelog new` from the repository root and commit the generated YAML fragment with the corresponding change. Describe the behavior or engineering improvement and why it matters to the reader; include migration guidance for breaking changes. Agents may use the CLI with `--interactive=false --kind <kind> --body <description>`. Review the content in the PR.

Fragments are append-only after integration into a base branch. Prepare Release renders all unpublished fragments since the previous release tag, so previous releases are not included again. The dedicated Release PR commits the cumulative notes without a redundant new fragment. Do not run a repository-wide batch or merge, remove historical fragments, or change VERSION through Changie. See the [versioning guide](../docs/engineering/standards/versioning.md).
