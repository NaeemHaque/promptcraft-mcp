import { readFile, writeFile, mkdir, appendFile } from 'node:fs/promises';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { exists } from './storage.js';

/**
 * Get global promptcraft directory path.
 * @returns {string} ~/.promptcraft/
 */
export function getGlobalDir() {
  return join(homedir(), '.promptcraft');
}

/**
 * Ensure ~/.promptcraft/ and ~/.promptcraft/memory/ exist.
 */
export async function ensureGlobalDir() {
  const dir = getGlobalDir();
  await mkdir(join(dir, 'memory'), { recursive: true });
}

/**
 * Read project memory from ~/.promptcraft/memory/{projectName}.md.
 * @param {string} projectName
 * @returns {Promise<string>} File contents or empty string
 */
export async function readMemory(projectName) {
  const filePath = join(getGlobalDir(), 'memory', `${projectName}.md`);
  try {
    return await readFile(filePath, 'utf8');
  } catch (err) {
    if (err.code === 'ENOENT') return '';
    throw err;
  }
}

/**
 * Append a dated entry to project memory.
 * @param {string} projectName
 * @param {string} entry
 */
export async function appendMemory(projectName, entry) {
  await ensureGlobalDir();
  const filePath = join(getGlobalDir(), 'memory', `${projectName}.md`);
  const date = new Date().toISOString().split('T')[0];
  const block = `\n---\n## ${date}\n${entry}\n`;

  if (await exists(filePath)) {
    await appendFile(filePath, block, 'utf8');
  } else {
    await writeFile(filePath, `# ${projectName} — Memory\n${block}`, 'utf8');
  }
}
