import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const envFile=readFileSync(new URL('../../backend/.env',import.meta.url),'utf8');
const config=Object.fromEntries(envFile.split(/\r?\n/).flatMap(line=>{
  const match=line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
  if(!match)return [];
  return [[match[1],match[2].replace(/^(["'])(.*)\1$/,'$2')]];
}));
if(!config.DATABASE_USERNAME||!config.DATABASE_PASSWORD)throw new Error('Credenciais locais do datasource não encontradas');
const sql=`SELECT empresa_id, usuario_id, octet_length(configuracao),
  (configuracao LIKE '%TESTE_MVP_%')
  FROM dashboard_componentes_usuario WHERE empresa_id=12 AND usuario_id=14`;
const result=spawnSync('C:\\Program Files\\PostgreSQL\\15\\bin\\psql.exe',[
  '--no-psqlrc','--no-password','--host=localhost','--port=5434',
  `--username=${config.DATABASE_USERNAME}`,'--dbname=nerisys',
  '--no-align','--tuples-only','--field-separator=|','--set=ON_ERROR_STOP=1','--command',sql
],{encoding:'utf8',env:{...process.env,PGPASSWORD:config.DATABASE_PASSWORD}});
if(result.status!==0)throw new Error(`Consulta PostgreSQL falhou: ${result.stderr.trim()}`);
console.log(result.stdout.trim()||'Nenhuma configuração persistida para o escopo confirmado.');
