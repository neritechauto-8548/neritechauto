import { test, expect } from '../../../playwright/fixtures/index';
import fs from 'node:fs';
import path from 'node:path';
test('Faturamento autentica, compara os quatro indicadores, exporta CSV e PDF Jasper', { tag: ["@regression","@write","@legacy-auth","@relatorios","@integration","@api","@security"] }, async({page})=>{
  test.setTimeout(150_000);
  const username=process.env.NERITECH_TEST_USERNAME;
  const password=process.env.NERITECH_TEST_PASSWORD;
  expect(username).toBeTruthy();expect(password).toBeTruthy();
  const profile:Array<{status:number;id?:number;empresaId?:number}>=[];
  const apiStatuses:number[]=[];
  const pageErrors:string[]=[];
  page.on('pageerror',e=>pageErrors.push(e.message));
  page.on('response',async r=>{
    const url=new URL(r.url());
    if(/\/usuarios\/me(?:\/|$)/.test(url.pathname)){let b:any={};try{b=await r.json();}catch{}const u=b?.data??b?.usuario??b;profile.push({status:r.status(),id:u?.id,empresaId:u?.empresaId??u?.empresa?.id});}
    if(url.pathname.endsWith('/v1/relatorios/faturamento'))apiStatuses.push(r.status());
  });
  await page.goto('/auth/login',{waitUntil:'domcontentloaded'});
  await page.locator('#email').fill(username!);await page.locator('#password').fill(password!);
  await page.getByRole('button',{name:/Acessar/}).click();
  await expect(page).not.toHaveURL(/\/auth\/login/,{timeout:45_000});
  await page.goto('/relatorios/faturamento',{waitUntil:'domcontentloaded'});
  await expect.poll(()=>profile.some(u=>u.status===200&&u.id&&u.empresaId),{timeout:20_000}).toBe(true);
  const identity=profile.find(u=>u.status===200&&u.id&&u.empresaId)!;
  expect(identity.empresaId).toBe(Number(process.env.PLAYWRIGHT_EXPECTED_TENANT_ID ?? 12));
  await expect(page.getByRole('heading',{name:'Faturamento',exact:true})).toBeVisible({timeout:30_000});
  await page.setViewportSize({width:1567,height:838});
  await page.getByLabel('Data inicial').fill('2026-11-01');
  await page.getByLabel('Data final').fill('2026-11-30');
  const artifacts=path.resolve(process.cwd(), 'playwright/results/evidence');fs.mkdirSync(artifacts,{recursive:true});
  await page.screenshot({path:path.join(artifacts,'faturamento-02-top.png')});

  async function consultar(){const p=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/v1/relatorios/faturamento'));await page.getByRole('button',{name:/Visualizar/}).click();const r=await p;expect(r.status()).toBe(200);const body=await r.json();return body?.data??body;}
  const fiscal=await consultar();
  expect(fiscal.tipoRelatorio).toBe('REAL_FISCAL');
  expect(fiscal.linhas).toHaveLength(1);
  expect(Number(fiscal.linhas[0].real)).toBe(1000);
  expect(Number(fiscal.linhas[0].fiscal)).toBe(900);
  await expect(page.getByRole('heading',{name:'Resultado do Faturamento'})).toBeVisible();
  const comparativoPdfPromise=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/v1/relatorios/faturamento/pdf'));
  await page.getByRole('button',{name:/Baixar PDF/}).click();
  const comparativoPdf=await comparativoPdfPromise;expect(comparativoPdf.status()).toBe(200);
  const comparativoBytes=await comparativoPdf.body();expect(comparativoBytes.subarray(0,4).toString()).toBe('%PDF');
  fs.writeFileSync(path.join(process.env.TEMP??'.','neritech-faturamento-real-fiscal-api.pdf'),comparativoBytes);
  await expect(page.getByRole('dialog',{name:'Visualização do Faturamento'})).toBeVisible();
  await page.locator('iframe[title="PDF do Faturamento"]').waitFor({state:'visible'});
  await page.waitForTimeout(1500);await page.screenshot({path:path.join(artifacts,'faturamento-02-real-fiscal-preview.png')});
  await page.getByRole('button',{name:'Fechar visualização'}).click();

  async function selecionarTipo(tipo:RegExp){const radio=page.getByRole('radio',{name:tipo});const cartao=radio.locator('xpath=..');await cartao.evaluate((e:HTMLElement)=>e.scrollIntoView({block:'center',inline:'center'}));await cartao.click();await expect(radio).toBeChecked();}
  await selecionarTipo(/Real x Passagem x Ticket Médio/);
  const passagem=await consultar();
  expect(passagem.tipoRelatorio).toBe('REAL_PASSAGEM_TICKET');
  expect(passagem.linhas[0].passagens).toBe(1);
  expect(Number(passagem.linhas[0].ticketMedio)).toBe(1000);

  await selecionarTipo(/Ticket Médio Peças x Serviços/);
  const ticket=await consultar();
  expect(ticket.tipoRelatorio).toBe('TICKET_PECAS_SERVICOS');
  expect(Number(ticket.linhas[0].ticketMedioPecas)).toBe(600);
  expect(Number(ticket.linhas[0].ticketMedioServicos)).toBe(400);

  await selecionarTipo(/Real x Pagamentos x Recebimentos/);
  const financeiro=await consultar();
  expect(financeiro.tipoRelatorio).toBe('REAL_PAGAMENTOS_RECEBIMENTOS');
  expect(Number(financeiro.linhas[0].pagamentos)).toBe(125);
  expect(Number(financeiro.linhas[0].recebimentos)).toBe(700);

  const csvPromise=page.waitForEvent('download');await page.getByRole('button',{name:/Exportar CSV/}).click();
  const csv=await csvPromise;const csvText=await fs.promises.readFile((await csv.path())!,'utf8');
  expect(csv.suggestedFilename()).toBe('faturamento.csv');expect(csvText).toContain('Pagamentos');expect(csvText).toContain('125');
  const pdfPromise=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/v1/relatorios/faturamento/pdf'));
  await page.getByRole('button',{name:/Baixar PDF/}).click();const pdfResponse=await pdfPromise;
  expect(pdfResponse.status()).toBe(200);expect(pdfResponse.headers()['content-type']).toContain('application/pdf');
  const pdf=await pdfResponse.body();expect(pdf.subarray(0,4).toString()).toBe('%PDF');
  const pdfPath=path.join(process.env.TEMP??'.','neritech-faturamento-validacao.pdf');fs.writeFileSync(pdfPath,pdf);
  await expect(page.getByRole('dialog',{name:'Visualização do Faturamento'})).toBeVisible();
  await page.locator('iframe[title="PDF do Faturamento"]').waitFor({state:'visible'});
  await page.waitForTimeout(2500);await page.screenshot({path:path.join(artifacts,'faturamento-02-preview.png')});
  expect(apiStatuses.length).toBeGreaterThanOrEqual(4);expect(apiStatuses.every(s=>s===200)).toBe(true);expect(pageErrors).toEqual([]);
  console.log(JSON.stringify({userId:identity.id,empresaId:identity.empresaId,month:fiscal.linhas[0],queries:apiStatuses,pdfBytes:pdf.length,pdfPath}));
});
