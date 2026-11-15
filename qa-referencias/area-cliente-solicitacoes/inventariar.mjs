import {readdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const root=String.raw`C:\Users\alexa\OneDrive\Documentos\sistemas telas\Ultracar NeriTech\ultra new\06 - Area do Cliente\01 - Solicitações`;
const output=path.join(path.dirname(fileURLToPath(import.meta.url)),'inventario.csv');
const media=new Set(['.png','.jpg','.jpeg','.webp','.pdf']);
const found=[];
async function walk(dir){for(const entry of await readdir(dir,{withFileTypes:true})){const full=path.join(dir,entry.name);if(entry.isDirectory())await walk(full);else if(media.has(path.extname(entry.name).toLowerCase()))found.push(full);}}
function natural(a,b){return a.localeCompare(b,'pt-BR',{numeric:true,sensitivity:'base'});}
const csvCell=value=>`"${String(value).replaceAll('"','""')}"`;
await walk(root);found.sort((a,b)=>natural(path.relative(root,a),path.relative(root,b)));
const rows=[['Nome','Caminho','Tipo','SHA256'].map(csvCell).join(',')];
for(const file of found){const content=await readFile(file);const hash=createHash('sha256').update(content).digest('hex').toUpperCase();rows.push([path.basename(file),file,path.extname(file).slice(1).toUpperCase(),hash].map(csvCell).join(','));}
await writeFile(output,'\uFEFF'+rows.join('\r\n')+'\r\n','utf8');
console.log(`${found.length} arquivo(s), ${found.filter(f=>path.extname(f).toLowerCase()==='.pdf').length} PDF(s).`);
