import { Command } from 'commander';
import { runInit } from './commands/init.js';
import { runUpdate } from './commands/update.js';
import { runValidate } from './commands/validate.js';

export async function startCli() {
  const program = new Command();

  program
    .name('promptcraft')
    .description('Structured prompt workflow for any project')
    .version('0.1.0');

  program
    .command('init')
    .description('Set up promptcraft in this project')
    .option('-p, --path <path>', 'Project root path', process.cwd())
    .action(runInit);

  program
    .command('update')
    .description('Regenerate agent/skill files from latest templates')
    .option('-p, --path <path>', 'Project root path', process.cwd())
    .action(runUpdate);

  program
    .command('validate')
    .description('Validate .promptcraft/config.yml')
    .option('-p, --path <path>', 'Project root path', process.cwd())
    .action(runValidate);

  program.parse(process.argv);
}
