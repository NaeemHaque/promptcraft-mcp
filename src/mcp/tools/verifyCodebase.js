import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { loadConfig } from './_loadConfig.js';

/**
 * Check for route/hook collisions and cross-repo flags.
 * @param {{ repo_path?: string, inputs: object }} args
 * @returns {Promise<object>}
 */
export async function handler({ repo_path, inputs }) {
  if (!inputs) return { error: 'Inputs object is required' };

  const { config, projectRoot } = await loadConfig(repo_path);
  const results = [];
  const repoPath = resolve(config.repos?.[0]?.path || projectRoot);
  const goal = inputs.goal || '';

  // Check routes file for collisions
  if (config.verify?.routes) {
    const routesPath = join(repoPath, config.verify.routes);
    try {
      const content = await readFile(routesPath, 'utf8');
      const goalWords = goal.toLowerCase().split(/\s+/).filter((w) => w.length > 3);

      for (const word of goalWords) {
        const regex = new RegExp(`['"\\/]${word}`, 'gi');
        const matches = content.match(regex);
        if (matches) {
          results.push({
            type: 'route',
            message: `Potential route collision: "${word}" appears ${matches.length} time(s) in ${config.verify.routes}`,
            severity: 'warn',
          });
        }
      }
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
      results.push({
        type: 'info',
        message: `Routes file not found: ${config.verify.routes}`,
        severity: 'info',
      });
    }
  }

  // Check hooks file
  if (config.verify?.hooks) {
    const hooksPath = join(repoPath, config.verify.hooks);
    try {
      const content = await readFile(hooksPath, 'utf8');
      const goalWords = goal.toLowerCase().split(/\s+/).filter((w) => w.length > 3);

      for (const word of goalWords) {
        const regex = new RegExp(word, 'gi');
        const matches = content.match(regex);
        if (matches) {
          results.push({
            type: 'hook',
            message: `Related hook reference: "${word}" appears ${matches.length} time(s) in ${config.verify.hooks}`,
            severity: 'info',
          });
        }
      }
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
      results.push({
        type: 'info',
        message: `Hooks file not found: ${config.verify.hooks}`,
        severity: 'info',
      });
    }
  }

  // Flag cross-repo concern if multiple repos configured
  if (config.repos && config.repos.length > 1) {
    results.push({
      type: 'cross_repo',
      message: `Multi-repo project: ${config.repos.map((r) => r.name).join(', ')}. Check if changes need paired PRs.`,
      severity: 'warn',
    });
  }

  return { results };
}
