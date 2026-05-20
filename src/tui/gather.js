import * as p from '@clack/prompts';
import { openSync, closeSync } from 'node:fs';
import { createInterface } from 'node:readline';

/**
 * Check if /dev/tty is available for interactive prompts.
 * @returns {boolean}
 */
function isTtyAvailable() {
  try {
    const fd = openSync('/dev/tty', 'r');
    closeSync(fd);
    return true;
  } catch {
    return false;
  }
}

/**
 * Gather task inputs interactively via @clack/prompts on /dev/tty.
 * Bypasses MCP stdio pipe so the terminal stays interactive.
 *
 * @param {object} config - Parsed project config
 * @returns {Promise<{ tui_available: true, inputs: object } | { tui_available: false }>}
 */
export async function gatherInputs(config) {
  if (!isTtyAvailable()) {
    return { tui_available: false };
  }

  // Redirect stdin/stdout to /dev/tty for interactive prompts
  const ttyFd = openSync('/dev/tty', 'r+');
  const originalStdin = process.stdin;
  const originalStdout = process.stdout;

  try {
    p.intro('promptcraft — task scaffolder');

    // 1. Task type
    const taskType = await p.select({
      message: 'Task type?',
      options: (config.task_types || ['feature', 'fix', 'review', 'design']).map((t) => ({
        value: t,
        label: t.charAt(0).toUpperCase() + t.slice(1),
      })),
    });

    if (p.isCancel(taskType)) {
      p.cancel('Cancelled.');
      return { tui_available: true, inputs: null, cancelled: true };
    }

    // 2. Repo scope (only if multi-repo)
    let repoScope = 'base';
    if (config.repos && config.repos.length > 1) {
      repoScope = await p.select({
        message: 'Repo scope?',
        options: [
          ...config.repos.map((r) => ({ value: r.name, label: r.name })),
          { value: 'both', label: 'Both (cross-repo)' },
        ],
      });

      if (p.isCancel(repoScope)) {
        p.cancel('Cancelled.');
        return { tui_available: true, inputs: null, cancelled: true };
      }
    }

    // 3. Area (multiselect)
    const areas = await p.multiselect({
      message: 'Area(s)?',
      options: (config.areas || []).map((a) => ({
        value: a.id,
        label: a.label,
      })),
      required: true,
    });

    if (p.isCancel(areas)) {
      p.cancel('Cancelled.');
      return { tui_available: true, inputs: null, cancelled: true };
    }

    // 4. Goal
    const goal = await p.text({
      message: 'Goal — what do you want to accomplish?',
      placeholder: 'Describe the task...',
      validate: (v) => (v.length < 3 ? 'Goal must be at least 3 characters' : undefined),
    });

    if (p.isCancel(goal)) {
      p.cancel('Cancelled.');
      return { tui_available: true, inputs: null, cancelled: true };
    }

    // 5. Context references
    const hasContext = await p.select({
      message: 'Have reference files, PRs, or docs?',
      options: [
        { value: 'yes', label: 'Yes — I will paste them' },
        { value: 'no', label: 'No references' },
      ],
    });

    let contextRefs = '';
    if (!p.isCancel(hasContext) && hasContext === 'yes') {
      contextRefs = await p.text({
        message: 'Paste references (files, URLs, PR numbers):',
        placeholder: 'e.g. src/api/users.js, PR #42',
      });
      if (p.isCancel(contextRefs)) contextRefs = '';
    }

    // 6. Acceptance criteria
    const criteriaMode = await p.select({
      message: 'Acceptance criteria?',
      options: [
        { value: 'auto', label: 'Auto-generate from goal' },
        { value: 'manual', label: 'I will type them' },
      ],
    });

    let acceptanceCriteria = '';
    if (!p.isCancel(criteriaMode) && criteriaMode === 'manual') {
      acceptanceCriteria = await p.text({
        message: 'Type acceptance criteria:',
        placeholder: '- Feature works as described\n- Tests pass',
      });
      if (p.isCancel(acceptanceCriteria)) acceptanceCriteria = '';
    }

    p.outro('Inputs gathered. Generating prompt...');

    return {
      tui_available: true,
      inputs: {
        task_type: taskType,
        repo_scope: repoScope,
        area: Array.isArray(areas) ? areas.join(', ') : areas,
        goal,
        context_refs: contextRefs || '',
        acceptance_criteria: acceptanceCriteria || '',
      },
    };
  } finally {
    closeSync(ttyFd);
  }
}
