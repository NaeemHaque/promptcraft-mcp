/**
 * Return area list from config.
 * @param {{ config: object }} args
 * @returns {Promise<object>}
 */
export async function handler({ config }) {
  if (!config || !config.areas) {
    return { error: 'Config with areas field is required' };
  }

  return { areas: config.areas };
}
