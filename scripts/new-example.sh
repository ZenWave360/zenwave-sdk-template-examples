#!/usr/bin/env bash
# Create the skeleton of a new template example. Usage: scripts/new-example.sh <name> [section]
#   template-sets/<name>/   manifest, templates, README.md, ARCHITECTURE.md
#   _base-projects/<name>/  the hand-written reference app the templates are extracted from (temporary)
# Add a recipe for <name> to scripts/test.sh (archetype, generation, build) once the set generates something.
set -euo pipefail
cd "$(dirname "$0")/.."

name="${1:?usage: scripts/new-example.sh <name> [section]}"
section="${2:-backend-$name}"
[[ "$name" =~ ^[a-z0-9][a-z0-9-]*$ ]] || { echo "name must be kebab-case: $name" >&2; exit 1; }
set_dir="template-sets/$name"; base_dir="_base-projects/$name"
[[ -e "$set_dir" || -e "$base_dir" ]] && { echo "already exists: $name" >&2; exit 1; }

mkdir -p "$set_dir/templates" "$base_dir/docs"

cat > "$set_dir/zenwave-templates.yml" <<YAML
name: $section
description: TODO one line describing the generated stack.
requires:
  zenwave-sdk: '>=2.11'
generators:
  $section:
    plugin: io.zenwave360.sdk.plugins.ZdlProjectPlugin   # no base templates
    templates: []
YAML

cat > "$base_dir/docs/BRIEF.md" <<MD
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

cat > "$set_dir/README.md" <<MD
# $name

ZenWave SDK template set that generates TODO from a ZDL model. Architecture: [ARCHITECTURE.md](ARCHITECTURE.md).

\`\`\`bash
jbang zw -p TemplateSetCheck 'templates=template-sets/$name#$section'   # static check
scripts/test.sh $name <model>                                           # generate on an archetype, build, test
\`\`\`
MD

cat > "$set_dir/ARCHITECTURE.md" <<MD
# $name: architecture

## Stack
## Layout
## How it works
## Generated, runtime, extension points
## Template inventory
## Decisions
## Limits
MD

echo "created $set_dir/ and $base_dir/ (section $section). Next: fill $base_dir/docs/BRIEF.md and give NEW-EXAMPLE.md to an agent."
