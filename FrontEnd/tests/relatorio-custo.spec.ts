import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

test.use({baseURL:'http://localhost:4200'});

test('Custo autenticado consulta classificação, venda de peças e emite PDFs Jasper',async({page})=>{
  test.setTimeout(90_000);
  const username=process.env.NERITECH_TEST_USERNAME,password=process.env.NERITECH_TEST_PASSWORD;
  expect(username).toBeTruthy();expect(password).toBeTruthy();
  const profile:Array<{status:number;id?:number;empresaId?:number}>=[];const statuses:number[]=[];const errors:string[]=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',async r=>{const url=new URL(r.url());if(/\/usuarios\/me(?:\/|$)/.test(url.pathname)){let b:any={};try{b=await r.json();}catch{}const u=b?.data??b?.usuario??b;profile.push({status:r.status(),id:u?.id,empresaId:u?.empresaId??u?.empresa?.id});}if(url.pathname.endsWith('/v1/relatorios/custo'))statuses.push(r.status());});
  await page.goto('/auth/login',{waitUntil:'domcontentloaded'});await page.locator('#email').fill(username!);await page.locator('#password').fill(password!);await page.getByRole('button',{name:/Acessar/}).click();await expect(page).not.toHaveURL(/\/auth\/login/,{timeout:45_000});
  await page.goto('/relatorios/curva-abc',{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Custo',exact:true}).click();await expect(page).toHaveURL(/\/relatorios\/custo$/);await expect(page.getByRole('heading',{name:'Custo',exact:true})).toBeVisible();
  await expect.poll(()=>profile.some(x=>x.status===200&&x.id&&x.empresaId),{timeout:20_000}).toBe(true);expect(profile.find(x=>x.status===200)?.empresaId).toBe(12);
  await page.setViewportSize({width:1567,height:838});await page.getByLabel('Data inicial').fill('2026-11-01');await page.getByLabel('Data final').fill('2026-11-14');
  const artifacts=path.join(__dirname,'../playwright/artifacts');fs.mkdirSync(artifacts,{recursive:true});await page.screenshot({path:path.join(artifacts,'custo-03-top.png')});
  async function consultar(){const wait=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/v1/relatorios/custo'));await page.getByRole('button',{name:/Visualizar/}).click();const r=await wait;expect(r.status()).toBe(200);const b=await r.json();return b?.data??b;}
  await page.locator('label.model-choice').filter({hasText:'Custo fixo'}).click();
  let result=await consultar();expect(result.linhas.some((x:any)=>x.descricao==='TESTE_MVP_CUSTO_DESPESA')).toBe(false);
  await page.locator('label.choice').filter({hasText:'Em aberto'}).click();await page.locator('label.choice').filter({hasText:'Liquidado'}).click();
  result=await consultar();expect(result.linhas.some((x:any)=>x.descricao==='TESTE_MVP_CUSTO_DESPESA')).toBe(true);expect(Number(result.total)).toBe(90);
  await page.locator('label.choice').filter({hasText:'Pagamento'}).click();result=await consultar();expect(result.linhas.some((x:any)=>x.descricao==='TESTE_MVP_CUSTO_DESPESA'&&Number(x.valor)===75)).toBe(true);await page.screenshot({path:path.join(artifacts,'custo-03-expenses.png')});
  const csvDownload=page.waitForEvent('download');await page.getByRole('button',{name:/Exportar CSV/}).click();expect((await csvDownload).suggestedFilename()).toBe('relatorio-custo.csv');
  const expensePdf=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/v1/relatorios/custo/pdf'));await page.getByRole('button',{name:/Baixar PDF/}).click();const expensePdfResponse=await expensePdf;expect(expensePdfResponse.status()).toBe(200);expect(expensePdfResponse.headers()['content-type']).toContain('application/pdf');const expensePdfBytes=await expensePdfResponse.body();expect(expensePdfBytes.subarray(0,4).toString()).toBe('%PDF');fs.writeFileSync(path.join(artifacts,'custo-03-expense.pdf'),expensePdfBytes);await expect(page.getByRole('dialog',{name:'Visualização do Custo'})).toBeVisible();await expect(page.locator('iframe[title="PDF do Custo"]')).toBeVisible();await page.screenshot({path:path.join(artifacts,'custo-03-expense-preview.png')});await page.getByRole('button',{name:'Fechar visualização'}).click();
  await page.locator('label.model-choice').filter({hasText:'Custo variável'}).click();await page.locator('label.choice').filter({hasText:'Liquidado'}).click();await page.locator('label.choice').filter({hasText:'Em aberto'}).click();await page.locator('label.choice').filter({hasText:'Emissão'}).click();result=await consultar();expect(result.linhas.some((x:any)=>x.descricao==='TESTE_MVP_CUSTO_DESPESA'&&Number(x.valor)===40)).toBe(true);expect(Number(result.total)).toBe(40);
  await page.locator('label.model-choice').filter({hasText:'Custo geral'}).click();await page.locator('label.choice').filter({hasText:'Liquidado'}).click();result=await consultar();expect(result.linhas.some((x:any)=>x.numeroTitulo==='TESTE_MVP_CUSTO_F')).toBe(true);expect(result.linhas.some((x:any)=>x.numeroTitulo==='TESTE_MVP_CUSTO_V')).toBe(true);
  await page.locator('label.model-choice').filter({hasText:'Custo x venda de peças'}).click();
  for(const tipo of ['Orçamento','Garantia','Retorno','Perda total','Revisão']){await page.locator('label.choice').filter({hasText:tipo}).click();}
  result=await consultar();expect(result.linhas).toHaveLength(1);expect(result.linhas[0].descricao).toBe('TESTE_MVP_CUSTO_PECA_CORTESIA');expect(Number(result.linhas[0].quantidade)).toBe(2);expect(Number(result.linhas[0].custoTotal)).toBe(50);expect(Number(result.linhas[0].vendaTotal)).toBe(100);expect(Number(result.linhas[0].resultado)).toBe(50);
  await page.locator('label.choice').filter({hasText:'Cortesia'}).click();await page.locator('label.choice').filter({hasText:'Perda total'}).click();result=await consultar();expect(result.linhas).toHaveLength(1);expect(result.linhas[0].descricao).toBe('TESTE_MVP_CUSTO_PECA_PERDA');expect(Number(result.linhas[0].quantidade)).toBe(3);expect(Number(result.linhas[0].custoTotal)).toBe(90);expect(Number(result.linhas[0].vendaTotal)).toBe(120);expect(Number(result.linhas[0].resultado)).toBe(30);await page.screenshot({path:path.join(artifacts,'custo-03-sales.png')});
  const salesPdf=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/v1/relatorios/custo/pdf'));await page.getByRole('button',{name:/Baixar PDF/}).click();const salesPdfResponse=await salesPdf;expect(salesPdfResponse.status()).toBe(200);expect(salesPdfResponse.headers()['content-type']).toContain('application/pdf');const salesPdfBytes=await salesPdfResponse.body();fs.writeFileSync(path.join(artifacts,'custo-03-sales.pdf'),salesPdfBytes);await expect(page.getByRole('dialog',{name:'Visualização do Custo'})).toBeVisible();await page.screenshot({path:path.join(artifacts,'custo-03-sales-preview.png')});
  expect(statuses.every(s=>s===200)).toBe(true);expect(errors).toEqual([]);console.log(JSON.stringify({empresaId:profile.find(x=>x.status===200)?.empresaId,queryStatuses:statuses,expensePdfBytes:expensePdfBytes.length,salesPdfBytes:salesPdfBytes.length}));
});
