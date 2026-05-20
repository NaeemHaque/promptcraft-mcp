# working-steps.md — Commit-by-Commit Implementation

Each commit is atomic and leaves the repo in a working state. Work top to bottom.

---

## Commit 1 — Repo scaffold + package.json

**Goal:** Bare repo, npm metadata, git init, .gitignore.

Files:
- `package.json`
- `.gitignore`
- `.npmignore`

```bash
git init
git add package.json .gitignore .npmignore
git commit -m "Init repo with package.json and ignore files"
```

`package.json` shape:
```json
{
  "name": "promptcraft-mcp",
  "version": "0.1.0",
  "description": "Structured prompt workflow MCP server and CLI for any project",
  "type": "module",
  "license": "MIT",
  "engines": { "node": ">=18" },
  "bin": {
    "promptcraft": "./src/index.js",
    "promptcraft-mcp": "./src/index.js"
  },
  "files": ["src/", "README.md"],
  "dependencies": {
    "@modelcontextprotocol/sdk": "latest",
    "@clack/prompts": "^0.7",
    "zod": "^3",
    "js-yaml": "^4",
    "commander": "^12"
  }
}
```

`.gitignore`: `node_modules/`, `.DS_Store`, `*.log`, `.promptcraft/chain-state.json`

`.npmignore`: `plan.md`, `working-steps.md`, `.github/`, `*.test.js`

---

## Commit 2 — Config schema + defaults

**Goal:** Zod schema for config.yml and per-type defaults. No I/O yet.

Files:
- `src/config/schema.js`
- `src/config/defaults.js`

`src/config/schema.js` — export `configSchema` (Zod) + `validateConfig(obj)`:
```js
import { z } from 'zod';

const repoSchema = z.object({ name: z.string(), path: z.string() });
const agentMapSchema = z.object({
  engineer: z.string(),
  reviewer: z.string(),
  tester: z.string().optional(),
});
const areaSchema = z.object({ id: z.string(), label: z.string() });

export const configSchema = z.object({
  version: z.literal('1'),
  name: z.string(),
  type: z.enum(['wordpress-plugin', 'wordpress-theme', 'generic']),
  repos: z.array(repoSchema).min(1),
  agents: agentMapSchema,
  areas: z.array(areaSchema),
  task_types: z.array(z.string()).default(['feature', 'fix', 'review', 'design']),
  verify: z.object({
    routes: z.string().nullable().optional(),
    hooks: z.string().nullable().optional(),
  }).optional(),
  chain: z.object({ max_cycles: z.number().int().min(1).default(3) }).default({}),
  branch_patterns: z.record(z.string()).optional(),
});

export function validateConfig(obj) {
  return configSchema.safeParse(obj);
}
```

`src/config/defaults.js` — export `getDefaults(type)`:
- `wordpress-plugin`: areas = rest-api, portal, membership-lifecycle, email, integrations, database, checkout; verify.routes + verify.hooks
- `wordpress-theme`: areas = templates, styles, blocks, customizer, woocommerce; verify.hooks = functions.php
- `generic`: areas = backend, frontend, api, tests; verify = null

```bash
git add src/config/
git commit -m "Add config schema (Zod) and per-type defaults"
```

---

## Commit 3 — Storage utilities

**Goal:** File I/O helpers for project-local `.promptcraft/` and global `~/.promptcraft/`.

Files:
- `src/utils/storage.js`
- `src/utils/globalStorage.js`

`src/utils/storage.js` exports:
```js
export function getProjectRoot(startPath)    // walk up dirs until .promptcraft/ found, or use startPath
export async function readConfig(projectRoot)      // read + parse .promptcraft/config.yml
export async function writeConfig(projectRoot, data)
export async function readChainState(projectRoot)  // .promptcraft/chain-state.json → object or null
export async function writeChainState(projectRoot, state)
export async function ensureDir(dirPath)           // mkdir -p
```

Use `node:fs/promises`, `node:path`, `node:os`. Use `js-yaml` for YAML parse/stringify.

`src/utils/globalStorage.js` exports:
```js
export function getGlobalDir()                      // path.join(os.homedir(), '.promptcraft')
export async function ensureGlobalDir()
export async function readMemory(projectName)       // ~/.promptcraft/memory/{projectName}.md → string or ''
export async function appendMemory(projectName, entry)  // append dated markdown block
```

```bash
git add src/utils/
git commit -m "Add project-local and global storage utilities"
```

---

## Commit 4 — File detection utility

**Goal:** Heuristics to detect existing `.claude/` structure and project type.

Files:
- `src/utils/fileDetect.js`

Exports:
```js
export async function detectClaudeDir(projectRoot)      // bool — .claude/ exists
export async function detectAgentsDir(projectRoot)      // bool — .claude/agents/ exists
export async function detectSettingsJson(projectRoot)   // bool — .claude/settings.json exists
export async function detectExistingConfig(projectRoot) // bool — .promptcraft/config.yml exists
export async function detectProjectType(projectRoot)    // 'wordpress-plugin'|'wordpress-theme'|'generic'
// detectProjectType heuristic:
//   composer.json + style.css in root → wordpress-theme
//   composer.json + (plugin header in main .php) → wordpress-plugin
//   otherwise → generic
```

```bash
git add src/utils/fileDetect.js
git commit -m "Add file detection utility for .claude/ structure and project type"
```

---

## Commit 5 — MCP server bootstrap (no tools yet)

**Goal:** MCP server starts, responds to `initialize` and `tools/list` (empty). Proves SDK wiring works.

Files:
- `src/mcp/server.js`
- `src/index.js`

`src/index.js`:
```js
#!/usr/bin/env node
// If --mcp flag OR stdin is not a TTY → MCP mode
// Otherwise → CLI mode (placeholder for now)
const isMcp = process.argv.includes('--mcp') || !process.stdin.isTTY;
if (isMcp) {
  const { startServer } = await import('./mcp/server.js');
  await startServer();
} else {
  const { startCli } = await import('./cli/index.js');
  await startCli();
}
```

`src/mcp/server.js` — creates `Server`, registers 0 tools (stubs to be filled in later commits), connects via `StdioServerTransport`. Export `startServer()`.

Verify: `node src/index.js --mcp` starts without crashing (exits cleanly if no stdin pipe).

```bash
chmod +x src/index.js
git add src/index.js src/mcp/server.js
git commit -m "Add MCP server bootstrap with StdioServerTransport"
```

---

## Commit 6 — Core config tools: get_project_config, list_agents, list_areas

**Goal:** Three read-only config tools working end to end.

Files:
- `src/mcp/tools/getProjectConfig.js`
- `src/mcp/tools/listAgents.js`
- `src/mcp/tools/listAreas.js`

Update `src/mcp/server.js` to register these three tools.

`getProjectConfig`:
- Input: `{ repo_path?: string }` (defaults to `process.cwd()`)
- Reads + validates `.promptcraft/config.yml`
- Returns parsed config object or `{ error: string }`

`listAgents`:
- Input: `{ config: object }`
- Returns: `[{ id, label, file_path, exists }]`
- Checks if `.claude/agents/{agentName}.md` exists in `config.repos[0].path`

`listAreas`:
- Input: `{ config: object }`
- Returns: `config.areas` array as-is

```bash
git add src/mcp/tools/getProjectConfig.js src/mcp/tools/listAgents.js src/mcp/tools/listAreas.js
git commit -m "Add get_project_config, list_agents, list_areas MCP tools"
```

---

## Commit 7 — Chain state machine: track_chain_state + get_next_step

**Goal:** Full engineer ↔ reviewer loop logic in code. State persists to disk.

Files:
- `src/mcp/tools/trackChainState.js`
- `src/mcp/tools/getNextStep.js`

`trackChainState`:
- Input: `{ phase, cycle, result, findings?, task_id?, repo_path? }`
- Reads existing state (or creates fresh), updates fields, writes to `.promptcraft/chain-state.json`
- `updated_at` always refreshed; `started_at` set only on first write
- `agents_invoked` array appended (not replaced)

`getNextStep`:
- Input: `{ repo_path? }`
- Reads `.promptcraft/chain-state.json`
- Decision logic:
  ```
  if phase == 'test' && result == 'pass'  → { agent: null, action: 'done' }
  if result == 'pass'                      → { agent: 'tester', action: 'run' }
  if cycle < max_cycles && result == 'fail'→ { agent: 'engineer', action: 'fix', cycle: cycle+1 }
  if cycle >= max_cycles && result == 'fail'→ { agent: null, action: 'abort', reason: 'Max cycles reached' }
  ```
- Returns `{ agent, action, reason?, cycle, phase }`

Update `src/mcp/server.js` to register both tools.

```bash
git add src/mcp/tools/trackChainState.js src/mcp/tools/getNextStep.js
git commit -m "Add chain state machine: track_chain_state and get_next_step"
```

---

## Commit 8 — Verify codebase tool

**Goal:** Grep-based route/hook collision detection against project files.

Files:
- `src/mcp/tools/verifyCodebase.js`

`verifyCodebase`:
- Input: `{ config: object, inputs: { task_type, area, goal } }`
- Reads `config.verify.routes` and `config.verify.hooks` (optional file paths)
- For routes file: search for any existing route prefix that might collide with task goal
- For hooks file: check handler registration order concerns
- For multi-repo configs: note if task touches Pro hooks (flag as `cross_repo: true`)
- Returns: `VerifyResult[]` where each is `{ type: 'route'|'hook'|'cross_repo'|'info', message, severity: 'warn'|'info' }`
- Non-fatal — always returns results array (empty = clean)

Update `src/mcp/server.js` to register tool.

```bash
git add src/mcp/tools/verifyCodebase.js
git commit -m "Add verify_codebase tool with route/hook collision detection"
```

---

## Commit 9 — Generate prompt tool

**Goal:** Format complete structured prompt block from gathered inputs.

Files:
- `src/mcp/tools/generatePrompt.js`

`generatePrompt`:
- Input: `{ config, inputs, verify_results }`
- `inputs` shape: `{ task_type, repo_scope, area, goal, context_refs, acceptance_criteria }`
- Outputs a formatted markdown string:

```markdown
## Task: {task_type} — {area}

**Goal:** {goal}

**Repo scope:** {repo_scope}

**Pre-checks:**
- [ ] Branch created: {branch_pattern}
- [ ] Existing route/hook collisions checked
{verify_warnings}

**Acceptance criteria:**
{criteria}

**Post-checks:**
- [ ] Reviewer pass (cycle {cycle}/{max_cycles})
- [ ] Tests pass
- [ ] PR description written

**Agent:** Invoke `{engineer_agent}` to implement.
```

Update `src/mcp/server.js` to register tool.

```bash
git add src/mcp/tools/generatePrompt.js
git commit -m "Add generate_prompt tool with structured output formatting"
```

---

## Commit 10 — Memory tools: get + update

**Goal:** Cross-project memory persisted to `~/.promptcraft/memory/`.

Files:
- `src/mcp/tools/getProjectMemory.js`
- `src/mcp/tools/updateProjectMemory.js`

`getProjectMemory`:
- Input: `{ project_name: string }`
- Returns contents of `~/.promptcraft/memory/{project_name}.md` or `''` if not found

`updateProjectMemory`:
- Input: `{ project_name: string, entry: string }`
- Appends to `~/.promptcraft/memory/{project_name}.md`:
  ```
  ---
  ## {ISO date}
  {entry}
  ```
- Creates file + dirs if needed

Update `src/mcp/server.js` to register both tools.

```bash
git add src/mcp/tools/getProjectMemory.js src/mcp/tools/updateProjectMemory.js
git commit -m "Add get_project_memory and update_project_memory tools"
```

---

## Commit 11 — MCP resource: promptcraft skill

**Goal:** `promptcraft://skill/promptcraft` serves the full generic skill markdown. Thin stub in project loads this — logic never goes stale.

Files:
- `src/mcp/resources/skillTemplate.js`

`skillTemplate.js` exports:
- `SKILL_CONTENT` — full markdown string for the generic promptcraft skill
- `getTemplateContent(type)` — returns template file listing for a project type
- Handler function for resource URIs: `promptcraft://skill/promptcraft` and `promptcraft://templates/{type}`

The skill content should be a complete, generic version of the promptcraft skill:
- Gathers: task type, repo scope, area, goal, context refs, acceptance criteria
- Calls MCP tools in order: `get_project_config` → `gather_inputs` → `verify_codebase` → `generate_prompt` → `track_chain_state`
- Explains chain enforcement logic
- References `get_next_step` for post-implementation routing

Update `src/mcp/server.js` to register resources.

```bash
git add src/mcp/resources/
git commit -m "Add MCP resource: promptcraft://skill/promptcraft skill content"
```

---

## Commit 12 — TUI gather via /dev/tty

**Goal:** `@clack/prompts` form that runs interactively even inside MCP stdio pipe.

Files:
- `src/tui/gather.js`

```js
// Attempt to open /dev/tty for interactive prompts bypassing MCP pipe
// If /dev/tty unavailable (Windows, CI) → return { tui_available: false }
// Prompts sequence:
//   1. select: task_type (from config.task_types)
//   2. select: repo_scope (only if config.repos.length > 1)
//   3. multiselect: area (from config.areas)
//   4. text: goal
//   5. select: context_refs ('Have reference files/PRs' | 'No references')
//   6. select: acceptance_criteria ('I will type them' | 'Auto-generate from goal')
//   7. [if manual criteria] text: acceptance_criteria
// Returns: TaskInputs object
```

Use `openSync('/dev/tty', 'r+')` for the TTY fd. Wire `@clack/prompts` to use it.

```bash
git add src/tui/
git commit -m "Add TUI gather via /dev/tty with @clack/prompts"
```

---

## Commit 13 — gather_inputs MCP tool (TUI + fallback)

**Goal:** Wire TUI into MCP tool. Return inputs object whether TUI ran or fell back.

Files:
- `src/mcp/tools/gatherInputs.js`

`gatherInputs`:
- Input: `{ config: object }`
- Attempt TUI via `src/tui/gather.js`
- If TUI unavailable → return `{ tui_available: false, message: 'Use AskUserQuestion to gather: task_type, area, goal, acceptance_criteria' }`
- If TUI succeeds → return `{ tui_available: true, inputs: TaskInputs }`

Update `src/mcp/server.js` to register tool.

```bash
git add src/mcp/tools/gatherInputs.js
git commit -m "Add gather_inputs tool with TUI + AskUserQuestion fallback"
```

---

## Commit 14 — Templates: wordpress-plugin

**Goal:** Complete template set for WordPress plugin projects.

Files:
- `src/templates/wordpress-plugin/config.yml`
- `src/templates/wordpress-plugin/agents/promptcraft-engineer.md`
- `src/templates/wordpress-plugin/agents/promptcraft-reviewer.md`
- `src/templates/wordpress-plugin/agents/promptcraft-tester.md`
- `src/templates/wordpress-plugin/skills/promptcraft/SKILL.md`

`config.yml` — filled default config with placeholder `name` and `type: wordpress-plugin`.

`agents/engineer.md` — template agent definition. Covers: PHP MVC patterns, REST endpoints, hooks, migrations, Vue admin, security review. Includes pre/post check placeholders.

`agents/reviewer.md` — template reviewer. Covers: 5 dimensions (security, conventions, architecture, performance, frontend), severity labeling (Critical/Important/Minor), pass/fail verdict format.

`agents/tester.md` — template tester. Covers: PHPUnit patterns, factory usage, running tests, reporting failures back to engineer.

`skills/promptcraft/SKILL.md` — thin stub:
```markdown
---
name: promptcraft
description: Universal structured prompt scaffolder. Loads full logic from MCP.
---

Before doing anything, load the full skill via MCP resource:

Resource: promptcraft://skill/promptcraft

Follow the loaded skill exactly. Do not proceed without loading.
```

```bash
git add src/templates/wordpress-plugin/
git commit -m "Add wordpress-plugin template: config, agents, skills"
```

---

## Commit 15 — Templates: wordpress-theme + generic

**Goal:** Remaining two template sets.

Files:
- `src/templates/wordpress-theme/config.yml`
- `src/templates/wordpress-theme/agents/promptcraft-engineer.md`
- `src/templates/wordpress-theme/agents/promptcraft-reviewer.md`
- `src/templates/wordpress-theme/agents/promptcraft-tester.md`
- `src/templates/wordpress-theme/skills/promptcraft/SKILL.md`
- `src/templates/generic/config.yml`
- `src/templates/generic/agents/promptcraft-engineer.md`
- `src/templates/generic/agents/promptcraft-reviewer.md`
- `src/templates/generic/agents/promptcraft-tester.md`
- `src/templates/generic/skills/promptcraft/SKILL.md`

WordPress theme template: adapt areas (templates, styles, blocks, customizer, woocommerce). Agents focus on `functions.php`, theme templates, Gutenberg blocks, CSS/SCSS.

Generic template: language-agnostic. Agents refer to "backend", "frontend", "API". No WordPress specifics.

Skill stub is identical across all three templates.

```bash
git add src/templates/wordpress-theme/ src/templates/generic/
git commit -m "Add wordpress-theme and generic templates"
```

---

## Commit 16 — CLI: validate command

**Goal:** `npx promptcraft validate` — parse and validate `.promptcraft/config.yml`.

Files:
- `src/cli/commands/validate.js`

```js
// Reads .promptcraft/config.yml from cwd (or --path flag)
// Runs validateConfig()
// On success: print green "Config valid" + summary (name, type, areas count, agents)
// On fail: print each ZodError with path + message
// Exit code 1 on failure
```

```bash
git add src/cli/commands/validate.js
git commit -m "Add CLI validate command with Zod error reporting"
```

---

## Commit 17 — CLI: update command

**Goal:** `npx promptcraft update` — regenerate agent/skill files from latest templates.

Files:
- `src/cli/commands/update.js`

```js
// Reads .promptcraft/config.yml to get project type + agent names
// For each template file (agents/*.md, skills/promptcraft/SKILL.md):
//   - If file doesn't exist → write it
//   - If exists → ask (via @clack/prompts confirm) before overwriting
// Preserves config.yml — never touches it
// Prints summary of written / skipped files
```

```bash
git add src/cli/commands/update.js
git commit -m "Add CLI update command to regenerate agent/skill files"
```

---

## Commit 18 — CLI: init wizard

**Goal:** `npx promptcraft init` — full interactive setup wizard.

Files:
- `src/cli/commands/init.js`

10-step flow:
1. Detect existing `.claude/` structure via `fileDetect.js`
2. Detect project type heuristic (show as default)
3. Ask: project name (text)
4. Ask: project type (select: wordpress-plugin / wordpress-theme / generic)
5. Generate defaults from `getDefaults(type)`
6. Show generated config preview — ask confirm or override sections
7. Write `.promptcraft/config.yml` (skip if exists + user says no)
8. Write `.claude/agents/` files from template (skip existing)
9. Write `.claude/skills/promptcraft/SKILL.md` (skip if exists)
10. Patch `.claude/settings.json` — add `mcpServers.promptcraft-mcp` entry
11. Print global `~/.claude/settings.json` snippet for Claude Code global config
12. Print next steps

`.claude/settings.json` MCP entry to inject:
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

```bash
git add src/cli/commands/init.js
git commit -m "Add CLI init wizard: 10-step project setup"
```

---

## Commit 19 — CLI entry point

**Goal:** Wire all commands under `commander`. Single entry for all CLI modes.

Files:
- `src/cli/index.js`

```js
import { Command } from 'commander';
import { runInit } from './commands/init.js';
import { runUpdate } from './commands/update.js';
import { runValidate } from './commands/validate.js';

export async function startCli() {
  const program = new Command();
  program
    .name('promptcraft')
    .description('Structured prompt workflow for any project')
    .version('0.1.0');

  program.command('init').description('Set up promptcraft in this project').action(runInit);
  program.command('update').description('Regenerate agent/skill files from latest templates').action(runUpdate);
  program.command('validate').description('Validate .promptcraft/config.yml').action(runValidate);

  program.parse(process.argv);
}
```

```bash
git add src/cli/index.js
git commit -m "Add CLI entry point with commander: init, update, validate"
```

---

## Commit 20 — README

**Goal:** User-facing documentation. Covers install, quick start, config reference, all tools, CLI commands, contributing.

Files:
- `README.md`

Sections:
1. What is promptcraft-mcp
2. Install: `npm install -g promptcraft-mcp` or `npx promptcraft init`
3. Quick start (3 steps: init → register MCP → use /promptcraft)
4. Config reference (all fields with descriptions)
5. MCP tools reference (table: name, input, output, purpose)
6. CLI commands (init, update, validate)
7. Project types (wordpress-plugin, wordpress-theme, generic)
8. Chain enforcement (state machine diagram in ASCII)
9. TUI + fallback behavior
10. Global memory
11. Contributing (JS ESM, no build step, PR guide)
12. License (MIT)

```bash
git add README.md
git commit -m "Add README with full usage docs, config reference, tool table"
```

---

## Commit 21 — GitHub Actions publish workflow

**Goal:** Auto-publish to npm on version tag push.

Files:
- `.github/workflows/publish.yml`

```yaml
name: Publish to npm
on:
  push:
    tags: ['v*']
jobs:
  publish:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          registry-url: 'https://registry.npmjs.org'
      - run: npm ci
      - run: npm publish
        env:
          NODE_AUTH_TOKEN: ${{ secrets.NPM_TOKEN }}
```

```bash
git add .github/
git commit -m "Add GitHub Actions workflow: publish to npm on version tag"
```

---

## Commit 22 — Install deps + smoke test

**Goal:** `npm install`, verify MCP server starts, verify CLI help works.

```bash
npm install

# Smoke test 1: MCP server
echo '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"test","version":"0"}}}' \
  | node src/index.js --mcp

# Smoke test 2: CLI help
node src/index.js --help
node src/index.js validate --help

# Smoke test 3: dry-run publish
npm publish --dry-run
```

Fix any issues found. Commit fixes individually with descriptive messages.

```bash
git add package-lock.json
git commit -m "Install dependencies (npm install)"
```

---

## Final verification checklist

Before tagging `v0.1.0`:

- [ ] `node src/index.js --mcp` → starts, `tools/list` returns 10 tools
- [ ] `node src/index.js init` in a temp dir → generates all files, no crash
- [ ] `node src/index.js validate` on valid config → passes
- [ ] `node src/index.js validate` on invalid config → shows errors, exits 1
- [ ] Chain state: write fail × 3 → `get_next_step` returns `action: abort`
- [ ] Chain state: write pass → `get_next_step` returns tester
- [ ] `npm publish --dry-run` → only `src/` and `README.md` in package
- [ ] `node --check` passes on all `src/**/*.js` files

```bash
git tag v0.1.0
git push origin main --tags
```
