import { CommonModule } from '@angular/common';
import { Component, DestroyRef, ElementRef, ViewChild, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { debounceTime, distinctUntilChanged, finalize, firstValueFrom, Subject } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { isValidCnpj } from '@shared/utils/validators';
import {
  FiltrosSeguradoras, Seguradora, SeguradoraForm, SeguradoraService
} from './seguradora.service';

type Drawer = 'cadastro' | 'filtro' | null;
type Situacao = '' | 'ativo' | 'inativo';
const UFS = new Set(['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO']);

@Component({
  selector: 'nt-seguradoras',
  standalone: true,
  imports: [CommonModule, FormsModule, ToastModule],
  templateUrl: './seguradoras.html',
  styleUrls: ['./seguradoras.scss']
})
export class SeguradorasComponent implements OnInit {
  private readonly api = inject(SeguradoraService);
  private readonly notificacoes = inject(MessageService);
  private readonly confirmacoes = inject(ConfirmationService);
  private readonly http = inject(HttpClient);
  private readonly destroyed = inject(DestroyRef);
  private readonly buscaAlterada = new Subject<string>();
  @ViewChild('cnpjInput') cnpjInput?: ElementRef<HTMLInputElement>;
  @ViewChild('seguradoraDialog') seguradoraDialog?: ElementRef<HTMLDialogElement>;

  items: Seguradora[] = [];
  page = 0;
  size = 20;
  total = 0;
  busca = '';
  loading = false;
  saving = false;
  exporting = false;
  error = '';
  formError = '';
  drawer: Drawer = null;
  selected: Seguradora | null = null;
  form: SeguradoraForm = this.vazio();
  filtroCnpj = '';
  filtroNome = '';
  filtroFantasia = '';
  filtroSituacao: Situacao = '';
  filtroRascunho: { cnpj: string; nome: string; fantasia: string; situacao: Situacao } =
    { cnpj: '', nome: '', fantasia: '', situacao: '' };
  private requestSeq = 0;
  private cityRequestSeq = 0;
  cidades: string[] = [];
  buscandoCidades = false;
  cidadesErro = '';
  readonly estados: ReadonlyArray<readonly [string, string]> = [
    ['AC','Acre'],['AL','Alagoas'],['AP','Amapá'],['AM','Amazonas'],['BA','Bahia'],['CE','Ceará'],
    ['DF','Distrito Federal'],['ES','Espírito Santo'],['GO','Goiás'],['MA','Maranhão'],['MT','Mato Grosso'],
    ['MS','Mato Grosso do Sul'],['MG','Minas Gerais'],['PA','Pará'],['PB','Paraíba'],['PR','Paraná'],
    ['PE','Pernambuco'],['PI','Piauí'],['RJ','Rio de Janeiro'],['RN','Rio Grande do Norte'],
    ['RS','Rio Grande do Sul'],['RO','Rondônia'],['RR','Roraima'],['SC','Santa Catarina'],
    ['SP','São Paulo'],['SE','Sergipe'],['TO','Tocantins']
  ];

  ngOnInit(): void {
    this.buscaAlterada.pipe(debounceTime(280), distinctUntilChanged(),
      takeUntilDestroyed(this.destroyed)).subscribe(() => this.listar(true));
    this.listar();
  }

  private vazio(): SeguradoraForm {
    return {
      cnpj: '', razaoSocial: '', nomeFantasia: '', inscricaoEstadual: '',
      inscricaoMunicipal: '', email: '', observacoes: '', margemRefatoramento: null,
      site: '', estado: '', cidade: '', retencaoIss: false, ativo: true
    };
  }

  get filtros(): FiltrosSeguradoras {
    return { cnpj: this.filtroCnpj, nome: this.filtroNome, nomeFantasia: this.filtroFantasia };
  }

  get cnpjValido(): boolean {
    return isValidCnpj(this.form.cnpj ?? '');
  }

  get formularioValido(): boolean {
    const email = (this.form.email ?? '').trim();
    const site = (this.form.site ?? '').trim();
    const estado = (this.form.estado ?? '').trim();
    const cidade = (this.form.cidade ?? '').trim();
    const margem = this.form.margemRefatoramento;
    return this.cnpjValido && !!this.form.razaoSocial?.trim() && !!estado &&
      this.form.razaoSocial.trim().length <= 255 &&
      (!email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) &&
      (!site || /^https?:\/\/[^\s.]+(?:\.[^\s]+|:\d+)(?:\/\S*)?$/i.test(site)) &&
      UFS.has(estado.toUpperCase()) && (!cidade || !!estado) &&
      (margem == null || (Number(margem) >= 0 && Number(margem) <= 100));
  }

  formatarCnpj(value: string): string {
    const digits = (value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 14);
    if (digits.length <= 2) return digits;
    if (digits.length <= 5) return digits.slice(0, 2) + '.' + digits.slice(2);
    if (digits.length <= 8) return digits.slice(0, 2) + '.' + digits.slice(2, 5) + '.' + digits.slice(5);
    if (digits.length <= 12) return digits.slice(0, 2) + '.' + digits.slice(2, 5) + '.' + digits.slice(5, 8) + '/' + digits.slice(8);
    return digits.slice(0, 2) + '.' + digits.slice(2, 5) + '.' + digits.slice(5, 8) + '/' + digits.slice(8, 12) + '-' + digits.slice(12);
  }

  alterarCnpj(value: string): void { this.form.cnpj = this.formatarCnpj(value); }
  alterarFiltroCnpj(value: string): void { this.filtroRascunho.cnpj = this.formatarCnpj(value); }
  buscaDigitada(): void { this.buscaAlterada.next(this.busca); }

  listar(reset = false): void {
    if (reset) this.page = 0;
    const seq = ++this.requestSeq;
    this.loading = true; this.error = '';
    const ativo = this.filtroSituacao === '' ? undefined : this.filtroSituacao === 'ativo';
    this.api.listar(this.page, this.size, this.busca, ativo, this.filtros)
      .pipe(finalize(() => { if (seq === this.requestSeq) this.loading = false; }))
      .subscribe({
        next: res => {
          if (seq !== this.requestSeq) return;
          this.items = res.content ?? [];
          this.total = res.totalElements ?? 0;
        },
        error: err => {
          if (seq !== this.requestSeq) return;
          this.items = []; this.total = 0; this.error = this.descreverErro(err);
        }
      });
  }

  mudarPagina(delta: number): void {
    const next = this.page + delta;
    if (next < 0 || next * this.size >= this.total || this.loading) return;
    this.page = next; this.listar();
  }

  novo(): void {
    this.selected = null; this.form = this.vazio();
    this.formError = ''; this.drawer = 'cadastro';
    this.abrirDialogo();
  }

  editar(item: Seguradora): void {
    this.formError = '';
    this.api.obter(item.id).subscribe({
      next: value => {
        this.selected = value;
        this.form = {
          cnpj: this.formatarCnpj(value.cnpj),
          razaoSocial: value.razaoSocial,
          nomeFantasia: value.nomeFantasia ?? '',
          inscricaoEstadual: value.inscricaoEstadual ?? '',
          inscricaoMunicipal: value.inscricaoMunicipal ?? '',
          email: value.email ?? '',
          observacoes: value.observacoes ?? '',
          margemRefatoramento: value.margemRefatoramento,
          site: value.site ?? '', estado: (value.estado ?? '').toUpperCase(), cidade: value.cidade ?? '', retencaoIss: !!value.retencaoIss, ativo: value.ativo
        };
        if (this.form.estado) this.carregarCidades(this.form.estado);
        this.drawer = 'cadastro';
        this.abrirDialogo();
      },
      error: err => this.error = this.descreverErro(err)
    });
  }

  mudarEstado(estado: string): void {
    this.form.estado = estado;
    this.form.cidade = '';
    this.carregarCidades(estado);
  }

  private carregarCidades(uf: string): void {
    const request = ++this.cityRequestSeq;
    this.cidades = [];
    this.cidadesErro = '';
    if (!this.estados.some(([sigla]) => sigla === uf)) return;
    this.buscandoCidades = true;
    this.http.get<Array<{ id: number; nome: string }>>(
      `https://servicodados.ibge.gov.br/api/v1/localidades/estados/${encodeURIComponent(uf)}/municipios`
    ).pipe(finalize(() => { if (request === this.cityRequestSeq) this.buscandoCidades = false; }))
      .subscribe({
        next: items => {
          if (request !== this.cityRequestSeq) return;
          this.cidades = items.map(item => item.nome).sort((a, b) => a.localeCompare(b, 'pt-BR'));
        },
        error: () => {
          if (request !== this.cityRequestSeq) return;
          this.cidadesErro = 'Não foi possível carregar as cidades. Digite a cidade para continuar.';
        }
      });
  }

  abrirFiltro(): void {
    this.filtroRascunho = { cnpj: this.filtroCnpj, nome: this.filtroNome, fantasia: this.filtroFantasia, situacao: this.filtroSituacao };
    this.formError = ''; this.drawer = 'filtro'; this.abrirDialogo();
  }
  private abrirDialogo(): void {
    setTimeout(() => {
      const dialogo = this.seguradoraDialog?.nativeElement;
      if (!dialogo || !this.drawer) return;
      if (!dialogo.open) dialogo.showModal();
      const campoFoco = this.drawer === 'cadastro'
        ? this.cnpjInput?.nativeElement
        : dialogo.querySelector<HTMLInputElement>('.drawer-form input');
      campoFoco?.focus();
    });
  }
  cancelarDialogo(evento: Event): void { evento.preventDefault(); this.fechar(); }
  fechar(): void {
    if (this.saving) return;
    if (this.seguradoraDialog?.nativeElement.open) this.seguradoraDialog.nativeElement.close();
    this.drawer = null; this.formError = '';
  }
  aplicarFiltro(): void {
    this.filtroCnpj = this.filtroRascunho.cnpj;
    this.filtroNome = this.filtroRascunho.nome;
    this.filtroFantasia = this.filtroRascunho.fantasia;
    this.filtroSituacao = this.filtroRascunho.situacao;
    this.fechar(); this.listar(true);
  }
  resetarFiltro(): void {
    this.filtroCnpj = ''; this.filtroNome = ''; this.filtroFantasia = ''; this.filtroSituacao = '';
    this.fechar(); this.listar(true);
  }

  salvar(): void {
    if (this.saving) return;
    if (!this.formularioValido) { this.formError = 'Revise CNPJ, razão social, estado (UF), e-mail, site e margem.'; return; }
    this.saving = true; this.formError = '';
    if (this.selected?.ativo && !this.form.ativo) {
      this.seguradoraDialog?.nativeElement.close();
      this.confirmacoes.confirm({
        title: 'Desativar seguradora',
        message: `Deseja desativar “${this.selected.nomeFantasia || this.selected.razaoSocial}”? Ela não poderá ser usada em novos atendimentos. Os vínculos anteriores serão preservados.`,
        confirmText: 'Desativar', cancelText: 'Cancelar', type: 'warning', icon: 'warning'
      }).pipe(takeUntilDestroyed(this.destroyed)).subscribe(confirmado => {
        if (confirmado) this.salvarDados();
        else { this.saving = false; this.abrirDialogo(); }
      });
      return;
    }
    this.salvarDados();
  }

  private salvarDados(): void {
    const payload: SeguradoraForm = {
      ...this.form,
      cnpj: this.form.cnpj.replace(/[.\/-]/g, '').toUpperCase(),
      razaoSocial: this.form.razaoSocial.trim(),
      nomeFantasia: this.form.nomeFantasia?.trim() ?? '',
      email: this.form.email?.trim() ?? '',
      site: this.form.site?.trim() ?? '',
      estado: this.form.estado?.trim().toUpperCase() ?? null
    };
    const req = this.selected
      ? this.api.editar(this.selected.id, payload, this.selected.versao)
      : this.api.criar(payload);
    req.pipe(finalize(() => this.saving = false)).subscribe({
      next: () => {
        if (this.seguradoraDialog?.nativeElement.open) this.seguradoraDialog.nativeElement.close();
        this.drawer = null; this.selected = null;
        this.notificacoes.add({ severity: 'success', summary: 'Sucesso', detail: 'Seguradora salva com sucesso.' });
        this.listar(true);
      },
      error: err => {
        this.formError = this.descreverErro(err);
        this.abrirDialogo();
      }
    });
  }

  excluir(item: Seguradora): void {
    this.confirmacoes.confirm({
      title: 'Excluir seguradora',
      message: `Deseja excluir a seguradora “${item.nomeFantasia || item.razaoSocial}”? Esta ação é definitiva. Seguradoras vinculadas a atendimentos não podem ser excluídas.`,
      confirmText: 'Sim, excluir', cancelText: 'Cancelar', type: 'warning', icon: 'warning'
    }).subscribe(confirmado => {
      if (!confirmado) return;
      this.api.excluir(item.id).subscribe({
        next: () => {
          this.notificacoes.add({ severity: 'success', summary: 'Sucesso', detail: 'Seguradora excluída.' });
          this.listar(true);
        },
        error: err => this.notificacoes.add({
          severity: 'error', summary: 'Não foi possível excluir', detail: this.descreverErro(err)
        })
      });
    });
  }

  async relatorio(): Promise<void> {
    if (this.exporting) return;
    this.exporting = true; this.error = '';
    try {
      const situacao = this.filtroSituacao === '' ? undefined : this.filtroSituacao === 'ativo';
      const registros: Seguradora[] = [];
      let page = 0;
      while (true) {
        const res = await firstValueFrom(this.api.listar(page, 100, this.busca, situacao, this.filtros));
        registros.push(...(res.content ?? []));
        page++;
        if (page >= res.totalPages) break;
      }
      const csvRow = (values: string[]) => values.map(v =>
        '"' + (/^\s*[=+\-@\t\r]/.test(v) ? "'" + v : v).replace(/"/g, '""') + '"').join(';');
      const rows = [
        csvRow(['Seguradora', 'CNPJ', 'E-mail', 'Website']),
        ...registros.map(s => csvRow([
          s.nomeFantasia || s.razaoSocial, s.cnpj ?? '', s.email ?? '', s.site ?? ''
        ]))
      ];
      const link = document.createElement('a');
      const url = URL.createObjectURL(new Blob(['\uFEFF' + rows.join('\r\n')], { type: 'text/csv;charset=utf-8' }));
      try { link.href = url; link.download = 'seguradoras-neritech.csv'; link.click(); }
      finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
    } catch (err) {
      this.error = this.descreverErro(err);
    } finally { this.exporting = false; }
  }

  private descreverErro(err: any): string {
    if (err?.status === 403) return 'Você não tem permissão para esta operação (403).';
    if (err?.status === 409) return err.error?.detail ?? 'CNPJ já cadastrado, registro alterado ou seguradora vinculada a atendimentos (409).';
    if (err?.status === 422 || err?.status === 400) return err.error?.message ?? 'Dados inválidos. Revise os campos (422).';
    if (err?.status === 0) return 'Sem conexão com o servidor. Verifique a rede e tente novamente.';
    return 'Não foi possível concluir a operação. Tente novamente.';
  }
}
