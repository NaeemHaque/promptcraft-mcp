# promptcraft-mcp

Structured prompt workflow MCP server and CLI for any project. Drop it into a WordPress plugin, SaaS app, theme, or any codebase — get a disciplined engineer → reviewer → tester chain with quality gates enforced in code.

## What It Does

1. **`/promptcraft`** skill in Claude Code gathers task context (type, area, goal, criteria)
2. Verifies codebase for collisions (routes, hooks, cross-repo)
3. Generates a structured prompt with pre/post checks
4. Enforces an **engineer → reviewer → tester** chain with max cycle limits
5. Persists learnings to cross-project memory

## Install

```bash
npm install -g promptcraft-mcp
```

Or use directly:

```bash
npx promptcraft init
```

## Quick Start

```bash
# 1. Initialize in your project
npx promptcraft init

# 2. MCP server is auto-registered in .claude/settings.json

# 3. In Claude Code, use the skill:
/promptcraft
```

## CLI Commands

### `promptcraft init`

Interactive wizard that:
- Detects project type (WordPress plugin/theme or generic)
- Generates `.promptcraft/config.yml` with sensible defaults
- Writes agent definitions to `.claude/agents/`
- Writes skill stub to `.claude/skills/promptcraft/`
- Registers MCP server in `.claude/settings.json`

### `promptcraft update`

Regenerates agent and skill files from the latest templates. Preserves your config. Asks before overwriting existing files.

### `promptcraft validate`

Validates `.promptcraft/config.yml` against the schema. Prints errors with field paths on failure.

## Config Reference

`.promptcraft/config.yml`:

```yaml
version: "1"
name: "MyProject"
type: wordpress-plugin    # wordpress-plugin | wordpress-theme | generic

repos:
  - name: base
    path: .
  - name: pro             # optional — for multi-repo projects
    path: ../my-project-pro

agents:
  engineer: promptcraft-engineer
  reviewer: promptcraft-reviewer
  tester: promptcraft-tester

areas:
  - id: rest-api
    label: "REST API"
  - id: frontend
    label: "Frontend"

task_types: [feature, fix, review, design]

verify:
  routes: app/Http/Routes/api.php   # file to scan for route collisions
  hooks: app/Hooks/actions.php      # file to check handler order

chain:
  max_cycles: 3                     # max engineer↔reviewer loops before abort

branch_patterns:
  feature: "feat/{slug}"
  fix: "fix/{slug}"
  design: "improve/{slug}"
```

## MCP Tools

| Tool | Purpose |
|---|---|
| `get_project_config` | Read and validate `.promptcraft/config.yml` |
| `gather_inputs` | TUI form or AskUserQuestion fallback for task inputs |
| `verify_codebase` | Check for route/hook collisions and cross-repo flags |
| `generate_prompt` | Format structured prompt from gathered inputs |
| `track_chain_state` | Write cycle/phase/result to state file |
| `get_next_step` | Determine next agent/action from chain state |
| `list_agents` | Return agent roster with existence check |
| `list_areas` | Return area list from config |
| `get_project_memory` | Read cross-project memory |
| `update_project_memory` | Append learnings to global memory |

## Chain Enforcement

The state machine enforces quality gates:

```
          ┌─────────────────────────────────┐
          │                                 │
          v                                 │
    ┌──────────┐    ┌──────────┐    ┌───────┴──┐
    │ Engineer │───>│ Reviewer │───>│ Engineer │  (fail, cycle < max)
    └──────────┘    └──────────┘    └──────────┘
                         │
                         │ pass
                         v
                    ┌──────────┐
                    │  Tester  │
                    └──────────┘
                         │
                         │ pass
                         v
                      [ Done ]

    fail + max cycles reached → [ Abort ]
```

State persists to `.promptcraft/chain-state.json` so chains survive across sessions.

## Project Types

### wordpress-plugin
- Areas: REST API, admin, hooks, database, integrations, frontend
- Verify: route file + hook file scanning
- Agents: PHP MVC, Vue Options API, Element Plus patterns

### wordpress-theme
- Areas: templates, styles, blocks, customizer, WooCommerce
- Verify: functions.php scanning
- Agents: template hierarchy, Gutenberg blocks, CSS/SCSS

### generic
- Areas: backend, frontend, API, tests
- No verify files by default
- Agents: language-agnostic patterns

## Global Memory

Learnings persist to `~/.promptcraft/memory/{project-name}.md` across sessions and projects. Use `get_project_memory` to recall and `update_project_memory` to save.

## TUI

When running inside Claude Code, the skill opens an interactive terminal form via `/dev/tty` (bypasses MCP stdio pipe). On Windows or in CI where `/dev/tty` is unavailable, it falls back to returning field descriptions for `AskUserQuestion`.

## Manual MCP Registration

If `init` didn't register it, add to `.claude/settings.json`:

```json
{
  "mcpServers": {
    "promptcraft-mcp": {
      "command": "npx",
      "args": ["promptcraft-mcp", "--mcp"]
    }
  }
}
```

## Contributing

- JavaScript ESM (Node.js 18+), no build step
- `src/` is published directly — no compilation
- Run `node --check src/index.js` to verify syntax
- PRs welcome

## License

MIT
