import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { accessSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import yaml from 'js-yaml';

/**
 * Walk up directories to find .promptcraft/, or use startPath directly.
 * @param {string} [startPath=process.cwd()]
 * @returns {string} Project root path
 */
export function getProjectRoot(startPath) {
  let dir = resolve(startPath || process.cwd());
  const root = resolve('/');

  while (dir !== root) {
    try {
      accessSync(join(dir, '.promptcraft'));
      return dir;
    } catch {
      dir = dirname(dir);
    }
  }

  return resolve(startPath || process.cwd());
}

/**
 * Ensure a directory exists (recursive).
 * @param {string} dirPath
 */
export async function ensureDir(dirPath) {
  await mkdir(dirPath, { recursive: true });
}

/**
 * Read and parse .promptcraft/config.yml.
 * @param {string} projectRoot
 * @returns {Promise<object|null>}
 */
export async function readConfig(projectRoot) {
  const configPath = join(projectRoot, '.promptcraft', 'config.yml');
  try {
    const raw = await readFile(configPath, 'utf8');
    return yaml.load(raw);
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

/**
 * Write config object to .promptcraft/config.yml.
 * @param {string} projectRoot
 * @param {object} config
 */
export async function writeConfig(projectRoot, config) {
  const dir = join(projectRoot, '.promptcraft');
  await ensureDir(dir);
  const configPath = join(dir, 'config.yml');
  const content = yaml.dump(config, { lineWidth: 120, noRefs: true });
  await writeFile(configPath, content, 'utf8');
}

/**
 * Read .promptcraft/chain-state.json.
 * @param {string} projectRoot
 * @returns {Promise<object|null>}
 */
export async function readChainState(projectRoot) {
  const statePath = join(projectRoot, '.promptcraft', 'chain-state.json');
  try {
    const raw = await readFile(statePath, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

/**
 * Write state object to .promptcraft/chain-state.json.
 * @param {string} projectRoot
 * @param {object} state
 */
export async function writeChainState(projectRoot, state) {
  const dir = join(projectRoot, '.promptcraft');
  await ensureDir(dir);
  const statePath = join(dir, 'chain-state.json');
  await writeFile(statePath, JSON.stringify(state, null, 2), 'utf8');
}

/**
 * Check if a file or directory exists.
 * @param {string} filePath
 * @returns {Promise<boolean>}
 */
export async function exists(filePath) {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}
