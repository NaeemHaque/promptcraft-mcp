import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  ListResourcesRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

export async function startServer() {
  const server = new Server(
    { name: 'promptcraft-mcp', version: '0.1.0' },
    { capabilities: { tools: {}, resources: {} } }
  );

  // --- Tool definitions ---
  const tools = [
    {
      name: 'get_project_config',
      description: 'Read and validate .promptcraft/config.yml',
      inputSchema: {
        type: 'object',
        properties: {
          repo_path: { type: 'string', description: 'Project root path (defaults to cwd)' },
        },
      },
    },
    {
      name: 'gather_inputs',
      description: 'Gather task inputs via TUI or return fallback prompt',
      inputSchema: {
        type: 'object',
        properties: {
          config: { type: 'object', description: 'Parsed project config' },
        },
        required: ['config'],
      },
    },
    {
      name: 'verify_codebase',
      description: 'Check for route/hook collisions and cross-repo flags',
      inputSchema: {
        type: 'object',
        properties: {
          config: { type: 'object', description: 'Parsed project config' },
          inputs: { type: 'object', description: 'Gathered task inputs' },
        },
        required: ['config', 'inputs'],
      },
    },
    {
      name: 'generate_prompt',
      description: 'Format a complete structured prompt from gathered inputs',
      inputSchema: {
        type: 'object',
        properties: {
          config: { type: 'object', description: 'Parsed project config' },
          inputs: { type: 'object', description: 'Gathered task inputs' },
          verify_results: {
            type: 'array',
            description: 'Results from verify_codebase',
            items: { type: 'object' },
          },
        },
        required: ['config', 'inputs'],
      },
    },
    {
      name: 'track_chain_state',
      description: 'Write cycle/phase/result to chain state file',
      inputSchema: {
        type: 'object',
        properties: {
          phase: { type: 'string', enum: ['engineer', 'review', 'test'] },
          cycle: { type: 'number' },
          result: { type: 'string', enum: ['pass', 'fail'] },
          findings: { type: 'object' },
          task_id: { type: 'string' },
          repo_path: { type: 'string' },
        },
        required: ['phase', 'cycle', 'result'],
      },
    },
    {
      name: 'get_next_step',
      description: 'Determine next agent/action from current chain state',
      inputSchema: {
        type: 'object',
        properties: {
          repo_path: { type: 'string', description: 'Project root path (defaults to cwd)' },
        },
      },
    },
    {
      name: 'list_agents',
      description: 'Return agent roster from project config',
      inputSchema: {
        type: 'object',
        properties: {
          config: { type: 'object', description: 'Parsed project config' },
        },
        required: ['config'],
      },
    },
    {
      name: 'list_areas',
      description: 'Return area list from project config',
      inputSchema: {
        type: 'object',
        properties: {
          config: { type: 'object', description: 'Parsed project config' },
        },
        required: ['config'],
      },
    },
    {
      name: 'get_project_memory',
      description: 'Read cross-project memory from global store',
      inputSchema: {
        type: 'object',
        properties: {
          project_name: { type: 'string', description: 'Project name' },
        },
        required: ['project_name'],
      },
    },
    {
      name: 'update_project_memory',
      description: 'Append a learning entry to global project memory',
      inputSchema: {
        type: 'object',
        properties: {
          project_name: { type: 'string', description: 'Project name' },
          entry: { type: 'string', description: 'Memory entry to append' },
        },
        required: ['project_name', 'entry'],
      },
    },
  ];

  // --- List tools ---
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools }));

  // --- Call tool (dispatch to handler modules) ---
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    try {
      let handler;
      switch (name) {
        case 'get_project_config':
          handler = (await import('./tools/getProjectConfig.js')).handler;
          break;
        case 'gather_inputs':
          handler = (await import('./tools/gatherInputs.js')).handler;
          break;
        case 'verify_codebase':
          handler = (await import('./tools/verifyCodebase.js')).handler;
          break;
        case 'generate_prompt':
          handler = (await import('./tools/generatePrompt.js')).handler;
          break;
        case 'track_chain_state':
          handler = (await import('./tools/trackChainState.js')).handler;
          break;
        case 'get_next_step':
          handler = (await import('./tools/getNextStep.js')).handler;
          break;
        case 'list_agents':
          handler = (await import('./tools/listAgents.js')).handler;
          break;
        case 'list_areas':
          handler = (await import('./tools/listAreas.js')).handler;
          break;
        case 'get_project_memory':
          handler = (await import('./tools/getProjectMemory.js')).handler;
          break;
        case 'update_project_memory':
          handler = (await import('./tools/updateProjectMemory.js')).handler;
          break;
        default:
          return { content: [{ type: 'text', text: `Unknown tool: ${name}` }], isError: true };
      }

      const result = await handler(args || {});
      return { content: [{ type: 'text', text: JSON.stringify(result, null, 2) }] };
    } catch (err) {
      return { content: [{ type: 'text', text: `Error: ${err.message}` }], isError: true };
    }
  });

  // --- Resources ---
  server.setRequestHandler(ListResourcesRequestSchema, async () => ({
    resources: [
      {
        uri: 'promptcraft://skill/prompt-task',
        name: 'prompt-task skill',
        description: 'Full generic prompt-task skill markdown',
        mimeType: 'text/markdown',
      },
      {
        uri: 'promptcraft://templates/wordpress-plugin',
        name: 'WordPress Plugin template',
        description: 'Default template files for WordPress plugin projects',
        mimeType: 'text/markdown',
      },
      {
        uri: 'promptcraft://templates/wordpress-theme',
        name: 'WordPress Theme template',
        description: 'Default template files for WordPress theme projects',
        mimeType: 'text/markdown',
      },
      {
        uri: 'promptcraft://templates/generic',
        name: 'Generic template',
        description: 'Default template files for generic projects',
        mimeType: 'text/markdown',
      },
    ],
  }));

  server.setRequestHandler(ReadResourceRequestSchema, async (request) => {
    const { uri } = request.params;
    try {
      const { handleResourceRead } = await import('./resources/skillTemplate.js');
      const content = await handleResourceRead(uri);
      return { contents: [{ uri, mimeType: 'text/markdown', text: content }] };
    } catch (err) {
      return { contents: [{ uri, mimeType: 'text/plain', text: `Error: ${err.message}` }] };
    }
  });

  // --- Start ---
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
