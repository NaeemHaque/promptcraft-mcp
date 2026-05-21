import { resolve } from 'node:path';
import { readConfig } from '../../utils/storage.js';
import { validateConfig } from '../../config/schema.js';

/**
 * Load and validate config from repo_path. Shared by all tools.
 * @param {string} [repoPath]
 * @returns {Promise<{ config: object, projectRoot: string }>}
 * @throws {Error} if config not found or invalid
 */
export async function loadConfig(repoPath) {
  const projectRoot = resolve(repoPath || process.cwd());
  const raw = await readConfig(projectRoot);

  if (!raw) {
    throw new Error(`No .promptcraft/config.yml found in ${projectRoot}`);
  }

  const result = validateConfig(raw);
  if (!result.success) {
    const msgs = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Config invalid: ${msgs}`);
  }

  return { config: result.data, projectRoot };
}
