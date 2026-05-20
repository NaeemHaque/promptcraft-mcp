import { z } from 'zod';

const repoSchema = z.object({
  name: z.string().min(1),
  path: z.string().min(1),
});

const agentMapSchema = z.object({
  engineer: z.string().min(1),
  reviewer: z.string().min(1),
  tester: z.string().optional(),
});

const areaSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
});

const verifySchema = z.object({
  routes: z.string().nullable().optional(),
  hooks: z.string().nullable().optional(),
}).optional();

const chainSchema = z.object({
  max_cycles: z.number().int().min(1).default(3),
}).default({});

export const configSchema = z.object({
  version: z.literal('1'),
  name: z.string().min(1),
  type: z.enum(['wordpress-plugin', 'wordpress-theme', 'generic']),
  repos: z.array(repoSchema).min(1),
  agents: agentMapSchema,
  areas: z.array(areaSchema).min(1),
  task_types: z.array(z.string()).default(['feature', 'fix', 'review', 'design']),
  verify: verifySchema,
  chain: chainSchema,
  branch_patterns: z.record(z.string()).optional(),
});

/**
 * Validate a config object against the schema.
 * @param {object} obj - Raw parsed config
 * @returns {{ success: true, data: object } | { success: false, error: import('zod').ZodError }}
 */
export function validateConfig(obj) {
  return configSchema.safeParse(obj);
}
