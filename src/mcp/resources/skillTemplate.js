import { readFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const TEMPLATES_DIR = join(__dirname, '..', '..', 'templates');

const SKILL_CONTENT = `# promptcraft — Universal Structured Prompt Scaffolder

This skill gathers task context interactively, verifies the codebase, and outputs a complete structured prompt ready for the correct agent.

## Workflow

### Step 1 — Load Config

Call the \`get_project_config\` tool to read \`.promptcraft/config.yml\`.

If no config found, tell the user to run \`npx promptcraft init\` first.

### Step 2 — Gather Inputs

Call the \`gather_inputs\` tool with the loaded config.

If TUI is available, an interactive terminal form will open. The user selects:
1. **Task type** — feature, fix, review, or design
2. **Repo scope** — which repo(s) this task touches (only if multi-repo)
3. **Area** — one or more project areas from the config
4. **Goal** — free text describing what to accomplish
5. **Context references** — related files, PRs, or docs (optional)
6. **Acceptance criteria** — manual entry or auto-generate from goal

If TUI is not available (Windows, CI, piped stdin), the tool returns a fallback message. Use AskUserQuestion to gather the same 6 fields manually.

### Step 3 — Verify Codebase

Call the \`verify_codebase\` tool with config and gathered inputs.

This checks:
- Route file for naming collisions with the task goal
- Hook file for related registrations
- Multi-repo flag if paired PRs may be needed

Review any warnings before proceeding.

### Step 4 — Generate Prompt

Call the \`generate_prompt\` tool with config, inputs, and verify results.

This outputs a complete structured prompt block with:
- Task type and area
- Goal statement
- Branch name (from config patterns)
- Pre-checks (branch created, collisions checked)
- Acceptance criteria
- Post-checks (reviewer pass, tests pass, PR written)
- Agent to invoke

### Step 5 — Initialize Chain State

Call the \`track_chain_state\` tool to begin tracking:
\`\`\`json
{ "phase": "engineer", "cycle": 1, "result": "pass", "task_id": "auto-generated" }
\`\`\`

### Step 6 — Hand Off to Agent

Invoke the engineer agent specified in the generated prompt. Pass the full prompt block as context.

## Chain Enforcement

After the engineer completes work:

1. Invoke the **reviewer** agent
2. Call \`track_chain_state\` with the review result (\`pass\` or \`fail\`)
3. Call \`get_next_step\` to determine what happens next:
   - **pass** → invoke tester
   - **fail + cycles remaining** → send back to engineer with findings
   - **fail + max cycles reached** → abort with summary
   - **test pass** → done — proceed to PR

The chain enforces quality gates. Max cycles default to 3 (configurable in config.yml).

## Memory

After completing a task chain, call \`update_project_memory\` with key learnings:
- Patterns discovered
- Gotchas encountered
- Decisions made and why

This persists to \`~/.promptcraft/memory/\` and is available across sessions via \`get_project_memory\`.
`;

/**
 * Handle resource read for promptcraft:// URIs.
 * @param {string} uri
 * @returns {Promise<string>}
 */
export async function handleResourceRead(uri) {
  // promptcraft://skill/promptcraft
  if (uri === 'promptcraft://skill/promptcraft') {
    return SKILL_CONTENT;
  }

  // promptcraft://templates/{type}
  const templateMatch = uri.match(/^promptcraft:\/\/templates\/(.+)$/);
  if (templateMatch) {
    const type = templateMatch[1];
    const validTypes = ['wordpress-plugin', 'wordpress-theme', 'generic'];

    if (!validTypes.includes(type)) {
      throw new Error(`Unknown template type: ${type}. Valid: ${validTypes.join(', ')}`);
    }

    return await getTemplateContent(type);
  }

  throw new Error(`Unknown resource URI: ${uri}`);
}

/**
 * Return template file listing and contents for a project type.
 * @param {string} type
 * @returns {Promise<string>}
 */
async function getTemplateContent(type) {
  const templateDir = join(TEMPLATES_DIR, type);
  const files = [];

  async function walk(dir, prefix) {
    const { readdir } = await import('node:fs/promises');
    try {
      const entries = await readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;
        if (entry.isDirectory()) {
          await walk(join(dir, entry.name), relPath);
        } else {
          try {
            const content = await readFile(join(dir, entry.name), 'utf8');
            files.push({ path: relPath, content });
          } catch {
            files.push({ path: relPath, content: '(unreadable)' });
          }
        }
      }
    } catch {
      // directory may not exist yet
    }
  }

  await walk(templateDir, '');

  if (files.length === 0) {
    return `# Template: ${type}\n\nNo template files found. Run \`npx promptcraft update\` after templates are available.`;
  }

  let output = `# Template: ${type}\n\n`;
  for (const file of files) {
    output += `## ${file.path}\n\n\`\`\`\n${file.content}\n\`\`\`\n\n`;
  }

  return output;
}
