import { loadConfig } from './_loadConfig.js';

/**
 * Return area list from config.
 * @param {{ repo_path?: string }} args
 * @returns {Promise<object>}
 */
export async function handler({ repo_path } = {}) {
  const { config } = await loadConfig(repo_path);

  return { areas: config.areas };
}
