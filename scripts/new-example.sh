#!/usr/bin/env bash
# Create the skeleton of a new template example. Usage: scripts/new-example.sh <name> [section]
set -euo pipefail
cd "$(dirname "$0")/.."

name="${1:?usage: scripts/new-example.sh <name> [section]}"
section="${2:-backend-$name}"
[[ "$name" =~ ^[a-z0-9][a-z0-9-]*$ ]] || { echo "name must be kebab-case: $name" >&2; exit 1; }
[[ -e "$name" ]] && { echo "already exists: $name" >&2; exit 1; }

mkdir -p "$name/template-set/templates" "$name/template-set/tests/default/expected" "$name/sample-project/docs"

cat > "$name/template-set/zenwave-templates.yml" <<YAML
name: $section
description: TODO one line describing the generated stack.
requires:
  zenwave-sdk: '>=2.11'
generators:
  $section:
    # no \`extends\`: nothing is inherited from the Java backend templates
    templates: []
YAML

cat > "$name/template-set/tests/default/options.yml" <<YAML
plugin: backend-application-default
YAML
touch "$name/template-set/tests/default/model.zdl"

cat > "$name/sample-project/docs/BRIEF.md" <<MD
# Brief: $name

Working notes, not documentation. See ../../../NEW-EXAMPLE.md for the process.

## Objective
## Source of truth
## Stack
| Concern | Choice |
|---|---|
## Scope
## Non-goals
## Definition of done
MD

cat > "$name/README.md" <<MD
# $name

ZenWave SDK template set that generates TODO from a ZDL model. Architecture: [ARCHITECTURE.md](ARCHITECTURE.md).

\`\`\`bash
cd template-set
jbang zw -p TemplateSetCheck 'templates=.#$section'              # static check
jbang zw -p TemplateSetCheck 'templates=.#$section' test=true    # snapshot tests
\`\`\`
MD

cat > "$name/ARCHITECTURE.md" <<MD
# $name: architecture

## Stack
## Layout
## How it works
## Generated, runtime, extension points
## Template inventory
## Decisions
## Limits
MD

echo "created $name/ (section $section). Next: fill sample-project/docs/BRIEF.md and give NEW-EXAMPLE.md to an agent."
