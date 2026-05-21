#!/usr/bin/env node

const isMcp = process.argv.includes('--mcp') || !process.stdin.isTTY;

if (isMcp) {
  const { startServer } = await import('./mcp/server.js');
  await startServer();
} else {
  const { startCli } = await import('./cli/index.js');
  await startCli();
}
