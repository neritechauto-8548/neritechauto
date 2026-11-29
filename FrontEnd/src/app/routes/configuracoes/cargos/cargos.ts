import { AbasGestaoPessoas } from '../abas-gestao-pessoas';
import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, OnDestroy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { A11yModule } from '@angular/cdk/a11y';
import { MessageService } from 'primeng/api';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { Subscription, Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { CargoRequest, CargoResponse, CargoService } from './cargo.service';

@Component({
  selector: 'app-cargos',
  standalone: true,
  imports: [CommonModule, FormsModule, AbasGestaoPessoas, A11yModule],
  template: `
    <main class="nt-gestao-pessoas-page min-h-screen space-y-4 bg-[#f7f8fa] px-4 py-5 sm:px-6 lg:px-8">
      <app-abas-gestao-pessoas />
      <header class="flex items-center justify-between gap-3">
        <h1 class="text-[28px] font-semibold tracking-tight text-[#101828]">Cargos <span aria-label="Ajuda" title="Cargos da empresa autenticada" class="align-middle text-[15px] text-[#18328A]">⬡</span></h1>
        <button type="button" (click)="abrirNovo()" class="rounded-lg bg-[#83ef47] px-5 py-2.5 text-[13px] font-medium text-[#102000] hover:bg-[#74e635]">＋ &nbsp;Novo cargo</button>
      </header>
      <label class="relative block">
        <span class="sr-only">Pesquisar cargos</span>
        <span class="pointer-events-none absolute left-3 top-2.5 text-[#94a3b8]">⌕</span>
        <input type="search" [ngModel]="busca" (ngModelChange)="alterarBusca($event)" placeholder="Pesquisar cargos"
          class="h-10 w-full rounded-lg border border-[#ccd4df] bg-white pl-10 pr-3 text-[13px] outline-none focus:border-[#18328A]"/>
      </label>
      <label class="flex w-fit items-center gap-2 text-[13px]">
        Situação
        <select [ngModel]="filtroSituacao" (ngModelChange)="filtrarSituacao($event)" class="rounded-lg border border-slate-300 bg-white p-2">
          <option value="todos">Todos</option><option value="ativos">Ativos</option><option value="inativos">Inativos</option>
        </select>
      </label>
      <p *ngIf="aviso" role="status" class="rounded-lg bg-blue-50 p-3 text-[13px] text-[#18328A]">{{ aviso }}</p>
      <section aria-label="Listagem de cargos" class="overflow-hidden rounded-lg border border-[#e1e5eb] bg-white shadow-sm">
        <div *ngIf="carregando" role="status" class="p-10 text-center text-[13px] text-slate-500">Carregando cargos...</div>
        <p *ngIf="erro && !carregando" role="alert" class="p-8 text-center text-red-700">{{ erro }} <button type="button" (click)="carregar()" class="underline">Tentar novamente</button></p>
        <div *ngIf="!carregando && !erro" class="overflow-x-auto">
          <table class="w-full min-w-[520px] text-left text-[13px]">
            <thead class="border-b border-[#e1e5eb] text-[#8190a3]"><tr>
              <th scope="col" class="w-[38%] px-4 py-4 font-medium">Descrição</th>
              <th scope="col" class="w-[30%] px-4 py-4 font-medium">Código</th>
              <th scope="col" class="px-4 py-4 font-medium">Tipo</th>
              <th scope="col" class="px-4 py-4 font-medium">Situação</th>
              <th scope="col" class="w-[100px] px-4 py-4 text-right font-medium">Ações</th>
            </tr></thead>
            <tbody class="divide-y divide-[#e1e5eb]">
              <tr *ngFor="let cargo of cargos" class="hover:bg-[#f7f9fb]">
                <td class="px-4 py-4"><button type="button" (click)="abrirEdicao(cargo)" class="text-[#18328A] hover:underline">{{ cargo.nome }}</button></td>
                <td class="px-4 py-4">{{ cargo.codigoCbo || '—' }}</td>
                <td class="px-4 py-4">{{ cargo.tipo || '—' }}</td>
                <td class="px-4 py-4">{{ cargo.ativo === false ? 'Inativo' : 'Ativo' }}</td>
                <td class="px-4 py-2 text-right"><button type="button" (click)="excluir(cargo)" [disabled]="excluindoId!==null" [attr.aria-label]="'Excluir cargo ' + cargo.nome" title="Excluir cargo" class="inline-flex h-8 w-8 items-center justify-center rounded-md text-red-600 hover:bg-red-50 disabled:opacity-50"><svg class="h-[17px] w-[17px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M5 7l1 14h12l1-14M9 7V4h6v3"/></svg></button></td>
              </tr>
              <tr *ngIf="cargos.length===0"><td colspan="5" class="h-[122px] text-center text-[#8c98a8]">▧ &nbsp;Não há dados</td></tr>
            </tbody>
          </table>
        </div>
      </section>
      <nav *ngIf="paginas>1" aria-label="Paginação de cargos" class="flex justify-end gap-3 text-[13px]">
        <button type="button" (click)="pagina=pagina-1; carregar()" [disabled]="pagina===0||carregando" class="rounded-lg border border-slate-300 bg-white px-3 py-2 disabled:opacity-40">Anterior</button>
        <span class="self-center">{{ pagina+1 }} / {{ paginas }}</span>
        <button type="button" (click)="pagina=pagina+1; carregar()" [disabled]="pagina+1>=paginas||carregando" class="rounded-lg border border-slate-300 bg-white px-3 py-2 disabled:opacity-40">Próxima</button>
      </nav>
      <div *ngIf="modal" class="fixed inset-0 z-[80] flex items-center justify-center p-4">
        <button class="absolute inset-0 bg-black/80" type="button" (click)="fechar()" aria-label="Fechar modal"></button>
        <section role="dialog" aria-modal="true" aria-labelledby="cargo-titulo" cdkTrapFocus [cdkTrapFocusAutoCapture]="true"
          (keydown.escape)="fechar()" class="nt-gestao-pessoas-drawer relative w-full max-w-[780px] rounded-lg bg-white shadow-xl">
          <form (ngSubmit)="salvar()" #f="ngForm">
            <header class="px-4 pb-3 pt-5">
              <h2 id="cargo-titulo" class="text-[15px] font-semibold text-[#8591a1]">{{ idAtual ? 'Edição de cargo' : 'Cadastro de cargo' }}</h2>
              <p class="mt-1 text-[13px] text-[#8591a1]">Preencha as informações para {{ idAtual ? 'atualizar' : 'registrar' }} um cargo de trabalho</p>
            </header>
            <div class="mx-4 rounded-lg border border-[#d6dee9] p-4">
              <h3 class="mb-4 text-[14px] font-semibold text-[#8591a1]">Dados gerais</h3>
              <div class="grid grid-cols-1 gap-4 sm:grid-cols-[2fr_1fr]">
                <label class="flex flex-col gap-2 text-[13px] font-medium"><span>Descrição do cargo <span class="text-red-500">*</span></span>
                  <input name="nome" [(ngModel)]="form.nome" required minlength="2" maxlength="100" placeholder="Informe uma descrição do cargo"
                    class="h-11 w-full rounded-lg border border-[#cbd4df] px-3 font-normal focus:border-[#18328A]"/>
                </label>
                <label class="flex flex-col gap-2 text-[13px] font-medium">Código CBO
                  <input name="codigoCbo" [(ngModel)]="form.codigoCbo" maxlength="10" placeholder="Informe um código CBO"
                    class="h-11 w-full rounded-lg border border-[#cbd4df] px-3 font-normal focus:border-[#18328A]"/>
                </label>
              </div>
              <label class="mt-3 flex flex-col gap-1 text-[13px]">Descrição
                <textarea name="descricao" [(ngModel)]="form.descricao" class="rounded-lg border border-[#cbd4df] p-2"></textarea>
              </label>
              <label class="mt-3 flex items-center gap-2 text-[13px]">
                <input name="temComissao" type="checkbox" [(ngModel)]="form.temComissao" /> Permite comissões
              </label>
              @if (cargoInativo) {
                <label class="mt-3 flex items-center gap-2 text-[13px]">
                  <input name="ativo" type="checkbox" [(ngModel)]="form.ativo" /> Reativar cargo
                </label>
              }
            </div>
            <p *ngIf="erroFormulario" role="alert" class="mx-4 mt-3 text-[13px] text-red-700">{{ erroFormulario }}</p>
            <footer class="flex justify-end gap-3 px-4 pb-5 pt-5">
              <button type="button" (click)="fechar()" [disabled]="salvando" class="rounded-lg border border-[#cbd4df] px-5 py-2.5 text-[13px]">Cancelar</button>
              <button type="submit" [disabled]="f.invalid||salvando" class="rounded-lg bg-[#83ef47] px-5 py-2.5 text-[13px] font-medium text-[#102000] disabled:opacity-40">＋ &nbsp;{{ salvando ? 'Salvando...' : idAtual ? 'Salvar cargo' : 'Cadastrar cargo' }}</button>
            </footer>
          </form>
        </section>
      </div>
    </main>
  `
})
export class CargosComponent implements OnInit, OnDestroy {
  private readonly api=inject(CargoService);
  private readonly toast=inject(MessageService);
  private readonly confirmation=inject(ConfirmationService);
  private readonly busca$=new Subject<string>();
  private readonly assinatura=this.busca$.pipe(debounceTime(260), distinctUntilChanged()).subscribe(()=>{this.pagina=0;this.carregar();});
  cargos: CargoResponse[]=[];
  busca='';
  filtroSituacao = 'todos';
  pagina=0;
  paginas=1;
  carregando=false;
  salvando=false;
  excluindoId:number|null=null;
  erro='';
  aviso='';
  modal=false;
  idAtual:number|null=null;
  cargoInativo = false;
  form:CargoRequest={nome:'',codigoCbo:'',temComissao:false,ativo:true};
  erroFormulario='';
  ngOnInit():void{this.carregar();}
  ngOnDestroy():void{this.assinatura.unsubscribe();this.busca$.complete();}
  alterarBusca(v:string):void{this.busca=v;this.busca$.next(v);}
  filtrarSituacao(situacao: string): void {
    this.filtroSituacao = situacao;
    this.pagina = 0;
    this.carregar();
  }
  carregar():void{
    this.carregando=true;this.erro='';
    const ativo = this.filtroSituacao === 'todos' ? undefined : this.filtroSituacao === 'ativos';
    this.api.list({page:this.pagina,size:20,q:this.busca.trim()||undefined,ativo}).subscribe({
      next:p=>{this.cargos=p.content||[];this.paginas=Math.max(1,p.totalPages||1);this.carregando=false;},
      error:e=>{this.carregando=false;this.erro=e.status===403?'Você não tem permissão para consultar cargos.':'Não foi possível carregar os cargos.';}
    });
  }
  abrirNovo():void{this.idAtual=null;this.cargoInativo=false;this.form={nome:'',codigoCbo:'',temComissao:false,ativo:true};this.erroFormulario='';this.modal=true;}
  abrirEdicao(c:CargoResponse):void{
    this.idAtual=c.id;
    this.cargoInativo=c.ativo === false;
    this.form={nome:c.nome,descricao:c.descricao ?? '',codigoCbo:c.codigoCbo||'',temComissao:!!c.temComissao,ativo:c.ativo,versao:c.versao};
    this.erroFormulario='';this.modal=true;
  }
  fechar():void{if(!this.salvando)this.modal=false;}
  salvar():void{
    if(this.salvando)return;
    const nome=(this.form.nome||'').trim(),codigo=(this.form.codigoCbo||'').trim();
    if(nome.length<2){this.erroFormulario='Informe o nome do cargo.';return;}
    this.salvando=true;this.erroFormulario='';
    const payload={...this.form,nome,codigoCbo:codigo};
    (this.idAtual?this.api.atualizar(this.idAtual,payload):this.api.criar(payload)).subscribe({
      next:()=>{this.salvando=false;this.modal=false;this.aviso='';this.toast.add({severity:'success',summary:'Cargo salvo com sucesso.'});this.carregar();},
      error:e=>{this.salvando=false;this.toast.add({severity:'error',summary:e.error?.message || 'Não foi possível salvar o cargo.'});}
    });
  }
  excluir(cargo:CargoResponse):void{
    this.confirmation.confirm({
      title:'Excluir cargo',
      message:`Deseja excluir permanentemente o cargo “${cargo.nome}”? A exclusão só é possível para cargos sem vínculos.`,
      confirmText:'Excluir cargo',
      cancelText:'Cancelar',
      type:'danger',
      icon:'delete'
    }).subscribe(confirmado=>{
      if(!confirmado||this.excluindoId!==null)return;
      this.excluindoId=cargo.id;
      this.api.excluir(cargo.id).subscribe({
        next:()=>{
          this.excluindoId=null;
          if (this.pagina > 0 && this.cargos.length === 1 && this.cargos[0].id === cargo.id) this.pagina--;
          this.toast.add({severity:'success',summary:'Cargo excluído.'});
          this.carregar();
        },
        error:e=>{this.excluindoId=null;this.toast.add({severity:'error',summary:e.error?.message || 'Não foi possível excluir o cargo.'});}
      });
    });
  }
}
