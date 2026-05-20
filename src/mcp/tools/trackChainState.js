import { resolve } from 'node:path';
import { readChainState, writeChainState } from '../../utils/storage.js';

/**
 * Write cycle/phase/result to .promptcraft/chain-state.json.
 * @param {{ phase: string, cycle: number, result: string, findings?: object, task_id?: string, repo_path?: string }} args
 * @returns {Promise<object>}
 */
export async function handler({ phase, cycle, result, findings, task_id, repo_path }) {
  const projectRoot = resolve(repo_path || process.cwd());
  const existing = await readChainState(projectRoot);
  const now = new Date().toISOString();

  const state = {
    task_id: task_id || existing?.task_id || `task-${Date.now()}`,
    phase,
    cycle,
    max_cycles: existing?.max_cycles || 3,
    last_result: result,
    findings: findings || existing?.findings || {},
    agents_invoked: [...(existing?.agents_invoked || []), phase],
    started_at: existing?.started_at || now,
    updated_at: now,
  };

  await writeChainState(projectRoot, state);

  return { state };
}
