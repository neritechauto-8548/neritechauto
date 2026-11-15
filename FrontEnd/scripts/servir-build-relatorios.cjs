const http=require('node:http');const fs=require('node:fs/promises');const path=require('node:path');
const raiz=path.resolve(__dirname,'../dist/ng-matero/browser');
const tipos={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
http.createServer(async(req,res)=>{
 if(req.url.startsWith('/api/')){const upstream=http.request({host:'127.0.0.1',port:8080,path:req.url,method:req.method,headers:{...req.headers,host:'localhost:8080'}},r=>{res.writeHead(r.statusCode,r.headers);r.pipe(res);});upstream.on('error',()=>{res.writeHead(502);res.end();});req.pipe(upstream);return;}
 try{let arquivo=path.resolve(raiz,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(arquivo!==raiz&&!arquivo.startsWith(raiz+path.sep)){res.writeHead(403);res.end();return;}const stat=await fs.stat(arquivo).catch(()=>null);if(!stat?.isFile())arquivo=path.join(raiz,'index.html');res.setHeader('Content-Type',tipos[path.extname(arquivo)]||'application/octet-stream');res.end(await fs.readFile(arquivo));}catch{res.writeHead(404);res.end();}
}).listen(4200,'localhost',()=>console.log('Build de relatórios disponível em http://localhost:4200'));
