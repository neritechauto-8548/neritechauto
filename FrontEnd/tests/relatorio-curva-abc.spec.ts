import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

test.use({ baseURL: 'http://localhost:4200' });

test('Curva ABC autentica, consulta PostgreSQL e emite PDF Jasper', async ({ page }) => {
  test.setTimeout(120_000);
  const username = process.env.NERITECH_TEST_USERNAME;
  const password = process.env.NERITECH_TEST_PASSWORD;
  expect(username, 'Configure NERITECH_TEST_USERNAME localmente').toBeTruthy();
  expect(password, 'Configure NERITECH_TEST_PASSWORD localmente').toBeTruthy();
  const profileResponses: Array<{status:number; id?:number; empresaId?:number}> = [];
  const apiResponses: Array<{status:number; path:string; contentType:string}> = [];
  const pageErrors: string[] = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('response', async response => {
    const url = new URL(response.url());
    if (/\/usuarios\/me(?:\/|$)/.test(url.pathname)) {
      let body: any = {};
      try { body = await response.json(); } catch { /* corpo sem JSON */ }
      const data = body?.data ?? body?.usuario ?? body;
      profileResponses.push({status:response.status(),id:data?.id,empresaId:data?.empresaId??data?.empresa?.id});
    }
    if (/\/v1\/relatorios\/curva-abc/.test(url.pathname)) {
      apiResponses.push({status:response.status(),path:url.pathname,contentType:response.headers()['content-type']??''});
    }
  });

  await page.goto('/auth/login', {waitUntil:'domcontentloaded'});
  await page.locator('#email').fill(username!);
  await page.locator('#password').fill(password!);
  await page.getByRole('button',{name:/Acessar/}).click();
  await expect(page).not.toHaveURL(/\/auth\/login/, {timeout:45_000});
  await expect.poll(()=>profileResponses.some(p=>p.status===200&&p.id&&p.empresaId),{timeout:20_000}).toBe(true);
  const identity=profileResponses.find(p=>p.status===200&&p.id&&p.empresaId)!;
  expect(identity.empresaId).toBe(12);
  const statePath=path.join(process.env.LOCALAPPDATA??process.env.TEMP??'.','NeritechAuto','playwright','relatorio-curva-abc.json');
  fs.mkdirSync(path.dirname(statePath),{recursive:true});
  await page.context().storageState({path:statePath});

  await page.goto('/relatorios/curva-abc',{waitUntil:'domcontentloaded'});
  await expect(page.getByRole('heading',{name:'Curva ABC'})).toBeVisible({timeout:30_000});
  await page.setViewportSize({width:1567,height:838});
  const reportPane=page.locator('.cdk-overlay-pane.report-workspace-pane');
  await page.getByRole('button',{name:'Expandir janela'}).click();
  await expect.poll(async()=> (await reportPane.boundingBox())?.x).toBe(0);
  await page.getByRole('button',{name:'Restaurar tamanho da janela'}).click();
  await expect.poll(async()=> (await reportPane.boundingBox())?.x).toBe(6);
  const evidence=path.join(__dirname,'../playwright/artifacts');
  fs.mkdirSync(evidence,{recursive:true});
  await page.screenshot({path:path.join(evidence,'curva-abc-01-top.png')});
  await page.locator('section.abc-card').nth(1).scrollIntoViewIfNeeded();
  await page.screenshot({path:path.join(evidence,'curva-abc-01-analysis.png')});
  await page.locator('section.abc-card').nth(2).scrollIntoViewIfNeeded();
  await page.screenshot({path:path.join(evidence,'curva-abc-01-content.png')});
  await page.locator('.abc-title').scrollIntoViewIfNeeded();
  const consultaPromise = page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/v1/relatorios/curva-abc'));
  await page.getByRole('button',{name:/Visualizar/}).click();
  const consulta = await consultaPromise;
  expect(consulta.status()).toBe(200);
  const payload=await consulta.json();
  const rows=Array.isArray(payload)?payload:(payload?.data??payload?.content??[]);
  expect(Array.isArray(rows),`Formato inesperado: ${Object.keys(payload??{}).join(',')}`).toBe(true);
  expect(rows.length).toBeLessThanOrEqual(1);
  if (rows.length) {
    expect(rows[0].cliente).toBe('TESTE_MVP_CLIENTE_CURVA_ABC');
    expect(rows[0].quantidade).toBe(3);
    expect(Number(rows[0].valorTotal)).toBe(579);
    expect(rows[0].classe).toBe('A');
  }
  await expect(page.getByRole('heading',{name:'Resultado da Curva ABC'})).toBeVisible();

  const csvDownloadPromise = page.waitForEvent('download');
  await page.getByRole('button',{name:/Exportar CSV/}).click();
  const csvDownload = await csvDownloadPromise;
  expect(csvDownload.suggestedFilename()).toBe('curva-abc.csv');
  const csvContents = await fs.promises.readFile((await csvDownload.path())!,'utf8');
  expect(csvContents).toContain('"Cliente"');
  if (rows.length) {
    expect(csvContents).toContain('TESTE_MVP_CLIENTE_CURVA_ABC');
    expect(csvContents).toContain('579');
  }

  await page.getByRole('radio',{name:'Valor'}).check();
  const valorConsultaPromise=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/v1/relatorios/curva-abc'));
  await page.getByRole('button',{name:/Visualizar/}).click();
  const valorConsulta=await valorConsultaPromise;
  expect(valorConsulta.status()).toBe(200);
  const valorPayload=await valorConsulta.json();
  const valorRows=Array.isArray(valorPayload)?valorPayload:(valorPayload?.data??[]);
  expect(valorRows).toHaveLength(rows.length);
  if (valorRows.length) expect(Number(valorRows[0].valorTotal)).toBe(579);

  await page.getByRole('checkbox',{name:'Abertos'}).uncheck();
  await page.getByRole('checkbox',{name:'Fechados'}).check();
  const fechadoPromise=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/v1/relatorios/curva-abc'));
  await page.getByRole('button',{name:/Visualizar/}).click();
  const fechadoResponse=await fechadoPromise;
  expect(fechadoResponse.status()).toBe(200);
  const fechadoPayload=await fechadoResponse.json();
  expect(Array.isArray(fechadoPayload)?fechadoPayload:(fechadoPayload?.data??[])).toHaveLength(0);
  await page.getByRole('checkbox',{name:'Fechados'}).uncheck();
  await page.getByRole('checkbox',{name:'Abertos'}).check();

  await page.getByRole('checkbox',{name:'Abertos'}).uncheck();
  await page.getByRole('checkbox',{name:'Autorizados'}).check();
  await page.getByRole('checkbox',{name:'Orçamento'}).uncheck();
  for (const tipo of [
    {label:'Cortesia',quantidade:2,valor:180},
    {label:'Perda total',quantidade:3,valor:321},
  ]) {
    await page.getByRole('checkbox',{name:tipo.label}).check();
    const tipoConsultaPromise=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/v1/relatorios/curva-abc'));
    await page.getByRole('button',{name:/Visualizar/}).click();
    const tipoResponse=await tipoConsultaPromise;
    expect(tipoResponse.status(),`filtro ${tipo.label}`).toBe(200);
    const tipoPayload=await tipoResponse.json();
    const tipoRows=Array.isArray(tipoPayload)?tipoPayload:(tipoPayload?.data??[]);
    expect(tipoRows).toHaveLength(1);
    expect(Number(tipoRows[0].clienteId)).toBe(6);
    expect(Number(tipoRows[0].quantidade)).toBe(tipo.quantidade);
    expect(Number(tipoRows[0].valorTotal)).toBe(tipo.valor);
    if (tipo.label==='Cortesia') await page.getByRole('checkbox',{name:tipo.label}).uncheck();
  }

  const pdfPromise=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/v1/relatorios/curva-abc/pdf'));
  await page.getByRole('button',{name:/Baixar PDF/}).click();
  const pdfResponse=await pdfPromise;
  expect(pdfResponse.status()).toBe(200);
  expect(pdfResponse.headers()['content-type']).toContain('application/pdf');
  const pdf=await pdfResponse.body();
  expect(pdf.subarray(0,4).toString()).toBe('%PDF');
  const pdfPath=path.join(process.env.TEMP??'.','neritech-curva-abc-validacao.pdf');
  fs.writeFileSync(pdfPath,pdf);
  await expect(page.getByRole('dialog',{name:'Visualização da Curva ABC'})).toBeVisible();
  const screenshotPath=path.join(evidence,'curva-abc-01-preview.png');
  await page.locator('iframe[title="PDF Curva ABC"]').waitFor({state:'visible'});
  await page.waitForTimeout(5000);
  await page.screenshot({path:screenshotPath});
  expect(pageErrors).toEqual([]);
  console.log(JSON.stringify({userId:identity.id,empresaId:identity.empresaId,rows:rows.length,apis:apiResponses,pdfBytes:pdf.length,screenshotPath,pdfPath}));
});
