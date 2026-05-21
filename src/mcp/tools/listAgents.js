import { join, resolve } from 'node:path';
import { exists } from '../../utils/storage.js';
import { loadConfig } from './_loadConfig.js';

/**
 * Return agent roster from config with existence check.
 * @param {{ repo_path?: string }} args
 * @returns {Promise<object>}
 */
export async function handler({ repo_path } = {}) {
  const { config, projectRoot } = await loadConfig(repo_path);
  const repoPath = resolve(config.repos?.[0]?.path || projectRoot);
  const agents = [];

  for (const [role, name] of Object.entries(config.agents)) {
    if (!name) continue;
    const filePath = join(repoPath, '.claude', 'agents', `${name}.md`);
    agents.push({
      id: name,
      role,
      file_path: filePath,
      exists: await exists(filePath),
    });
  }

  return { agents };
}
