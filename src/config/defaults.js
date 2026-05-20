/**
 * Return default config values for a given project type.
 * @param {'wordpress-plugin' | 'wordpress-theme' | 'generic'} type
 * @returns {object}
 */
export function getDefaults(type) {
  const base = {
    version: '1',
    name: '',
    type,
    repos: [{ name: 'base', path: '.' }],
    task_types: ['feature', 'fix', 'review', 'design'],
    chain: { max_cycles: 3 },
    branch_patterns: {
      feature: 'feat/{slug}',
      fix: 'fix/{slug}',
      design: 'improve/{slug}',
    },
  };

  switch (type) {
    case 'wordpress-plugin':
      return {
        ...base,
        agents: {
          engineer: 'promptcraft-engineer',
          reviewer: 'promptcraft-reviewer',
          tester: 'promptcraft-tester',
        },
        areas: [
          { id: 'rest-api', label: 'REST API' },
          { id: 'portal', label: 'Member Portal' },
          { id: 'membership-lifecycle', label: 'Membership Lifecycle' },
          { id: 'email', label: 'Email Notifications' },
          { id: 'integrations', label: 'Integrations' },
          { id: 'database', label: 'Database & Migrations' },
          { id: 'checkout', label: 'Checkout' },
        ],
        verify: {
          routes: 'app/Http/Routes/api.php',
          hooks: 'app/Hooks/actions.php',
        },
      };

    case 'wordpress-theme':
      return {
        ...base,
        agents: {
          engineer: 'promptcraft-engineer',
          reviewer: 'promptcraft-reviewer',
          tester: 'promptcraft-tester',
        },
        areas: [
          { id: 'templates', label: 'Theme Templates' },
          { id: 'styles', label: 'Styles & CSS' },
          { id: 'blocks', label: 'Gutenberg Blocks' },
          { id: 'customizer', label: 'Customizer' },
          { id: 'woocommerce', label: 'WooCommerce' },
        ],
        verify: {
          routes: null,
          hooks: 'functions.php',
        },
      };

    case 'generic':
    default:
      return {
        ...base,
        agents: {
          engineer: 'promptcraft-engineer',
          reviewer: 'promptcraft-reviewer',
          tester: 'promptcraft-tester',
        },
        areas: [
          { id: 'backend', label: 'Backend' },
          { id: 'frontend', label: 'Frontend' },
          { id: 'api', label: 'API' },
          { id: 'tests', label: 'Tests' },
        ],
        verify: null,
      };
  }
}
