import { resolve } from 'node:path';
import { readConfig } from '../../utils/storage.js';
import { validateConfig } from '../../config/schema.js';

/**
 * Validate .promptcraft/config.yml against the Zod schema.
 * @param {object} opts - Commander options
 */
export async function runValidate(opts) {
  const projectRoot = resolve(opts?.path || process.cwd());
  const raw = await readConfig(projectRoot);

  if (!raw) {
    console.error(`\x1b[31mNo .promptcraft/config.yml found in ${projectRoot}\x1b[0m`);
    process.exit(1);
  }

  const result = validateConfig(raw);

  if (!result.success) {
    console.error('\x1b[31mConfig validation failed:\x1b[0m\n');
    for (const issue of result.error.issues) {
      const path = issue.path.length ? issue.path.join('.') : '(root)';
      console.error(`  \x1b[33m${path}\x1b[0m: ${issue.message}`);
    }
    console.error('');
    process.exit(1);
  }

  const config = result.data;
  console.log('\x1b[32mConfig valid.\x1b[0m\n');
  console.log(`  Name:    ${config.name}`);
  console.log(`  Type:    ${config.type}`);
  console.log(`  Areas:   ${config.areas.length}`);
  console.log(`  Agents:  ${Object.values(config.agents).filter(Boolean).join(', ')}`);
  console.log(`  Repos:   ${config.repos.map((r) => r.name).join(', ')}`);
  console.log(`  Chain:   max ${config.chain.max_cycles} cycles`);
  console.log('');
}
