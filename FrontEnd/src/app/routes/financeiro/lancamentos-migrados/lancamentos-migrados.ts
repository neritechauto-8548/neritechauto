import { CommonModule } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { FinanceiroService } from '../financeiro.service';

@Component({
  standalone: true, selector: 'app-lancamentos-migrados', templateUrl: './lancamentos-migrados.html',
  imports: [CommonModule, FormsModule, RouterLink, ButtonModule, InputTextModule, SelectModule, ToastModule], providers: [MessageService]
})
export class LancamentosMigradosComponent implements OnInit {
  private readonly service = inject(FinanceiroService);
  private readonly toast = inject(MessageService);
  tipo: 'PAGAR' | 'RECEBER' = 'PAGAR';
  linhas: any[] = [];
  busca = '';
  ngOnInit(): void { this.carregar(); }
  get filtradas(): any[] { const q=this.busca.trim().toLowerCase(); return !q?this.linhas:this.linhas.filter(x=>`${x.codigo} ${x.descricao} ${x.favorecido}`.toLowerCase().includes(q)); }
  selecionar(tipo: 'PAGAR'|'RECEBER'): void { this.tipo=tipo; this.carregar(); }
  carregar(): void { this.service.listarLancamentosMigrados(this.tipo).subscribe({next:x=>this.linhas=x||[],error:()=>this.toast.add({severity:'error',summary:'Erro',detail:'Não foi possível carregar os lançamentos migrados.'})}); }
  async importar(event: Event): Promise<void> {
    const file=(event.target as HTMLInputElement).files?.[0]; if(!file) return;
    if(!file.name.toLowerCase().endsWith('.csv')) { this.toast.add({severity:'warn',summary:'Arquivo inválido',detail:'Selecione um arquivo CSV.'}); return; }
    try {
      const parsed=this.parseCsv(await file.text());
      if(parsed.length<2) throw new Error('O CSV precisa conter cabeçalho e ao menos uma linha.');
      const headers=parsed[0].map(h=>this.normalizar(h));
      const index=(...names:string[])=>headers.findIndex(h=>names.includes(h));
      const col={codigo:index('codigo','cod','id'),empresa:index('empresa','empresaorigem'),descricao:index('descricao'),doc:index('numerodocumento','ndocumento','documento','numero'),favorecido:index('favorecido','credor','devedor'),tipoDoc:index('tipodocumento','tipodoc'),emissao:index('dataemissao','emissao'),vencimento:index('datavencimento','vencimento'),pagamento:index('datapagamento','pagamento'),situacao:index('situacao','status'),valor:index('valor','valororiginal')};
      if(col.codigo<0||col.descricao<0) throw new Error('Inclua as colunas Código e Descrição no CSV.');
      const itens=parsed.slice(1).filter(row=>row.some(cell=>cell.trim())).map((row,i)=>({codigoOrigem:row[col.codigo]||String(i+1),empresaOrigem:this.cell(row,col.empresa),descricao:row[col.descricao]||'',numeroDocumento:this.cell(row,col.doc),favorecido:this.cell(row,col.favorecido),tipoDocumento:this.cell(row,col.tipoDoc),dataEmissao:this.data(this.cell(row,col.emissao)),dataVencimento:this.data(this.cell(row,col.vencimento)),dataPagamento:this.data(this.cell(row,col.pagamento)),situacao:this.cell(row,col.situacao),valor:this.valor(this.cell(row,col.valor))}));
      if(itens.some(x=>!x.descricao)) throw new Error('Toda linha importada precisa ter uma descrição.');
      this.service.importarLancamentosMigrados(this.tipo,itens).subscribe({next:r=>{this.toast.add({severity:'success',summary:'Importação concluída',detail:`${r.inseridos} inseridos; ${r.duplicados} duplicados ignorados.`});this.carregar();},error:e=>this.toast.add({severity:'error',summary:'Erro',detail:e?.error?.message||'Falha ao importar.'})});
    } catch(e:any) { this.toast.add({severity:'error',summary:'CSV inválido',detail:e?.message||'Não foi possível ler o arquivo.'}); }
    (event.target as HTMLInputElement).value='';
  }
  private cell(row:string[],i:number):string|null { return i<0||!row[i]?.trim()?null:row[i].trim(); }
  private normalizar(x:string):string { return x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,''); }
  private data(x:string|null):string|null { if(!x)return null; const m=x.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/); if(m)return `${m[3]}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`; const d=new Date(x); return Number.isNaN(d.getTime())?null:d.toISOString().slice(0,10); }
  private valor(x:string|null):number|null { if(!x)return null; const n=Number(x.replace(/R\$/g,'').trim().replace(/\.(?=\d{3}(?:\D|$))/g,'').replace(',','.')); return Number.isFinite(n)?n:null; }
  private parseCsv(text:string):string[][] { const delimiter=(text.split(/\r?\n/,1)[0].match(/;/g)||[]).length>(text.split(/\r?\n/,1)[0].match(/,/g)||[]).length?';':','; const rows:string[][]=[]; let row:string[]=[], cell='', quoted=false; for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}else if(c===delimiter&&!quoted){row.push(cell);cell='';}else if((c==='\n'||c==='\r')&&!quoted){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell='';}else cell+=c;} if(cell||row.length){row.push(cell);rows.push(row);} return rows; }
}
