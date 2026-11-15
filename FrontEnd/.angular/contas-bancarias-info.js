const { chromium } = require('@playwright/test');
(async () => {
 const b=await chromium.launch({headless:true}); const c=await b.newContext({storageState:'playwright/.auth/compras.json',viewport:{width:1920,height:1080}}); const p=await c.newPage();
 await p.goto('http://localhost:4200/financeiro/contas-bancarias',{waitUntil:'domcontentloaded'}); await p.waitForTimeout(2500);
 const count=await p.locator('tbody tr').count();
 await p.getByRole('button',{name:/Nova conta bancária/i}).click(); await p.waitForTimeout(250);
 const drawer=await p.locator('.nt-contas-drawer-pane').evaluate(e=>({width:getComputedStyle(e).width,rect:e.getBoundingClientRect().width}));
 const bankOptions=await p.locator('select[name="bancoCodigo"] option').count(); const companyOptions=await p.locator('select[name="cedenteId"] option').count();
 console.log(JSON.stringify({rowCount:count,drawer,bankOptionCount:bankOptions,cedenteOptionCount:companyOptions}));
 await p.getByRole('button',{name:/Fechar painel/i}).click();
 await p.getByRole('button',{name:/Colunas/i}).click(); const columnMenu=await p.locator('.column-menu label').count();
 await p.getByRole('button',{name:/Colunas/i}).click();
 console.log(JSON.stringify({columnControls:columnMenu,detailAvailable:count>1}));
 await b.close();
})().catch(e=>{console.error(e.message);process.exit(1)});
