import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFile, writeFile } from 'node:fs/promises';
import * as p from '@clack/prompts';
import { readConfig, ensureDir, exists } from '../../utils/storage.js';
import { validateConfig } from '../../config/schema.js';

/**
 * Regenerate agent/skill files from latest templates.
 * Preserves config.yml — never touches it.
 * @param {object} opts - Commander options
 */
export async function runUpdate(opts) {
  const projectRoot = resolve(opts?.path || process.cwd());
  const raw = await readConfig(projectRoot);

  if (!raw) {
    console.error('\x1b[31mNo .promptcraft/config.yml found. Run `promptcraft init` first.\x1b[0m');
    process.exit(1);
  }

  const result = validateConfig(raw);
  if (!result.success) {
    console.error('\x1b[31mConfig invalid. Run `promptcraft validate` to see errors.\x1b[0m');
    process.exit(1);
  }

  const config = result.data;
  const templateDir = getTemplateDir(config.type);

  p.intro('promptcraft update');

  const written = [];
  const skipped = [];

  // Update agent files
  const agentsDir = join(projectRoot, '.claude', 'agents');
  await ensureDir(agentsDir);

  for (const [role, name] of Object.entries(config.agents)) {
    if (!name) continue;
    const destPath = join(agentsDir, `${name}.md`);
    const srcPath = join(templateDir, 'agents', `promptcraft-${role}.md`);

    let templateContent;
    try {
      templateContent = await readFile(srcPath, 'utf8');
    } catch {
      skipped.push(`${name}.md (no template for role: ${role})`);
      continue;
    }

    if (await exists(destPath)) {
      const overwrite = await p.confirm({
        message: `Overwrite ${name}.md?`,
        initialValue: false,
      });
      if (p.isCancel(overwrite) || !overwrite) {
        skipped.push(`${name}.md (kept existing)`);
        continue;
      }
    }

    await writeFile(destPath, templateContent, 'utf8');
    written.push(`${name}.md`);
  }

  // Update skill stub
  const skillDir = join(projectRoot, '.claude', 'skills', 'promptcraft');
  await ensureDir(skillDir);
  const skillDest = join(skillDir, 'SKILL.md');
  const skillSrc = join(templateDir, 'skills', 'promptcraft', 'SKILL.md');

  let skillContent;
  try {
    skillContent = await readFile(skillSrc, 'utf8');
  } catch {
    skillContent = null;
  }

  if (skillContent) {
    if (await exists(skillDest)) {
      const overwrite = await p.confirm({
        message: 'Overwrite skills/promptcraft/SKILL.md?',
        initialValue: false,
      });
      if (!p.isCancel(overwrite) && overwrite) {
        await writeFile(skillDest, skillContent, 'utf8');
        written.push('skills/promptcraft/SKILL.md');
      } else {
        skipped.push('skills/promptcraft/SKILL.md (kept existing)');
      }
    } else {
      await writeFile(skillDest, skillContent, 'utf8');
      written.push('skills/promptcraft/SKILL.md');
    }
  }

  // Summary
  console.log('');
  if (written.length) {
    console.log(`\x1b[32mWritten:\x1b[0m ${written.join(', ')}`);
  }
  if (skipped.length) {
    console.log(`\x1b[33mSkipped:\x1b[0m ${skipped.join(', ')}`);
  }

  p.outro('Update complete.');
}

/**
 * Resolve template directory for a project type.
 * @param {string} type
 * @returns {string}
 */
function getTemplateDir(type) {
  const __dirname = dirname(fileURLToPath(import.meta.url));
  return join(__dirname, '..', '..', 'templates', type);
}
