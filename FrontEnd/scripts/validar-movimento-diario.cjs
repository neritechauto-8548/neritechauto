const fs=require('node:fs');
const path=require('node:path');
const cp=require('node:child_process');
const raiz=path.resolve(__dirname,'../..');
const psql=process.env.NERITECH_PSQL||'C:/Program Files/PostgreSQL/15/bin/psql.exe';
function sql(argumentos){const r=cp.spawnSync(psql,['-h','localhost','-p','5434','-U',process.env.DATABASE_USERNAME,'-d','nerisys','-X','-v','ON_ERROR_STOP=1',...argumentos],{encoding:'utf8',env:{...process.env,PGPASSWORD:process.env.DATABASE_PASSWORD}});if(r.status!==0)throw Error(r.stderr||'psql falhou');return r.stdout;}
(async()=>{
 const login=await fetch('http://localhost:8080/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:process.env.NERITECH_TEST_USERNAME,senha:process.env.NERITECH_TEST_PASSWORD})});
 if(!login.ok)throw Error('Login HTTP '+login.status);const b=await login.json();
 const perfil=await fetch('http://localhost:8080/api/usuarios/me',{headers:{Authorization:'Bearer '+(b.accessToken||b.access_token)}});const p=await perfil.json();
 if(!perfil.ok||(p.data??p).empresaId!==12)throw Error('Sessão não corresponde à empresa autorizada');
 if(sql(['-A','-t','-c',"select current_database()||'/'||current_schema()||'/'||inet_server_port()"]).trim()!=='nerisys/public/5434')throw Error('Banco não autorizado');
 let criada=false;
 try{
  sql(['-f',path.join(raiz,'qa-referencias/relatorio/fixtures/grupo09-criar.sql')]);criada=true;
  const r=cp.spawnSync(process.execPath,[require.resolve('@playwright/test/cli'),'test','tests/relatorio-movimento-diario.spec.ts','--project=chromium','--workers=1','--reporter=line'],{cwd:path.join(raiz,'FrontEnd'),env:process.env,stdio:'inherit'});
  process.exitCode=r.status??1;
 }finally{
  if(criada)console.log(sql(['-f',path.join(raiz,'qa-referencias/relatorio/fixtures/grupo09-limpar.sql')]));
 }
})().catch(e=>{console.error(e.message);process.exitCode=1;});
