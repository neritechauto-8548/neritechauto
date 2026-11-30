import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const [action = 'run', environment = 'dev', ...args] = process.argv.slice(2);
const envKey = environment.toLowerCase();
if (envKey === 'hml' && process.env.PLAYWRIGHT_HML_CONFIRMED !== '1') {
  console.error('HML exige PLAYWRIGHT_HML_CONFIRMED=1 após confirmar os endereços e o banco segregado.'); process.exit(2);
}
if (envKey === 'prd' && process.env.PLAYWRIGHT_PRD_CONFIRMED !== '1') {
  console.error('PRD exige PLAYWRIGHT_PRD_CONFIRMED=1 e PLAYWRIGHT_PRD_URL explícita.'); process.exit(2);
}
if (envKey === 'prd' && !process.env.PLAYWRIGHT_PRD_URL) {
  console.error('Configure PLAYWRIGHT_PRD_URL com o endereço oficial confirmado.'); process.exit(2);
}
const project = environment === 'landing' ? 'landing-dev-chromium' : `${envKey}-${envKey === 'prd' ? 'readonly' : 'admin'}-chromium`;
process.env.E2E_ENVIRONMENT = environment === 'landing' ? 'dev' : envKey;
process.env.E2E_PROFILE = envKey === 'prd' ? 'readonly' : 'admin';
const cli = path.resolve('node_modules/@playwright/test/cli.js');
if (!existsSync(cli)) { console.error('Playwright ausente. Instale dependências usando Yarn conforme o projeto.'); process.exit(2); }
const command = action === 'ui' || action === 'ui-all' ? ['test', '--ui'] : action === 'list' ? ['test', '--list'] : action === 'report' ? ['show-report', 'playwright-report'] : ['test'];
if (action === 'ui' || action === 'ui-all') command.push('--ui-host=127.0.0.1', '--ui-port=0');
if (!['list', 'report', 'ui-all'].includes(action) && !args.some(arg => arg.startsWith('--project'))) command.push(`--project=${project}`);
if (environment === 'landing') process.env.PLAYWRIGHT_START_LANDING = '1';
command.push(...args);
const child = spawn(process.execPath, [cli, ...command], { stdio: 'inherit', env: process.env, shell: false });
child.on('exit', code => process.exit(code ?? 1));
