import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { DynamicDialogModule, DialogService } from 'primeng/dynamicdialog';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { NgxPermissionsService } from 'ngx-permissions';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { ConfirmationDialogComponent, NeriTechIcon } from '@shared/components';
import { QuestionamentoItemDialog } from './questionamento-item-dialog';
import { QuestionarioRequest, QuestionarioResponse, QuestionarioService, StatusPesquisa } from './questionario.service';
import { ItQuestionarioRequest, ItQuestionarioResponse, ItQuestionarioService, TipoItem } from './it-questionario.service';
import { PesquisaResultados } from './pesquisa-resultados';

export type TipoPergunta = 'UE' | 'ME' | 'CL' | 'CO';
export interface PerguntaItem { id?: number; texto: string; tipo: TipoPergunta; opcoes: string[]; }
export interface ModeloQuestionamento {
  id?: number; titulo: string; mensagemInicial: string; mensagemFinal: string;
  perguntas: PerguntaItem[]; statusPesquisa: StatusPesquisa; loading?: boolean;
}

@Component({
  selector: 'app-questionamento',
  standalone: true,
  imports: [CommonModule, FormsModule, DynamicDialogModule, ToastModule,
    ConfirmationDialogComponent, NeriTechIcon, PesquisaResultados],
  providers: [DialogService, MessageService, ConfirmationService],
  templateUrl: './questionamento.html',
  styleUrls: ['./questionamento.scss'],
})
export class Questionamento implements OnInit {
  private readonly dialog = inject(DialogService);
  private readonly confirmations = inject(ConfirmationService);
  private readonly messages = inject(MessageService);
  private readonly permissions = inject(NgxPermissionsService);
  private readonly questionnaires = inject(QuestionarioService);
  private readonly questions = inject(ItQuestionarioService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  get canManageResearch(): boolean {
    return !!this.permissions.getPermission('GERAL_CONFIG_SISTEMA') || !!this.permissions.getPermission('ADMIN');
  }
  get podeEditar(): boolean { return this.canManageResearch && this.modelo?.statusPesquisa === 'DRAFT'; }
  get filteredModelos(): ModeloQuestionamento[] {
    const query = this.searchTerm.trim().toLocaleLowerCase('pt-BR');
    return query ? this.modelos.filter(item => item.titulo.toLocaleLowerCase('pt-BR').includes(query)) : this.modelos;
  }

  modo: 'lista' | 'formulario' = 'lista';
  aba: 'pesquisa' | 'sintetica' | 'individual' = 'pesquisa';
  modelos: ModeloQuestionamento[] = [];
  modelo?: ModeloQuestionamento;
  loading = false;
  loadingDetalhe = false;
  saving = false;
  loadError = '';
  formError = '';
  searchTerm = '';
  colunasAbertas = false;
  mostrarTitulo = true;
  mostrarNumeroQuestoes = true;

  readonly statusLabels: Record<StatusPesquisa, string> = {
    DRAFT: 'Rascunho', PUBLISHED: 'Publicado', PAUSED: 'Pausado', CLOSED: 'Encerrado',
  };

  ngOnInit(): void {
    this.route.queryParamMap.subscribe(params => {
      const raw = params.get('id');
      if (raw === null) {
        this.modo = 'lista';
        this.modelo = undefined;
        this.loadList();
        return;
      }
      if (!/^\d+$/.test(raw) || Number(raw) <= 0 || !Number.isSafeInteger(Number(raw))) {
        this.modo = 'formulario';
        this.modelo = undefined;
        this.loadError = 'O identificador da pesquisa é inválido.';
        return;
      }
      this.loadDetails(Number(raw));
    });
  }

  private mapTipo(tipo: TipoItem): TipoPergunta {
    if (tipo === 'SN' || tipo === 'UE') return 'UE';
    if (tipo === 'ME') return 'ME';
    if (tipo === 'AV' || tipo === 'CL') return 'CL';
    return 'CO';
  }

  tipoLabel(tipo: TipoPergunta): string {
    return ({ UE: 'Única escolha', ME: 'Múltipla escolha', CL: 'Classificação', CO: 'Comentário' })[tipo];
  }

  private mapPerguntas(items: ItQuestionarioResponse[]): PerguntaItem[] {
    return items.map(item => ({
      id: item.id,
      texto: item.dsItQuestionario,
      tipo: this.mapTipo(item.tpItQuestionario),
      opcoes: item.opcoes || (item.tpItQuestionario === 'SN' ? ['Sim', 'Não'] : []),
    }));
  }

  loadList(): void {
    this.loading = true;
    this.loadError = '';
    this.questionnaires.list({ page: 0, size: 200, sort: 'dsQuestionario,asc' }).subscribe({
      next: page => {
        const models = (page.content || []).map(item => this.toModel(item));
        if (!models.length) {
          this.modelos = [];
          this.loading = false;
          return;
        }
        forkJoin(models.map(model => this.questions.listPorQuestionario(model.id!))).subscribe({
          next: lists => {
            this.modelos = models.map((model, index) => ({ ...model, perguntas: this.mapPerguntas(lists[index] || []), loading: false }));
            this.loading = false;
          },
          error: () => {
            this.modelos = models.map(model => ({ ...model, loading: false }));
            this.loading = false;
          },
        });
      },
      error: err => {
        this.loading = false;
        this.loadError = err?.status === 403 ? 'Seu perfil não tem permissão para consultar pesquisas.'
          : 'Não foi possível carregar as pesquisas. Tente novamente.';
      },
    });
  }

  private loadDetails(id: number): void {
    this.modo = 'formulario';
    this.loadingDetalhe = true;
    this.modelo = undefined;
    this.loadError = '';
    this.formError = '';
    this.aba = 'pesquisa';
    this.questionnaires.getById(id).subscribe({
      next: item => {
        const modelo = this.toModel(item);
        this.questions.listPorQuestionario(id).subscribe({
          next: items => {
            this.modelo = { ...modelo, perguntas: this.mapPerguntas(items) };
            this.loadingDetalhe = false;
          },
          error: () => {
            this.modelo = { ...modelo, perguntas: [] };
            this.loadingDetalhe = false;
            this.formError = 'Não foi possível carregar as questões desta pesquisa.';
          },
        });
      },
      error: err => {
        this.loadingDetalhe = false;
        this.loadError = err?.status === 403 ? 'Seu perfil não tem permissão para consultar esta pesquisa.'
          : 'Não foi possível carregar esta pesquisa.';
      },
    });
  }

  private toModel(item: QuestionarioResponse): ModeloQuestionamento {
    return {
      id: item.id, titulo: item.dsQuestionario, mensagemInicial: item.mensagemInicial || '',
      mensagemFinal: item.mensagemFinal || '', perguntas: [], statusPesquisa: item.statusPesquisa || 'DRAFT',
    };
  }

  incluirModelo(): void {
    if (!this.canManageResearch) return this.avisoPermissao();
    this.modelo = { titulo: '', mensagemInicial: '', mensagemFinal: '', perguntas: [], statusPesquisa: 'DRAFT' };
    this.modo = 'formulario';
    this.aba = 'pesquisa';
    this.formError = '';
    this.router.navigate([], { relativeTo: this.route, queryParams: { id: null }, queryParamsHandling: 'merge' });
  }

  abrirEditar(modelo: ModeloQuestionamento): void {
    if (modelo.id == null) return;
    this.router.navigate([], { relativeTo: this.route, queryParams: { id: modelo.id }, queryParamsHandling: 'merge' });
  }

  voltarLista(): void {
    this.router.navigate([], { relativeTo: this.route, queryParams: { id: null }, queryParamsHandling: 'merge' });
  }

  salvarModelo(): void {
    const modelo = this.modelo;
    if (!modelo || !this.podeEditar || this.saving) return;
    const titulo = modelo.titulo.trim();
    if (titulo.length < 2 || titulo.length > 255) {
      this.formError = 'A descrição deve conter entre 2 e 255 caracteres.';
      return;
    }
    this.formError = '';
    this.saving = true;
    const payload: QuestionarioRequest = {
      empresaId: 0,
      dsQuestionario: titulo,
      mensagemInicial: modelo.mensagemInicial.trim(),
      mensagemFinal: modelo.mensagemFinal.trim(),
      snAtivo: true,
    };
    if (modelo.id != null) {
      this.questionnaires.update(modelo.id, payload).subscribe({
        next: item => {
          this.saving = false;
          this.modelo = { ...this.toModel(item), perguntas: modelo.perguntas };
          this.messages.add({ severity: 'success', summary: 'Pesquisa salva', detail: 'As alterações foram gravadas.' });
          this.loadList();
        },
        error: err => {
          this.saving = false;
          this.formError = err?.error?.message || 'Não foi possível salvar a pesquisa.';
        },
      });
      return;
    }
    this.questionnaires.create(payload).subscribe({
      next: created => {
        this.modelo = { ...this.toModel(created), perguntas: modelo.perguntas };
        const requests = modelo.perguntas.map(question => this.questions.create(this.questionPayload(created.id, question)));
        (requests.length ? forkJoin(requests) : of([])).subscribe({
          next: () => {
            this.saving = false;
            this.messages.add({ severity: 'success', summary: 'Pesquisa criada', detail: 'A pesquisa e suas questões foram gravadas.' });
            this.abrirEditar({ ...this.modelo!, id: created.id });
          },
          error: err => {
            this.saving = false;
            this.formError = err?.error?.message || 'A pesquisa foi criada, mas uma questão não foi salva. Revise o rascunho e tente novamente.';
            this.loadDetails(created.id);
          },
        });
      },
      error: err => {
        this.saving = false;
        this.formError = err?.error?.message || 'Não foi possível criar a pesquisa.';
      },
    });
  }

  private questionPayload(questionarioId: number, pergunta: PerguntaItem): ItQuestionarioRequest {
    return { questionarioId, dsItQuestionario: pergunta.texto.trim(), tpItQuestionario: pergunta.tipo, opcoes: pergunta.opcoes || [] };
  }

  incluirPergunta(): void { this.abrirDialogoPergunta(); }

  editarPergunta(index: number): void {
    if (!this.podeEditar) return;
    this.abrirDialogoPergunta(index);
  }

  private abrirDialogoPergunta(index?: number): void {
    if (!this.podeEditar || !this.modelo) return this.avisoPermissao();
    const pergunta = index == null ? undefined : this.modelo.perguntas[index];
    const ref = this.dialog.open(QuestionamentoItemDialog, {
      header: pergunta ? 'Editar questão' : 'Adicionar questão', width: '780px',
      closable: true, dismissableMask: true, styleClass: 'research-question-dialog-shell',
      data: pergunta,
    });
    ref?.onClose?.subscribe((result: PerguntaItem | undefined) => {
      if (!result || !this.modelo) return;
      if (index != null && pergunta) {
        if (pergunta.id == null) {
          this.modelo.perguntas[index] = { ...pergunta, ...result };
          this.modelo = { ...this.modelo, perguntas: [...this.modelo.perguntas] };
        } else {
          this.questions.update(pergunta.id, this.questionPayload(this.modelo.id!, result)).subscribe({
            next: saved => {
              this.modelo!.perguntas[index] = this.mapPerguntas([saved])[0];
              this.modelo = { ...this.modelo!, perguntas: [...this.modelo!.perguntas] };
            },
            error: err => this.formError = err?.error?.message || 'Não foi possível atualizar a questão.',
          });
        }
        return;
      }
      if (this.modelo.id == null) {
        this.modelo = { ...this.modelo, perguntas: [...this.modelo.perguntas, result] };
      } else {
        this.questions.create(this.questionPayload(this.modelo.id, result)).subscribe({
          next: saved => this.modelo = { ...this.modelo!, perguntas: [...this.modelo!.perguntas, this.mapPerguntas([saved])[0]] },
          error: err => this.formError = err?.error?.message || 'Não foi possível adicionar a questão.',
        });
      }
    });
  }

  removerPergunta(index: number): void {
    if (!this.podeEditar || !this.modelo) return this.avisoPermissao();
    const pergunta = this.modelo.perguntas[index];
    this.confirmations.confirm({ title: 'Excluir questão', message: `Excluir a questão “${pergunta.texto}”?`,
      confirmText: 'Excluir', cancelText: 'Cancelar', type: 'danger', icon: 'delete' }).subscribe(confirmado => {
      if (!confirmado) return;
      if (pergunta.id == null) {
        this.modelo = { ...this.modelo!, perguntas: this.modelo!.perguntas.filter((_, i) => i !== index) };
        return;
      }
      this.questions.delete(pergunta.id).subscribe({
        next: () => this.modelo = { ...this.modelo!, perguntas: this.modelo!.perguntas.filter(item => item.id !== pergunta.id) },
        error: err => this.formError = err?.error?.message || 'Não foi possível excluir a questão.',
      });
    });
  }

  removerModelo(modelo: ModeloQuestionamento): void {
    if (!this.canManageResearch || modelo.id == null || modelo.statusPesquisa !== 'DRAFT') return this.avisoPermissao();
    this.confirmations.confirm({ title: 'Excluir pesquisa',
      message: 'Excluir esta pesquisa e suas questões? Pesquisas com respostas ou já publicadas não podem ser excluídas.',
      confirmText: 'Excluir', cancelText: 'Cancelar', type: 'danger', icon: 'delete' }).subscribe(confirmado => {
      if (!confirmado || modelo.id == null) return;
      this.questionnaires.delete(modelo.id).subscribe({
        next: () => {
          this.messages.add({ severity: 'success', summary: 'Pesquisa excluída', detail: 'A pesquisa foi removida.' });
          if (this.modelo?.id === modelo.id) this.voltarLista();
          this.loadList();
        },
        error: err => this.messages.add({ severity: 'error', summary: 'Não foi possível excluir',
          detail: err?.error?.message || 'A pesquisa pode ter respostas ou não estar em rascunho.' }),
      });
    });
  }

  mudarEtapa(action: 'publicar' | 'pausar' | 'retomar' | 'encerrar'): void {
    if (!this.modelo?.id || !this.canManageResearch) return;
    const executar = () => this.questionnaires.mudarStatus(this.modelo!.id!, action).subscribe({
      next: item => {
        this.modelo = { ...this.modelo!, statusPesquisa: item.statusPesquisa };
        this.messages.add({ severity: 'success', summary: 'Status atualizado', detail: this.statusLabels[item.statusPesquisa] });
        this.loadList();
      },
      error: err => this.messages.add({ severity: 'error', summary: 'Ação não concluída',
        detail: err?.error?.message || 'Verifique as questões e o status atual da pesquisa.' }),
    });
    if (action !== 'encerrar') { executar(); return; }
    this.confirmations.confirm({ title: 'Encerrar pesquisa',
      message: 'A pesquisa será encerrada definitivamente; as respostas serão preservadas.',
      confirmText: 'Encerrar pesquisa', cancelText: 'Cancelar', type: 'danger', icon: 'warning' })
      .subscribe(confirmed => { if (confirmed) executar(); });
  }

  private avisoPermissao(): void {
    this.messages.add({ severity: 'warn', summary: 'Acesso restrito', detail: 'Seu perfil pode consultar, mas não gerenciar pesquisas.' });
  }
}
