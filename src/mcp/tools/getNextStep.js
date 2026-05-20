import { resolve } from 'node:path';
import { readChainState } from '../../utils/storage.js';

/**
 * Determine next agent/action from current chain state.
 * @param {{ repo_path?: string }} args
 * @returns {Promise<object>}
 */
export async function handler({ repo_path } = {}) {
  const projectRoot = resolve(repo_path || process.cwd());
  const state = await readChainState(projectRoot);

  if (!state) {
    return { agent: null, action: 'none', reason: 'No chain state found — run track_chain_state first' };
  }

  const { phase, cycle, max_cycles, last_result } = state;

  // Test passed → done
  if (phase === 'test' && last_result === 'pass') {
    return { agent: null, action: 'done', cycle, phase };
  }

  // Review passed → run tests
  if (last_result === 'pass') {
    return { agent: 'tester', action: 'run', cycle, phase: 'test' };
  }

  // Review failed, cycles remaining → fix
  if (cycle < max_cycles && last_result === 'fail') {
    return { agent: 'engineer', action: 'fix', cycle: cycle + 1, phase: 'engineer' };
  }

  // Review failed, max cycles reached → abort
  if (cycle >= max_cycles && last_result === 'fail') {
    return { agent: null, action: 'abort', reason: 'Max cycles reached', cycle, phase };
  }

  return { agent: null, action: 'unknown', reason: 'Unrecognized state', cycle, phase };
}
