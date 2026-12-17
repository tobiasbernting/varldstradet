#!/usr/bin/env bash
set -euo pipefail

# The lightweight CI job still checks README image links, including files in these directories.
git diff --no-ext-diff --quiet --no-renames "$1" "$2" -- . \
  ':(exclude)gameplay-review/**' \
  ':(exclude)plans/**' \
  ':(exclude)README.md' \
  ':(exclude)CONTRIBUTING.md' \
  ':(exclude)DESIGN.md' \
  ':(exclude)GAMEPLAY-MAP.md' \
  ':(exclude)PLAN.md'
