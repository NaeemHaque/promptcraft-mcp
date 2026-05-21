import { loadConfig } from './_loadConfig.js';
import { gatherInputs as tuiGather } from '../../tui/gather.js';

/**
 * Gather task inputs via TUI or return fallback prompt for AskUserQuestion.
 * @param {{ repo_path?: string }} args
 * @returns {Promise<object>}
 */
export async function handler({ repo_path }) {
  const { config } = await loadConfig(repo_path);

  try {
    const result = await tuiGather(config);

    if (!result.tui_available) {
      return {
        tui_available: false,
        message: 'TUI not available (/dev/tty inaccessible). Use AskUserQuestion to gather these fields:',
        fields: [
          { name: 'task_type', description: 'Task type', options: config.task_types || ['feature', 'fix', 'review', 'design'] },
          { name: 'repo_scope', description: 'Repo scope', options: (config.repos || []).map((r) => r.name) },
          { name: 'area', description: 'Project area(s)', options: (config.areas || []).map((a) => `${a.id} (${a.label})`) },
          { name: 'goal', description: 'What do you want to accomplish?' },
          { name: 'context_refs', description: 'Reference files, PRs, or docs (optional)' },
          { name: 'acceptance_criteria', description: 'Acceptance criteria (or leave blank to auto-generate)' },
        ],
      };
    }

    if (result.cancelled) {
      return { tui_available: true, cancelled: true, message: 'User cancelled input gathering.' };
    }

    return { tui_available: true, inputs: result.inputs };
  } catch (err) {
    return {
      tui_available: false,
      message: `TUI failed: ${err.message}. Use AskUserQuestion to gather: task_type, area, goal, acceptance_criteria`,
    };
  }
}
