import { test, expect } from '../../../playwright/fixtures/index';
import fs from 'node:fs';
import path from 'node:path';
test('Auditoria autenticada apresenta seis regras e valida consultas tenant-scoped', { tag: ["@regression","@write","@legacy-auth","@relatorios","@forms","@business","@integration","@api","@multiempresa","@security"] }, async({page})=>{
  test.setTimeout(150_000);
  const username=process.env.NERITECH_TEST_USERNAME,password=process.env.NERITECH_TEST_PASSWORD;
  expect(username).toBeTruthy();expect(password).toBeTruthy();
  const profile:Array<{status:number;id?:number;empresaId?:number}>=[];
  const statuses:number[]=[];const pageErrors:string[]=[];
  page.on('pageerror',e=>pageErrors.push(e.message));
  page.on('response',async r=>{
    const url=new URL(r.url());
    if(/\/usuarios\/me(?:\/|$)/.test(url.pathname)){let b:any={};try{b=await r.json();}catch{}const u=b?.data??b?.usuario??b;profile.push({status:r.status(),id:u?.id,empresaId:u?.empresaId??u?.empresa?.id});}
    if(url.pathname.endsWith('/v1/relatorios/auditoria'))statuses.push(r.status());
  });
  await page.goto('/auth/login',{waitUntil:'domcontentloaded'});
  await page.locator('#email').fill(username!);await page.locator('#password').fill(password!);
  await page.getByRole('button',{name:/Acessar/}).click();
  await expect(page).not.toHaveURL(/\/auth\/login/,{timeout:45_000});
  await page.goto('/relatorios/curva-abc',{waitUntil:'domcontentloaded'});
  await page.getByRole('button',{name:'Auditoria',exact:true}).click();
  await expect(page).toHaveURL(/\/relatorios\/auditoria$/);
  await expect(page.getByRole('heading',{name:'Auditoria',exact:true})).toBeVisible({timeout:30_000});
  await expect.poll(()=>profile.some(x=>x.status===200&&x.id&&x.empresaId),{timeout:20_000}).toBe(true);
  expect(profile.find(x=>x.status===200&&x.empresaId)?.empresaId).toBe(Number(process.env.PLAYWRIGHT_EXPECTED_TENANT_ID ?? 12));
  await page.setViewportSize({width:1567,height:838});
  await page.getByLabel('Data inicial').fill('2026-01-01');await page.getByLabel('Data final').fill('2026-11-14');
  await expect(page.getByText('Auditoria ainda não validada')).toBeVisible();
  const artifacts=path.resolve(process.cwd(), 'playwright/results/evidence');fs.mkdirSync(artifacts,{recursive:true});
  const painel=page.locator('.abc-page');await painel.evaluate((el:HTMLElement)=>el.scrollTop=0);
  await page.screenshot({path:path.join(artifacts,'auditoria-04-top.png')});
  await painel.evaluate((el:HTMLElement)=>el.scrollTop=el.scrollHeight-el.clientHeight);
  await page.screenshot({path:path.join(artifacts,'auditoria-04-empty.png')});
  const rules=[
    /O\.S\. fechada sem financeiro/,
    /O\.S\. fechada com valor líquido diferente do financeiro/,
    /O\.S\. fechada sem comissão/,
    /O\.S\. fechada com comissão maior que o valor do serviço/,
    /Item de O\.S\.\/venda direta com valor de venda menor que o custo/,
    /Item de O\.S\.\/venda direta com valor de venda ou custo zerado/,
  ];
  const esperados=['TESTE_MVP_AUDIT_01','TESTE_MVP_AUDIT_02','TESTE_MVP_AUDIT_01','TESTE_MVP_AUDIT_03','TESTE_MVP_AUDIT_01','TESTE_MVP_AUDIT_01'];
  for(let i=0;i<rules.length;i++){
    if(i){const input=page.getByRole('radio',{name:rules[i]});const card=input.locator('xpath=..');await card.evaluate((el:HTMLElement)=>el.scrollIntoView({block:'center'}));await card.click();await expect(input).toBeChecked();}
    const response=page.waitForResponse(r=>new URL(r.url()).pathname.endsWith('/v1/relatorios/auditoria'));
    await page.getByRole('button',{name:/Validar/}).click();
    const result=await response;expect(result.status(),`HTTP rule ${i+1}`).toBe(200);
    const body=await result.json();const rows=body?.data??body;expect(Array.isArray(rows),`JSON rule ${i+1}`).toBe(true);
    expect(rows.some((row:any)=>row.numeroOs===esperados[i]),`fixture rule ${i+1}`).toBe(true);
    if(i===4)expect(rows.some((row:any)=>row.numeroOs==='TESTE_MVP_AUDIT_04'),'direct sale item under cost').toBe(true);
    await expect(page.getByRole('heading',{name:'Resultado da auditoria'})).toBeVisible();
  }
  await page.screenshot({path:path.join(artifacts,'auditoria-04-resultado.png')});
  expect(statuses).toHaveLength(6);expect(statuses.every(s=>s===200)).toBe(true);expect(pageErrors).toEqual([]);
  console.log(JSON.stringify({empresaId:profile.find(x=>x.status===200)?.empresaId,regraStatuses:statuses}));
});
