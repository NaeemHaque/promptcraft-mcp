import { appendMemory } from '../../utils/globalStorage.js';

/**
 * Append a learning entry to global project memory.
 * @param {{ project_name: string, entry: string }} args
 * @returns {Promise<object>}
 */
export async function handler({ project_name, entry }) {
  if (!project_name) return { error: 'project_name is required' };
  if (!entry) return { error: 'entry is required' };

  await appendMemory(project_name, entry);

  return { project_name, appended: true };
}
