import { join, resolve } from 'node:path';
import { exists } from '../../utils/storage.js';

/**
 * Return agent roster from config with existence check.
 * @param {{ config: object }} args
 * @returns {Promise<object>}
 */
export async function handler({ config }) {
  if (!config || !config.agents) {
    return { error: 'Config with agents field is required' };
  }

  const repoPath = resolve(config.repos?.[0]?.path || process.cwd());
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
