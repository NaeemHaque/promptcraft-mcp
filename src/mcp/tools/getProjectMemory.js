import { readMemory } from '../../utils/globalStorage.js';

/**
 * Read cross-project memory from ~/.promptcraft/memory/.
 * @param {{ project_name: string }} args
 * @returns {Promise<object>}
 */
export async function handler({ project_name }) {
  if (!project_name) return { error: 'project_name is required' };

  const content = await readMemory(project_name);

  return { project_name, content, has_memory: content.length > 0 };
}
