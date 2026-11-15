import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const here=path.dirname(fileURLToPath(import.meta.url));
const require=createRequire(path.resolve(here,'../../FrontEnd/package.json'));
const { chromium }=require('@playwright/test');
const evidence=path.join(here,'evidencias');
const storageState=path.join(process.env.LOCALAPPDATA??'','NeritechAuto','playwright','gestao-patio.json');
const refreshedState=path.join(process.env.LOCALAPPDATA??'','NeritechAuto','playwright','visao-geral.json');
const promptPath=String.raw`C:\Users\alexa\.codex\attachments\71e244e4-d8a9-451c-9c61-6aecdc7f423b\Texto colado.txt`;
const baseURL=process.env.NERITECH_FRONTEND_URL??'http://localhost:4200';
fs.mkdirSync(evidence,{recursive:true});

const browser=await chromium.launch({headless:true});
const context=await browser.newContext({storageState,viewport:{width:1440,height:1000},deviceScaleFactor:1});
const page=await context.newPage();
const jsErrors=[];
const responsive=[];
page.on('pageerror',error=>jsErrors.push(error.message));
page.on('response',response=>{const url=new URL(response.url());if(/\/(auth|usuarios|dashboard)(\/|$)/.test(url.pathname))console.log(`[HTTP] ${response.status()} ${url.pathname}`);});
let original;
const request=async(pathname,method='GET',body)=>page.evaluate(async({pathname,method,body})=>{
  const token=JSON.parse(localStorage.getItem('ng-matero-token')||'{}').access_token;
  const payload=token?JSON.parse(atob(token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/'))):{};
  const tenant=payload.empresaId||payload.tenantId;
  const headers={'Content-Type':'application/json',...(token?{Authorization:`Bearer ${token}`}:{}) ,...(tenant?{'X-Tenant-Id':String(tenant)}:{})};
  const response=await fetch(pathname,{method,headers,...(body?{body:JSON.stringify(body)}:{})});
  return {status:response.status,body:await response.json().catch(()=>null)};
},{pathname,method,body});
const api=(method,body)=>request('/api/dashboard/configuracao',method,body);
const componentesFrom=body=>body?.componentes??body?.data?.componentes??body?.response?.componentes??body?.payload?.componentes;
const assert=(condition,message)=>{if(!condition)throw new Error(message);};
const waitSaved=()=>page.waitForResponse(response=>response.url().includes('/api/dashboard/configuracao')&&response.request().method()==='PUT');

try{
  const configLoaded=page.waitForResponse(response=>response.url().includes('/api/dashboard/configuracao')&&response.request().method()==='GET'&&response.status()===200);
  await page.goto(`${baseURL}/home`,{waitUntil:'domcontentloaded'});
  await page.getByRole('heading',{name:/Visão geral|Bom dia|Boa tarde|Boa noite/}).first().waitFor({timeout:30000});
  await configLoaded;
  const authenticatedProfile=await request('/api/usuarios/me');
  const profile=authenticatedProfile.body?.data??authenticatedProfile.body?.response??authenticatedProfile.body;
  assert(authenticatedProfile.status===200&&profile?.id&&profile?.empresaId,`Não foi possível confirmar o usuário e a empresa antes da gravação: ${JSON.stringify({status:authenticatedProfile.status,keys:Object.keys(authenticatedProfile.body??{}),id:profile?.id,empresaId:profile?.empresaId,companyId:profile?.companyId,usuarioId:profile?.usuarioId})}`);
  assert(Number(profile.empresaId)===12,`Empresa local inesperada para este teste (empresaId=${profile.empresaId}); nenhuma gravação foi realizada`);
  console.log(`[ESCOPO] usuarioId=${profile.id}; empresaId=${profile.empresaId}`);
  let initial=await api('GET');
  if(initial.status!==200){
    const prompt=fs.readFileSync(promptPath,'utf8');
    const username=prompt.match(/^\*\*Usuário:\*\*\s*(.+)$/im)?.[1]?.trim();
    const password=prompt.match(/^\*\*Senha:\*\*\s*(.+)$/im)?.[1]?.trim();
    assert(username&&password,'Credenciais de teste não encontradas no Prompt Mestre V4 local');
    await page.goto(`${baseURL}/auth/login`,{waitUntil:'domcontentloaded'});
    await page.locator('#email').fill(username);
    await page.locator('#password').fill(password);
    const loginResponsePromise=page.waitForResponse(response=>response.url().includes('/auth/login'),{timeout:12000});
    await page.getByRole('button',{name:/Acessar/}).click();
    let loginResponse;
    try{loginResponse=await loginResponsePromise;}catch{
      const formState=await page.locator('form').evaluate(form=>({valid:form.checkValidity(),buttonDisabled:form.querySelector('button[type="submit"]')?.disabled}));
      throw new Error(`O formulário não chamou /auth/login; rota=${new URL(page.url()).pathname}; formulário=${JSON.stringify(formState)}; mensagem=${(await page.locator('[role=alert]').allTextContents()).join(' | ')}`);
    }
    await page.waitForTimeout(1200);
    assert(!page.url().endsWith('/auth/login'),`Login real não avançou (HTTP ${loginResponse.status()}): ${await page.locator('[role=alert]').allTextContents().then(items=>items.join(' | '))}`);
    await page.waitForLoadState('networkidle').catch(()=>{});
    const profile=await request('/api/usuarios/me');
    assert(profile.status===200&&profile.body?.empresaId,'O login não estabeleceu uma sessão de usuário/empresa válida');
    await context.storageState({path:refreshedState});
    initial=await api('GET');
  }
  assert(initial.status===200,'GET de configuração não autenticado ou falhou');
  original={componentes:componentesFrom(initial.body)};
  assert(Array.isArray(original.componentes),'A resposta inicial da configuração não trouxe a lista de componentes');
  await page.waitForLoadState('networkidle').catch(()=>{});
  for(const width of [320,768,1440]){
    await page.setViewportSize({width,height:900});
    const overflow=await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth);
    responsive.push({width,overflow});
    assert(!overflow,`A Visão geral apresenta rolagem horizontal em ${width}px`);
  }
  await page.setViewportSize({width:1440,height:1000});
  await page.screenshot({path:path.join(evidence,'04-dashboard-auth-1440.png'),fullPage:true});
  await page.setViewportSize({width:1272,height:509});
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:path.join(evidence,'10-dashboard-ref-1272x425.png'),clip:{x:0,y:84,width:1272,height:425}});
  await page.setViewportSize({width:1440,height:1000});

  await page.getByRole('button',{name:/Adicionar componente/}).click();
  await page.locator('#master-add-options').waitFor();
  await page.screenshot({path:path.join(evidence,'05-drawer-componentes.png'),fullPage:true});
  await page.locator('.cp-group').nth(1).locator('.cp-group-head').click();
  await page.locator('.cp-item').filter({hasText:'Visão geral de faturamento'}).click();
  await page.locator('#cp-title').fill('TESTE_MVP_Faturamento');
  await page.locator('#cp-kind').selectOption('grafico');
  await page.locator('#cp-chart').selectOption('barras');
  await page.locator('#cp-curve').selectOption('linear');
  await page.getByRole('button',{name:'Últimos 7 dias'}).click();
  await page.locator('.cp-columns button').nth(2).click();
  await page.screenshot({path:path.join(evidence,'06-configuracao-componente.png'),fullPage:true});
  let saved=waitSaved();
  await page.locator('.cp-config-actions .cp-primary').click();
  const response=await saved;
  if(response.status()!==200){
    const payload=response.request().postDataJSON();
    const candidate=payload?.componentes?.find(item=>item.titulo==='TESTE_MVP_Faturamento');
    throw new Error(`CREATE de componente falhou (HTTP ${response.status()}): ${await response.text()} Payload=${JSON.stringify(payload)} Candidato=${JSON.stringify(candidate)}`);
  }
  let persisted=await api('GET');
  let persistedComponents=componentesFrom(persisted.body);
  assert(persisted.status===200&&Array.isArray(persistedComponents)&&persistedComponents.some(x=>x.titulo==='TESTE_MVP_Faturamento'&&x.periodo==='7dias'&&x.colunas===3),`CREATE não persistiu no PostgreSQL/API (HTTP ${persisted.status}; corpo=${JSON.stringify(persisted.body)})`);
  await page.locator('#master-add-options').getByRole('button',{name:/Fechar adicionar/}).click();
  await page.reload({waitUntil:'domcontentloaded'});
  await page.getByText('TESTE_MVP_Faturamento',{exact:true}).waitFor();

  const widget=page.locator('nt-dashboard-dynamic-widget').filter({hasText:'TESTE_MVP_Faturamento'});
  await widget.getByRole('button',{name:/Ações de/}).click();
  await page.getByRole('button',{name:'Configurar'}).click();
  await page.locator('#cp-title').fill('TESTE_MVP_Faturamento_EDITADO');
  saved=waitSaved();
  await page.locator('.cp-config-actions .cp-primary').click();
  assert((await saved).status()===200,'UPDATE de componente falhou');
  persisted=await api('GET');
  persistedComponents=componentesFrom(persisted.body);
  assert(Array.isArray(persistedComponents)&&persistedComponents.some(x=>x.titulo==='TESTE_MVP_Faturamento_EDITADO'),'UPDATE não persistiu');
  await page.locator('#master-add-options').getByRole('button',{name:/Fechar adicionar/}).click();

  const updatedWidget=page.locator('nt-dashboard-dynamic-widget').filter({hasText:'TESTE_MVP_Faturamento_EDITADO'});
  await updatedWidget.getByRole('button',{name:/Ações de/}).click();
  await page.getByRole('button',{name:'Remover',exact:true}).click();
  saved=waitSaved();
  await page.getByRole('dialog').filter({hasText:'Remover componente'}).getByRole('button',{name:'Remover componente'}).click();
  // A confirmação emite o aceite antes da chamada PUT; a resposta prova a gravação.
  const deleteResponse=await saved;
  assert(deleteResponse.status()===200,'DELETE de componente falhou');
  persisted=await api('GET');
  persistedComponents=componentesFrom(persisted.body);
  assert(Array.isArray(persistedComponents)&&!persistedComponents.some(x=>String(x.titulo??'').startsWith('TESTE_MVP_')),'DELETE não removeu o componente');

  // Prepara via API um componente de teste para validar a confirmação do preset pela UI.
  const presetSeed=await api('PUT',{componentes:[{id:'ordens',tipo:'indicador',colunas:2,gradeVersao:2,titulo:'TESTE_MVP_PresetSetup',campos:['osAbertas'],periodo:'mes'}]});
  assert(presetSeed.status===200,'Falha ao preparar o cenário de confirmação do preset');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.getByText('TESTE_MVP_PresetSetup',{exact:true}).waitFor();

  await page.getByRole('button',{name:/Adicionar componente/}).click();
  await page.getByRole('button',{name:/Selecionar componentes predefinidos/}).click();
  await page.screenshot({path:path.join(evidence,'07-modal-modelos.png'),fullPage:true});
  await page.getByRole('button',{name:/Visão Operacional/}).click();
  await page.getByRole('alertdialog').filter({hasText:'Substituir componentes'}).waitFor();
  await page.screenshot({path:path.join(evidence,'08-confirmacao-modelo.png'),fullPage:true});
  await page.getByRole('button',{name:/Cancelar/}).last().click();
  await page.locator('#master-add-options').getByRole('button',{name:/Fechar adicionar/}).click();

  // Restaura exatamente a configuração do usuário que existia antes do teste.
  const restored=await api('PUT',original);
  assert(restored.status===200,'Falha ao restaurar as preferências originais');
  const check=await api('GET');
  assert(JSON.stringify(componentesFrom(check.body))===JSON.stringify(original.componentes),'A restauração final não corresponde ao layout original');
  await page.reload({waitUntil:'domcontentloaded'});
  await page.screenshot({path:path.join(evidence,'09-dashboard-restaurado.png'),fullPage:true});
  assert(jsErrors.length===0,`Erros JavaScript: ${jsErrors.join(' | ')}`);
  console.log(JSON.stringify({status:'PASS',autenticado:true,create:true,read:true,update:true,delete:true,persistenciaApi:true,restauracao:true,responsive,errosJavaScript:jsErrors.length,evidencias:evidence},null,2));
}finally{
  if(original){
    const check=await api('GET').catch(()=>null);
    if(check?.status===200&&JSON.stringify(componentesFrom(check.body))!==JSON.stringify(original.componentes)){
      await api('PUT',original).catch(()=>{});
    }
  }
  await context.close();
  await browser.close();
}
