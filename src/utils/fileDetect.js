import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { exists } from './storage.js';

/**
 * Check if .claude/ directory exists.
 * @param {string} projectRoot
 * @returns {Promise<boolean>}
 */
export async function detectClaudeDir(projectRoot) {
  return exists(join(projectRoot, '.claude'));
}

/**
 * Check if .claude/agents/ directory exists.
 * @param {string} projectRoot
 * @returns {Promise<boolean>}
 */
export async function detectAgentsDir(projectRoot) {
  return exists(join(projectRoot, '.claude', 'agents'));
}

/**
 * Check if .claude/settings.json exists.
 * @param {string} projectRoot
 * @returns {Promise<boolean>}
 */
export async function detectSettingsJson(projectRoot) {
  return exists(join(projectRoot, '.claude', 'settings.json'));
}

/**
 * Check if .promptcraft/config.yml already exists.
 * @param {string} projectRoot
 * @returns {Promise<boolean>}
 */
export async function detectExistingConfig(projectRoot) {
  return exists(join(projectRoot, '.promptcraft', 'config.yml'));
}

/**
 * Detect project type by inspecting files in root.
 *   composer.json + style.css → wordpress-theme
 *   composer.json + *.php with "Plugin Name:" header → wordpress-plugin
 *   otherwise → generic
 * @param {string} projectRoot
 * @returns {Promise<'wordpress-plugin' | 'wordpress-theme' | 'generic'>}
 */
export async function detectProjectType(projectRoot) {
  const hasComposer = await exists(join(projectRoot, 'composer.json'));
  if (!hasComposer) return 'generic';

  const hasStyleCss = await exists(join(projectRoot, 'style.css'));
  if (hasStyleCss) {
    try {
      const css = await readFile(join(projectRoot, 'style.css'), 'utf8');
      if (/Theme Name:/i.test(css)) return 'wordpress-theme';
    } catch {
      // ignore read errors
    }
  }

  // Check common plugin entry files for "Plugin Name:" header
  const candidates = ['index.php'];
  const { readdir } = await import('node:fs/promises');
  try {
    const files = await readdir(projectRoot);
    for (const f of files) {
      if (f.endsWith('.php')) candidates.push(f);
    }
  } catch {
    // ignore
  }

  for (const file of candidates) {
    try {
      const content = await readFile(join(projectRoot, file), 'utf8');
      if (/Plugin Name:/i.test(content)) return 'wordpress-plugin';
    } catch {
      // ignore
    }
  }

  return 'generic';
}
