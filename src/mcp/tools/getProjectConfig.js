import { resolve } from 'node:path';
import { readConfig } from '../../utils/storage.js';
import { validateConfig } from '../../config/schema.js';

/**
 * Read and validate .promptcraft/config.yml.
 * @param {{ repo_path?: string }} args
 * @returns {Promise<object>}
 */
export async function handler({ repo_path } = {}) {
  const projectRoot = resolve(repo_path || process.cwd());
  const raw = await readConfig(projectRoot);

  if (!raw) {
    return { error: `No .promptcraft/config.yml found in ${projectRoot}` };
  }

  const result = validateConfig(raw);

  if (!result.success) {
    const errors = result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    return { error: 'Config validation failed', details: errors };
  }

  return { config: result.data, project_root: projectRoot };
}
