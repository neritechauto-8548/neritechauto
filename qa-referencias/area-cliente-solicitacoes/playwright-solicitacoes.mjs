import assert from 'node:assert/strict';
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from '../../FrontEnd/node_modules/playwright/index.mjs';

const root = path.dirname(new URL(import.meta.url).pathname.replace(/^\//, '').replaceAll('/', path.sep));
const evidence = path.join(root, 'evidencias');
const sourceState = path.join(process.env.LOCALAPPDATA, 'NeritechAuto', 'playwright', 'gestao-patio.json');
const savedState = path.join(process.env.LOCALAPPDATA, 'NeritechAuto', 'playwright', 'solicitacoes.json');
await mkdir(evidence, { recursive: true });
const state = JSON.parse(await readFile(sourceState, 'utf8'));
const browser = await chromium.launch({ headless: true, channel: 'chrome' });
const context = await browser.newContext({ storageState: state, viewport: { width: 1366, height: 978 } });
await context.addInitScript(() => {
  const settings = JSON.parse(localStorage.getItem('ng-matero-settings') || '{}');
  settings.sidenavOpened = true;
  settings.sidenavCollapsed = false;
  localStorage.setItem('ng-matero-settings', JSON.stringify(settings));
});
const page = await context.newPage();
const pageErrors = [];
const browserWarnings = [];
const httpFailures = [];
const ambientHttpWarnings = [];
page.on('pageerror', error => pageErrors.push(error.message));
page.on('console', message => {
  if (message.type() !== 'error') return;
  browserWarnings.push(message.text());
});
page.on('response', response => {
  if (response.status() < 400 || !response.url().startsWith('http://localhost:4200/')) return;
  const path = new URL(response.url()).pathname;
  const result = `${response.status()} ${path}`;
  if (/^\/api\/(v1\/)?(agendamentos|clientes|veiculos)(\/|$)/.test(path)) httpFailures.push(result);
  else ambientHttpWarnings.push(result);
});

async function openSolicitacoes() {
  await page.goto('http://localhost:4200/cliente/solicitacoes', { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: /Solicitações de agendamento/ }).waitFor({ timeout: 30000 });
  await page.getByRole('region', { name: 'Filtros das solicitações' }).waitFor();
  await page.waitForFunction(() => !document.querySelector('.state-panel[role="status"]')?.textContent?.includes('Carregando'));
}
async function existeArquivo(file) { try { await access(file); return true; } catch { return false; } }
async function listarSolicitacoesApi() {
  return page.evaluate(async () => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') || '{}').access_token;
    const claims = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    const response = await fetch('/api/v1/agendamentos/solicitacoes', { credentials: 'include', headers: {
      Authorization: token?.startsWith('Bearer ') ? token : `Bearer ${token}`,
      'X-Tenant-Id': String(claims.empresaId || claims.tenantId)
    } });
    const envelope = await response.json();
    return { status: response.status, rows: envelope?.data ?? envelope };
  });
}
async function fecharDetalhe() {
  const dialog = page.getByRole('dialog', { name: 'Detalhes da solicitação' });
  await dialog.getByRole('button').first().click();
  await dialog.waitFor({ state: 'hidden' });
}

const identity = await page.goto('http://localhost:4200/', { waitUntil: 'domcontentloaded' });
assert(identity && identity.ok(), 'Frontend local não respondeu');
const profile = await page.evaluate(async () => {
  const token = JSON.parse(localStorage.getItem('ng-matero-token') || '{}').access_token;
  const tenant = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).empresaId || JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).tenantId;
  const authorization = token?.startsWith('Bearer ') ? token : `Bearer ${token}`;
  const response = await fetch('/api/usuarios/me', { credentials: 'include', headers: { Authorization: authorization, 'X-Tenant-Id': tenant } });
  const envelope = response.ok ? await response.json() : null;
  const data = envelope?.data ?? envelope;
  return { status: response.status, id: data?.id ?? data?.userId ?? data?.usuarioId, empresaId: data?.empresaId ?? data?.tenantId, keys: Object.keys(data || {}), errorCode: envelope?.code, errorMessage: envelope?.message };
});
assert.equal(profile.status, 200, `Sessão autenticada inválida (HTTP ${profile.status})`);
assert.equal(Number(profile.id), 14, `Sessão não corresponde ao usuário local confirmado (HTTP ${profile.status}; campos: ${profile.keys.join(',')}; ${profile.errorCode ?? ''} ${profile.errorMessage ?? ''})`);
assert.equal(Number(profile.empresaId), 12, 'Sessão não corresponde à empresa local confirmada');
await context.storageState({ path: savedState });

const emptyScreenshotRoute = route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
  data: [], message: null, code: null, timestamp: new Date().toISOString(), errors: null
}) });
await page.route('**/api/v1/agendamentos/solicitacoes', emptyScreenshotRoute);
await openSolicitacoes();
assert(page.url().includes('/cliente/solicitacoes'), 'Rota redirecionou para outra tela');
await page.getByRole('button', { name: 'Mês anterior' }).click();
await page.getByRole('heading', { name: /outubro de 2026/i }).waitFor();
await page.screenshot({ path: path.join(evidence, 'REF-001-calendario.png') });

await page.setViewportSize({ width: 1374, height: 978 });
await page.getByRole('button', { name: 'Lista' }).click();
await page.getByRole('table').waitFor();
await page.screenshot({ path: path.join(evidence, 'REF-002-lista.png'), clip: { x: 223, y: 68, width: 1151, height: 355 } });
await page.unroute('**/api/v1/agendamentos/solicitacoes', emptyScreenshotRoute);
await page.setViewportSize({ width: 1366, height: 978 });
await openSolicitacoes();

const today = new Date();
const currentRows = await listarSolicitacoesApi();
assert.equal(currentRows.status, 200, `READ inicial falhou (HTTP ${currentRows.status})`);
const requests = [];
for (let i = 1; i <= 3; i++) {
  const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i + 1);
  const ymd = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  const number = `TESTE_MVP_SC0${i}`;
  const existing = currentRows.rows.find(row => row.numeroAgendamento === number);
  if (existing) {
    requests.push({ id: existing.id, number, ymd: existing.dataAgendamento?.slice(0, 10) || ymd, status: existing.status });
    continue;
  }
  const created = await page.evaluate(async ({ number, ymd, index }) => {
    const token = JSON.parse(localStorage.getItem('ng-matero-token') || '{}').access_token;
    const claims = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    const tenant = claims.empresaId || claims.tenantId;
    const authorization = token?.startsWith('Bearer ') ? token : `Bearer ${token}`;
    const response = await fetch('/api/v1/agendamentos', {
      method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json', Authorization: authorization, 'X-Tenant-Id': tenant },
      body: JSON.stringify({
        empresaId: 12, numeroAgendamento: number, clienteId: 20, veiculoId: null, tipoAgendamentoId: null,
        dataAgendamento: ymd, horaInicio: `10:0${index}:00`, horaFim: `11:0${index}:00`,
        duracaoEstimadaMinutos: 60, servicosSolicitados: `Revisão sintética ${number}`,
        problemaRelatado: `TESTE_MVP solicitação de agendamento ${number}`,
        observacoesCliente: 'Registro sintético de homologação local', observacoesInternas: '',
        status: 'AGENDADO', confirmadoCliente: false, canalAgendamento: 'SITE'
      })
    });
    const raw = await response.text();
    let envelope = null;
    try { envelope = JSON.parse(raw); } catch {}
    return { status: response.status, body: envelope?.data ?? envelope, errors: envelope?.errors ?? envelope?.message ?? raw.slice(0, 300) };
  }, { number, ymd, index: i });
  assert([200, 201].includes(created.status), `CREATE ${number} falhou (HTTP ${created.status}; ${Array.isArray(created.errors) ? created.errors.join('; ') : created.errors})`);
  assert.equal(created.body?.numeroAgendamento, number, `API não persistiu o número ${number}`);
  requests.push({ id: created.body.id, number, ymd, status: created.body.status });
}

await page.setViewportSize({ width: 1366, height: 978 });
await openSolicitacoes();
await page.getByRole('button', { name: 'Lista' }).click();
await page.getByRole('button', { name: 'Pendente', exact: true }).click();
const pendingCount = requests.filter(request => request.status === 'AGENDADO').length;
assert.equal(await page.locator('tbody tr[data-testid^="solicitacao-"]').count(), pendingCount, 'Filtro Pendente não corresponde às solicitações pendentes');
await page.getByRole('button', { name: 'Confirmado', exact: true }).click();
assert.equal(await page.locator('tbody tr[data-testid^="solicitacao-"]').count(), requests.filter(request => request.status === 'CONFIRMADO').length, 'Filtro Confirmado não corresponde às solicitações confirmadas');
await page.getByRole('button', { name: 'Todos', exact: true }).click();
const first = requests[0];
const firstRow = page.locator(`[data-testid="solicitacao-${first.id}"]`);
const clienteVisivel = await firstRow.locator('td').nth(1).locator('small').innerText();
await page.getByRole('searchbox', { name: 'Buscar solicitação' }).fill(clienteVisivel);
assert.equal(await page.locator('tbody tr[data-testid^="solicitacao-"]').count(), requests.length, 'Busca por cliente não retornou solicitações correspondentes');
await page.getByRole('searchbox', { name: 'Buscar solicitação' }).fill(first.number);
await page.locator(`[data-testid="solicitacao-${first.id}"]`).waitFor();
await page.locator(`[data-testid="solicitacao-${first.id}"]`).click();
await page.getByRole('dialog', { name: 'Detalhes da solicitação' }).waitFor();
await page.getByText(first.number, { exact: true }).waitFor();
assert((await page.getByRole('dialog').innerText()).includes(first.status === 'AGENDADO' ? 'Pendente' : 'Confirmado'), 'Status da solicitação não corresponde ao estado persistido');

if (first.status === 'AGENDADO') {
  await page.getByRole('button', { name: 'Confirmar solicitação' }).click();
  await page.getByRole('dialog', { name: 'Confirmar solicitação' }).getByRole('button', { name: 'Confirmar', exact: true }).click();
  await page.getByText('Solicitação atualizada').first().waitFor();
}
assert((await page.getByRole('dialog', { name: 'Detalhes da solicitação' }).innerText()).includes('Confirmado'), 'Confirmação não refletida na tela');

const second = requests[1];
await fecharDetalhe();
await page.getByRole('searchbox', { name: 'Buscar solicitação' }).fill(second.number);
await page.locator(`[data-testid="solicitacao-${second.id}"]`).click();
if (second.status === 'AGENDADO') {
  await page.getByRole('button', { name: 'Recusar', exact: true }).click();
  await page.getByRole('dialog', { name: 'Recusar solicitação' }).getByRole('button', { name: 'Recusar', exact: true }).click();
  await page.getByText('Solicitação atualizada').first().waitFor();
}
assert((await page.getByRole('dialog', { name: 'Detalhes da solicitação' }).innerText()).includes(second.status === 'AGENDADO' ? 'Recusado' : 'Recusado'), 'Recusa não refletida na tela');

const third = requests[2];
await fecharDetalhe();
await page.getByRole('searchbox', { name: 'Buscar solicitação' }).fill(third.number);
await page.locator(`[data-testid="solicitacao-${third.id}"]`).click();
if (third.status === 'AGENDADO') {
  await page.getByRole('button', { name: 'Confirmar solicitação' }).click();
  await page.getByRole('dialog', { name: 'Confirmar solicitação' }).getByRole('button', { name: 'Confirmar', exact: true }).click();
  await page.getByText('Solicitação atualizada').first().waitFor();
}
if (third.status !== 'CANCELADO') {
  await page.getByRole('dialog', { name: 'Detalhes da solicitação' }).getByRole('button', { name: 'Cancelar agendamento' }).click();
  await page.getByRole('dialog', { name: 'Cancelar solicitação' }).getByRole('button', { name: 'Cancelar solicitação', exact: true }).click();
  await page.getByText('Solicitação atualizada').first().waitFor();
}

await fecharDetalhe();
await page.getByRole('searchbox', { name: 'Buscar solicitação' }).fill('');
await page.getByRole('button', { name: 'Calendário' }).click();
assert.equal(await page.locator('.calendar-event').count(), 3, 'Calendário não mostra as solicitações sintéticas');
await page.getByRole('button', { name: 'Próximo mês' }).click();
await page.getByRole('button', { name: 'Mês anterior' }).click();
await page.getByRole('button', { name: 'Pendente', exact: true }).click();
await page.getByRole('button', { name: 'Recusado', exact: true }).click();
await page.getByRole('button', { name: 'Confirmado', exact: true }).click();
await page.getByRole('button', { name: 'Cancelado', exact: true }).click();
await page.getByRole('button', { name: 'Todos', exact: true }).click();
await page.getByRole('button', { name: 'Mês anterior' }).click().catch(() => {});

const apiList = await page.evaluate(async () => {
  const token = JSON.parse(localStorage.getItem('ng-matero-token') || '{}').access_token;
  const claims = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
  const tenant = claims.empresaId || claims.tenantId;
  const authorization = token?.startsWith('Bearer ') ? token : `Bearer ${token}`;
  const response = await fetch('/api/v1/agendamentos/solicitacoes', { credentials: 'include', headers: { Authorization: authorization, 'X-Tenant-Id': tenant } });
  const envelope = await response.json();
  const body = envelope?.data ?? envelope;
  return { status: response.status, rows: Array.isArray(body) ? body.map(x => ({ id: x.id, numeroAgendamento: x.numeroAgendamento, status: x.status })) : [] };
});
assert.equal(apiList.status, 200, `READ autenticado falhou (HTTP ${apiList.status})`);
for (const request of requests) assert(apiList.rows.some(row => row.id === request.id), `Registro ${request.number} não persistiu no READ`);
assert.deepEqual(httpFailures, [], `Falhas HTTP locais: ${httpFailures.join(' | ')}`);
assert.deepEqual(pageErrors, [], `Erros JavaScript do navegador: ${pageErrors.join(' | ')}`);

await writeFile(path.join(evidence, 'playwright-resultado.json'), JSON.stringify({
  autenticacao: { usuarioId: profile.id, empresaId: profile.empresaId, http: profile.status },
  imagens: ['REF-001-calendario.png', 'REF-002-lista.png'],
  estadoVisual: 'Capturas 1:1 em estado vazio; para REF-002 o endpoint de solicitações foi temporariamente interceptado com lista vazia durante a captura. Persistência e operações foram testadas em seguida contra o PostgreSQL real.',
  solicitacoesSinteticas: requests.map(({ id, number, ymd }) => ({ id, numero: number, data: ymd })),
  leitura: { http: apiList.status, registrosEncontrados: requests.length },
  statusFinais: requests.map(request => ({ numero: request.number, status: apiList.rows.find(row => row.id === request.id)?.status })),
  busca: { porCliente: true, porNumero: true, porPlaca: 'coberta por teste unitário de filtro com ABC1D23' },
  falhasHttpLocais: httpFailures,
  avisosHttpAmbiente: ambientHttpWarnings,
  errosJavaScript: pageErrors,
  avisosConsole: browserWarnings,
  exclusao: 'Não aplicável à tela de solicitações: as ações de negócio mantêm o histórico; validar cancelamento em vez de apagar fisicamente.'
}, null, 2), 'utf8');

console.log(`PLAYWRIGHT_OK auth user=${profile.id} company=${profile.empresaId}; created=${requests.length}; read=${apiList.rows.length}; screenshots=2; pageErrors=${pageErrors.length}; ambientHttpWarnings=${ambientHttpWarnings.length}`);
await browser.close();
