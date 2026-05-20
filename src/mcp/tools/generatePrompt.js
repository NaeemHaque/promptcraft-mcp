/**
 * Format a complete structured prompt from gathered inputs.
 * @param {{ config: object, inputs: object, verify_results?: Array }} args
 * @returns {Promise<object>}
 */
export async function handler({ config, inputs, verify_results }) {
  if (!config) return { error: 'Config is required' };
  if (!inputs) return { error: 'Inputs object is required' };

  const {
    task_type = 'feature',
    repo_scope = 'base',
    area = '',
    goal = '',
    context_refs = '',
    acceptance_criteria = '',
  } = inputs;

  const areaLabel = config.areas?.find((a) => a.id === area)?.label || area;
  const engineerAgent = config.agents?.engineer || 'engineer';
  const maxCycles = config.chain?.max_cycles || 3;

  // Branch pattern
  const patternKey = task_type === 'fix' ? 'fix' : task_type === 'design' ? 'design' : 'feature';
  const branchPattern = config.branch_patterns?.[patternKey] || `feat/{slug}`;
  const slug = goal.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  const branchName = branchPattern.replace('{slug}', slug);

  // Verify warnings
  let verifyBlock = '';
  if (verify_results && verify_results.length > 0) {
    const warnings = verify_results
      .filter((r) => r.severity === 'warn')
      .map((r) => `- ⚠ ${r.message}`);
    const infos = verify_results
      .filter((r) => r.severity === 'info')
      .map((r) => `- ℹ ${r.message}`);
    if (warnings.length) verifyBlock += warnings.join('\n') + '\n';
    if (infos.length) verifyBlock += infos.join('\n') + '\n';
  }

  // Context refs
  const contextBlock = context_refs
    ? `\n**Context references:**\n${context_refs}\n`
    : '';

  // Criteria
  const criteriaBlock = acceptance_criteria || 'Auto-generate from goal and area conventions.';

  const prompt = `## Task: ${task_type} — ${areaLabel}

**Goal:** ${goal}

**Repo scope:** ${repo_scope}
**Branch:** \`${branchName}\`

**Pre-checks:**
- [ ] Branch created: \`${branchName}\`
- [ ] Existing route/hook collisions checked
${verifyBlock}${contextBlock}
**Acceptance criteria:**
${criteriaBlock}

**Post-checks:**
- [ ] Reviewer pass (max ${maxCycles} cycles)
- [ ] Tests pass
- [ ] PR description written

**Agent:** Invoke \`${engineerAgent}\` to implement.`;

  return { prompt };
}
