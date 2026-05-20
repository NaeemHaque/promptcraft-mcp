# promptcraft-mcp — Implementation Plan

## Context

FluentMembers has a powerful structured prompt workflow (prompt-task → engineer → reviewer → tester → PR) but it is hardcoded to that project. The goal is to extract this into a standalone, open-source MCP server + CLI that any developer can drop into any project (WordPress plugin, SaaS, theme, Laravel, Next.js, etc.) and get the same disciplined, chain-enforced workflow — with a real TUI instead of AskUserQuestion round-trips.

**Language: JavaScript (ESM) — no build step, no TypeScript, publish src/ directly.**

**Decisions locked in:**
- Open source, any project type
- `npx promptcraft init` wizard: type → defaults → show → override
- Init writes config + agents + skills, skips existing files
- Runtime: TUI via `/dev/tty` (`@clack/prompts`), falls back to AskUserQuestion
- Chain enforcement: generic skill (readable flow) + MCP state (code gates)
- Storage: `.promptcraft/` per-project, `~/.promptcraft/` global
- Language: **JavaScript ESM** (Node.js 18+, no build step)
- v1 templates: `wordpress-plugin`, `wordpress-theme`, `generic`
- MCP registration: init writes `.claude/settings.json` + prints global snippet
- Skill: thin stub in project → logic served from MCP resource

---

## Why JavaScript over TypeScript

- No build step — `node src/index.js` directly
- No `tsconfig.json`, no `tsup`, no compilation
- Simpler for open source contributors
- MCP SDK, `@clack/prompts`, `zod`, `js-yaml`, `commander` all work natively in JS ESM
- JSDoc comments provide IDE hints where needed
- Publish `src/` directly as the npm package

---

## Repository Structure

```
promptcraft-mcp/
├── src/
│   ├── index.js                        # Entry: MCP server OR CLI based on argv
│   ├── mcp/
│   │   ├── server.js                   # MCP server bootstrap
│   │   ├── tools/
│   │   │   ├── getProjectConfig.js     # Read .promptcraft/config.yml
│   │   │   ├── gatherInputs.js         # TUI + AskUserQuestion fallback
│   │   │   ├── verifyCodebase.js       # Run project-specific checks
│   │   │   ├── generatePrompt.js       # Format structured prompt output
│   │   │   ├── trackChainState.js      # Write cycle/phase/result to state file
│   │   │   ├── getNextStep.js          # Determine next agent from state
│   │   │   ├── getProjectMemory.js     # Read ~/.promptcraft/memory/{project}
│   │   │   └── updateProjectMemory.js  # Write learnings to global memory
│   │   └── resources/
│   │       └── skillTemplate.js        # Serve prompt-task skill content dynamically
│   ├── cli/
│   │   ├── index.js                    # CLI entry (init, update, validate)
│   │   └── commands/
│   │       ├── init.js                 # Interactive project setup wizard
│   │       ├── update.js               # Regenerate files from latest templates
│   │       └── validate.js             # Validate .promptcraft/config.yml
│   ├── tui/
│   │   └── gather.js                   # @clack/prompts TUI via /dev/tty
│   ├── templates/
│   │   ├── wordpress-plugin/
│   │   │   ├── config.yml              # Default config for WP plugins
│   │   │   ├── agents/
│   │   │   │   ├── promptcraft-engineer.md
│   │   │   │   ├── promptcraft-reviewer.md
│   │   │   │   └── promptcraft-tester.md
│   │   │   └── skills/
│   │   │       └── promptcraft/
│   │   │           └── SKILL.md
│   │   ├── wordpress-theme/
│   │   │   └── ... (same structure)
│   │   └── generic/
│   │       └── ... (same structure)
│   ├── config/
│   │   ├── schema.js                   # Zod schema for config.yml validation
│   │   └── defaults.js                 # Default values per project type
│   └── utils/
│       ├── fileDetect.js               # Detect existing .claude/ structure
│       ├── storage.js                  # Read/write .promptcraft/ state files
│       └── globalStorage.js            # Read/write ~/.promptcraft/ global store
├── package.json
├── .npmignore
├── plan.md
├── working-steps.md
└── README.md
```

---

## Config Schema (`.promptcraft/config.yml`)

```yaml
version: "1"
name: "FluentMembers"
type: wordpress-plugin          # wordpress-plugin | wordpress-theme | generic

repos:
  - name: base
    path: .
  - name: pro                   # optional — omit for single-repo
    path: ../fluent-members-pro

agents:
  engineer: promptcraft-engineer   # maps to .claude/agents/promptcraft-engineer.md
  reviewer: promptcraft-reviewer
  tester:   promptcraft-tester

areas:
  - id: rest-api
    label: "REST API + Admin Vue"
  - id: portal
    label: "Member Portal"
  - id: membership-lifecycle
    label: "Membership Lifecycle"

task_types: [feature, fix, review, design]

verify:
  routes: app/Http/Routes/api.php     # optional — file to scan for collisions
  hooks:  app/Hooks/actions.php       # optional — file to check handler order

chain:
  max_cycles: 3

branch_patterns:
  feature:  "feat/{slug}"
  fix:      "fix/{slug}"
  design:   "improve/{slug}"
```

---

## MCP Tools (10 total)

| Tool | Input | Output | Purpose |
|---|---|---|---|
| `get_project_config` | `repo_path` | `ProjectConfig` | Read + parse `.promptcraft/config.yml` |
| `gather_inputs` | `config` | `TaskInputs` | TUI or fallback — returns all gathered fields |
| `verify_codebase` | `config, inputs` | `VerifyResult[]` | Grep routes/hooks for collisions, flag Pro hooks |
| `generate_prompt` | `config, inputs, verify` | `string` | Format complete structured prompt block |
| `track_chain_state` | `phase, cycle, result` | `void` | Write state to `.promptcraft/chain-state.json` |
| `get_next_step` | — | `NextStep` | Read state → return `{ agent, action, reason }` |
| `list_agents` | `config` | `Agent[]` | Return agent roster from config |
| `list_areas` | `config` | `Area[]` | Return area list from config |
| `get_project_memory` | `project_name` | `string` | Read `~/.promptcraft/memory/{name}.md` |
| `update_project_memory` | `project_name, entry` | `void` | Append learnings to global memory |

---

## MCP Resources

| URI | Content | How used |
|---|---|---|
| `promptcraft://skill/promptcraft` | Full generic skill markdown | Stub skill loads this; Claude gets live content |
| `promptcraft://templates/{type}` | Template files for a project type | Used during `init` to show defaults |

---

## Chain State File (`.promptcraft/chain-state.json`)

```json
{
  "task_id": "feat-transactions-table-2024-01-15",
  "phase": "review",
  "cycle": 2,
  "max_cycles": 3,
  "last_result": "fail",
  "findings": { "critical": 1, "important": 2 },
  "agents_invoked": ["engineer", "reviewer", "engineer", "reviewer"],
  "started_at": "2024-01-15T10:30:00Z",
  "updated_at": "2024-01-15T10:45:00Z"
}
```

`get_next_step()` logic:
- `cycle < max_cycles && result == fail` → `{ agent: "engineer", action: "fix" }`
- `result == pass` → `{ agent: "tester", action: "run" }`
- `cycle >= max_cycles && result == fail` → `{ agent: null, action: "abort", reason: "Max cycles reached" }`
- `phase == test && result == pass` → `{ agent: null, action: "done" }`

---

## CLI Commands

### `npx promptcraft init`
```
1. Detect existing .claude/ structure
2. Ask: project name, type (arrow select via @clack/prompts)
3. Generate defaults from template for chosen type
4. Show generated config — confirm or override each section
5. Write .promptcraft/config.yml
6. Write .claude/agents/ (skip existing files)
7. Write .claude/skills/promptcraft/ stub (skip if exists)
8. Write MCP entry to .claude/settings.json
9. Print global ~/.claude/settings.json snippet
10. Print next steps
```

### `npx promptcraft update`
Regenerate agent/skill files from latest templates. Preserves config.yml. Asks before overwriting.

### `npx promptcraft validate`
Parse and validate `.promptcraft/config.yml` against Zod schema. Print errors with line numbers.

---

## Thin Stub Skill (written by init to `.claude/skills/promptcraft/SKILL.md`)

```markdown
---
name: promptcraft
description: Universal structured prompt scaffolder. Loads from MCP.
---

Load the full skill via MCP resource before doing anything:

Resource: promptcraft://skill/promptcraft

Follow the loaded skill exactly.
```

Actual logic lives in the MCP, updates with `npm update promptcraft-mcp`. No stale project files.

---

## TUI Implementation (`src/tui/gather.js`)

```js
import * as p from '@clack/prompts';
import { openSync, createReadStream, createWriteStream } from 'fs';

// /dev/tty bypasses MCP stdio pipe — allows interactive terminal UI
// Fallback: return { tui_available: false } if /dev/tty unavailable (Windows/CI)

export async function gatherInputs(config) {
  // select: task type
  // select: repo scope (only if config.repos.length > 1)
  // multiselect: area (options from config.areas)
  // text: goal
  // select: context (have references / none)
  // select: criteria (type / auto-generate)
  // Returns complete TaskInputs object
}
```

---

## Dependencies (`package.json`)

```json
{
  "name": "promptcraft-mcp",
  "version": "0.1.0",
  "type": "module",
  "license": "MIT",
  "bin": {
    "promptcraft": "./src/index.js",
    "promptcraft-mcp": "./src/index.js"
  },
  "dependencies": {
    "@modelcontextprotocol/sdk": "latest",
    "@clack/prompts": "^0.7",
    "zod": "^3",
    "js-yaml": "^4",
    "commander": "^12"
  }
}
```

No `devDependencies` for build — no build step needed.

---

## Build Phases

### Phase 1 — Foundation
Files: `package.json`, `src/index.js`, `src/mcp/server.js`, `src/config/schema.js`, `src/config/defaults.js`
Goal: MCP server starts, lists tools, reads config

### Phase 2 — Core Config Tools
Files: `src/mcp/tools/getProjectConfig.js`, `src/mcp/tools/listAgents.js`, `src/mcp/tools/listAreas.js`, `src/utils/storage.js`, `src/utils/globalStorage.js`
Goal: Config read/validate, agents + areas returned correctly

### Phase 3 — Verification + Prompt Generation
Files: `src/mcp/tools/verifyCodebase.js`, `src/mcp/tools/generatePrompt.js`
Goal: Route/hook collision detection, structured prompt output formatted

### Phase 4 — Chain State Machine
Files: `src/mcp/tools/trackChainState.js`, `src/mcp/tools/getNextStep.js`
Goal: Full engineer ↔ reviewer loop enforced in code, max cycles respected

### Phase 5 — MCP Resource (Skill)
Files: `src/mcp/resources/skillTemplate.js`
Goal: `promptcraft://skill/promptcraft` serves generic skill markdown dynamically

### Phase 6 — TUI + Gather
Files: `src/tui/gather.js`, `src/mcp/tools/gatherInputs.js`
Goal: Full `@clack/prompts` form via `/dev/tty`, fallback detection

### Phase 7 — Memory Tools
Files: `src/mcp/tools/getProjectMemory.js`, `src/mcp/tools/updateProjectMemory.js`
Goal: Cross-project memory read/write to `~/.promptcraft/`

### Phase 8 — CLI + Init Wizard
Files: `src/cli/index.js`, `src/cli/commands/init.js`, `src/cli/commands/update.js`, `src/cli/commands/validate.js`, `src/utils/fileDetect.js`
Goal: Full init wizard generates project files, detects existing .claude/ structure

### Phase 9 — Templates
Files: `src/templates/wordpress-plugin/**`, `src/templates/wordpress-theme/**`, `src/templates/generic/**`
Goal: All three project type templates complete with config, agents, skills

### Phase 10 — Distribution
Files: `.npmignore`, `README.md`, `.github/workflows/publish.yml`
Goal: `npm publish` works, GitHub Actions publishes on tag

---

## Verification Checklist

1. `node src/index.js --mcp` → MCP server starts, `tools/list` returns 10 tools
2. `node src/index.js init` → wizard runs, generates files in test project dir
3. Claude Code with MCP registered → `/promptcraft` → stub loads → MCP resource returns skill → TUI opens
4. Simulate: reviewer returns fail × 3 → `get_next_step` returns `action: abort`
5. Simulate: reviewer pass → `get_next_step` returns tester → tester pass → `action: done`
6. `node src/index.js validate` on valid config → passes; invalid → shows errors
7. `npm publish --dry-run` → package contents correct, no unwanted files
