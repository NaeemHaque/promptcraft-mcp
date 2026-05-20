import { resolve, join, dirname } from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import * as p from '@clack/prompts';
import { writeConfig, ensureDir, exists } from '../../utils/storage.js';
import { getDefaults } from '../../config/defaults.js';
import {
  detectClaudeDir,
  detectExistingConfig,
  detectProjectType,
} from '../../utils/fileDetect.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Interactive project setup wizard.
 * @param {object} opts - Commander options
 */
export async function runInit(opts) {
  const projectRoot = resolve(opts?.path || process.cwd());

  p.intro('promptcraft init');

  // 1. Detect existing structure
  const hasClaudeDir = await detectClaudeDir(projectRoot);
  const hasConfig = await detectExistingConfig(projectRoot);

  if (hasClaudeDir) {
    p.log.info('Detected existing .claude/ directory.');
  }

  if (hasConfig) {
    const overwrite = await p.confirm({
      message: '.promptcraft/config.yml already exists. Overwrite?',
      initialValue: false,
    });
    if (p.isCancel(overwrite) || !overwrite) {
      p.log.info('Keeping existing config. Use `promptcraft update` to refresh agent files.');
      p.outro('Done.');
      return;
    }
  }

  // 2. Detect project type
  const detectedType = await detectProjectType(projectRoot);

  // 3. Project name
  const name = await p.text({
    message: 'Project name?',
    placeholder: 'MyProject',
    validate: (v) => (v.length < 1 ? 'Name is required' : undefined),
  });
  if (p.isCancel(name)) { p.cancel('Cancelled.'); return; }

  // 4. Project type
  const type = await p.select({
    message: 'Project type?',
    options: [
      { value: 'wordpress-plugin', label: 'WordPress Plugin' },
      { value: 'wordpress-theme', label: 'WordPress Theme' },
      { value: 'generic', label: 'Generic' },
    ],
    initialValue: detectedType,
  });
  if (p.isCancel(type)) { p.cancel('Cancelled.'); return; }

  // 5. Generate defaults
  const defaults = getDefaults(type);
  defaults.name = name;

  // 6. Multi-repo?
  const hasProRepo = await p.confirm({
    message: 'Does this project have a second repo (e.g. pro addon)?',
    initialValue: false,
  });

  if (!p.isCancel(hasProRepo) && hasProRepo) {
    const proPath = await p.text({
      message: 'Relative path to second repo?',
      placeholder: '../my-project-pro',
    });
    if (!p.isCancel(proPath) && proPath) {
      const proName = await p.text({
        message: 'Second repo name?',
        placeholder: 'pro',
      });
      defaults.repos.push({
        name: p.isCancel(proName) ? 'pro' : (proName || 'pro'),
        path: proPath,
      });
    }
  }

  // 7. Show config preview
  p.log.info('Generated config:');
  console.log('');
  console.log(`  name: ${defaults.name}`);
  console.log(`  type: ${defaults.type}`);
  console.log(`  repos: ${defaults.repos.map((r) => `${r.name} (${r.path})`).join(', ')}`);
  console.log(`  agents: ${Object.entries(defaults.agents).map(([k, v]) => `${k}=${v}`).join(', ')}`);
  console.log(`  areas: ${defaults.areas.map((a) => a.id).join(', ')}`);
  console.log(`  chain: max ${defaults.chain.max_cycles} cycles`);
  console.log('');

  const confirmConfig = await p.confirm({
    message: 'Write this config?',
    initialValue: true,
  });
  if (p.isCancel(confirmConfig) || !confirmConfig) {
    p.cancel('Cancelled.');
    return;
  }

  // 8. Write config
  await writeConfig(projectRoot, defaults);
  p.log.success('Wrote .promptcraft/config.yml');

  // 9. Write agent files (skip existing)
  const templateDir = join(__dirname, '..', '..', 'templates', type);
  const agentsDir = join(projectRoot, '.claude', 'agents');
  await ensureDir(agentsDir);

  for (const [role, agentName] of Object.entries(defaults.agents)) {
    if (!agentName) continue;
    const destPath = join(agentsDir, `${agentName}.md`);

    if (await exists(destPath)) {
      p.log.info(`Skipped ${agentName}.md (already exists)`);
      continue;
    }

    const srcPath = join(templateDir, 'agents', `promptcraft-${role}.md`);
    try {
      const content = await readFile(srcPath, 'utf8');
      await writeFile(destPath, content, 'utf8');
      p.log.success(`Wrote .claude/agents/${agentName}.md`);
    } catch {
      p.log.warn(`No template found for agent role: ${role}`);
    }
  }

  // 10. Write skill stub (skip if exists)
  const skillDir = join(projectRoot, '.claude', 'skills', 'promptcraft');
  await ensureDir(skillDir);
  const skillDest = join(skillDir, 'SKILL.md');

  if (await exists(skillDest)) {
    p.log.info('Skipped skills/promptcraft/SKILL.md (already exists)');
  } else {
    const skillSrc = join(templateDir, 'skills', 'promptcraft', 'SKILL.md');
    try {
      const content = await readFile(skillSrc, 'utf8');
      await writeFile(skillDest, content, 'utf8');
      p.log.success('Wrote .claude/skills/promptcraft/SKILL.md');
    } catch {
      // Write default stub if template missing
      const stub = [
        '---',
        'name: promptcraft',
        'description: Universal structured prompt scaffolder. Loads full logic from MCP.',
        '---',
        '',
        'Before doing anything, load the full skill via MCP resource:',
        '',
        'Resource: promptcraft://skill/promptcraft',
        '',
        'Follow the loaded skill exactly. Do not proceed without loading.',
        '',
      ].join('\n');
      await writeFile(skillDest, stub, 'utf8');
      p.log.success('Wrote .claude/skills/promptcraft/SKILL.md (default stub)');
    }
  }

  // 11. Patch .claude/settings.json
  const settingsPath = join(projectRoot, '.claude', 'settings.json');
  let settings = {};

  if (await exists(settingsPath)) {
    try {
      settings = JSON.parse(await readFile(settingsPath, 'utf8'));
    } catch {
      settings = {};
    }
  }

  if (!settings.mcpServers) settings.mcpServers = {};
  settings.mcpServers['promptcraft-mcp'] = {
    command: 'npx',
    args: ['promptcraft-mcp', '--mcp'],
  };

  await ensureDir(join(projectRoot, '.claude'));
  await writeFile(settingsPath, JSON.stringify(settings, null, 2) + '\n', 'utf8');
  p.log.success('Updated .claude/settings.json with MCP server entry');

  // 12. Print global config snippet
  console.log('');
  p.log.info('For global access, add to ~/.claude/settings.json:');
  console.log('');
  console.log('  {');
  console.log('    "mcpServers": {');
  console.log('      "promptcraft-mcp": {');
  console.log('        "command": "npx",');
  console.log('        "args": ["promptcraft-mcp", "--mcp"]');
  console.log('      }');
  console.log('    }');
  console.log('  }');
  console.log('');

  // 13. Next steps
  p.outro('Setup complete! Next steps:\n' +
    '  1. Review .promptcraft/config.yml and customize areas/agents\n' +
    '  2. Customize .claude/agents/*.md for your project\n' +
    '  3. Use /promptcraft in Claude Code to start a task');
}
