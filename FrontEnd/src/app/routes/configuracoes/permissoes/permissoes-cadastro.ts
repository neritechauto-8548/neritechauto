import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, RouterModule, ActivatedRoute } from '@angular/router';
import { MessageService } from 'primeng/api';

import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { ToastModule } from 'primeng/toast';
import { PermissaoService, PermissaoResponse } from './permissao.service';
import { HttpErrorResponse } from '@angular/common/http';
import { NgxPermissionsService } from 'ngx-permissions';
import { environment } from '@env/environment';
import { ACESSO_USUARIOS } from '../usuarios/acesso-usuarios';

export interface GrupoPermissao {
  chave: string;
  permissoes: PermissaoResponse[];
}

@Component({
  selector: 'permissoes-cadastro',
  standalone: true,
  templateUrl: './permissoes-cadastro.html',
  styleUrls: ['./permissoes-cadastro.scss'],
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterModule,

    MatFormFieldModule,
    MatInputModule,
    MatCheckboxModule,
    MatButtonModule,
    MatIconModule,
    ToastModule,
  ],
})
export class PermissoesCadastro implements OnInit {
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  private readonly permissaoService = inject(PermissaoService);
  private readonly messageService = inject(MessageService);
  private readonly permissoes = inject(NgxPermissionsService);

  form: FormGroup = this.fb.group({
    nomePerfil: ['', [Validators.required, Validators.maxLength(50)]],
    descricao: ['', Validators.maxLength(255)],
    ativo: [true],
    permissoesSelecionadas: this.fb.group({})
  });

  isAdmin = false;
  grupos: GrupoPermissao[] = [];
  todasPermissoes: PermissaoResponse[] = [];
  gruposVisiveis: GrupoPermissao[] = [];
  buscaPermissao = '';
  gruposRecolhidos = new Set<string>();
  loading = true;
  funcaoId?: number;
  versao?: number;
  loadError = '';
  historico: Array<{ operacao: string; data: string }> = [];
  erroPermissao = '';
  nomeOriginal = '';
  permissoesOriginais = new Set<number>();

  private get administrador(): boolean {
    return environment.uxPreview || !!this.permissoes.getPermission('ADMIN');
  }

  podeDelegar(permissao: PermissaoResponse): boolean {
    return this.administrador || !!this.permissoes.getPermission(permissao.valor);
  }

  ngOnInit() {
    const nav = this.router.getCurrentNavigation();
    const state = (nav && nav.extras && (nav.extras.state as any)) || {};
    
    this.funcaoId = state.id || this.route.snapshot.params['id'];

    if (this.funcaoId) {
      if (state?.nome) {
        this.popularForm(state.nome, state.descricao, state.ativo, state.permissoes, state.sistema, state.versao);
      } else {
        this.carregarFuncao(this.funcaoId);
      }
    } else {
      this.carregarPermissoes();
    }
  }

  carregarFuncao(id: number) {
    this.permissaoService.getFuncao(id).subscribe({
      next: (f) => {
        this.popularForm(f.nome, f.descricao, f.ativo, f.permissoes, f.sistema, f.versao);
        this.permissaoService.historico(id).subscribe({ next: page => this.historico = page.content ?? [] });
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        this.loadError = error.status === 403 ? 'Você não tem permissão para acessar este perfil.' : 'Não foi possível carregar o perfil.';
      }
    });
  }

  popularForm(nome: string, descricao?: string, ativo?: boolean, permissoes?: PermissaoResponse[], sistema?: boolean, versao?: number) {
    this.nomeOriginal = nome;
    this.form.patchValue({
      nomePerfil: nome,
      descricao: descricao || '',
      ativo: ativo ?? true
    });
    this.isAdmin = !!sistema || (!this.administrador && (
      !this.permissoes.getPermission(ACESSO_USUARIOS.gerenciarPermissoes)
      || !!permissoes?.some(permissao => !this.podeDelegar(permissao))
    ));
    this.versao = versao;
    this.carregarPermissoes(permissoes);
  }

  carregarPermissoes(permissoesSalvas?: PermissaoResponse[]) {
    this.permissaoService.listPermissoes().subscribe({
      next: (permissoes) => {
        this.todasPermissoes = permissoes;
        const agrupadas = permissoes.reduce((acc, p) => {
          if (!acc[p.chave]) {
            acc[p.chave] = [];
          }
          acc[p.chave].push(p);
          return acc;
        }, {} as Record<string, PermissaoResponse[]>);

        this.grupos = Object.keys(agrupadas).map(chave => ({
          chave,
          permissoes: agrupadas[chave]
        }));
        this.gruposVisiveis = this.grupos;
        this.gruposRecolhidos.clear();
        this.permissoesOriginais = new Set((permissoesSalvas ?? []).map(permissao => permissao.id));

        // Cria os formControls dinamicamente e seta os valores se estiver editando
        const permissoesGroup = this.form.get('permissoesSelecionadas') as FormGroup;
        permissoes.forEach(p => {
          const isSelecionado = permissoesSalvas?.some(salva => salva.id === p.id) || false;
          permissoesGroup.addControl(p.valor, this.fb.control({value: isSelecionado, disabled: this.isAdmin || !this.podeDelegar(p)}));
        });

        this.loading = false;
      },
      error: () => {
        this.loading = false;
        this.loadError = 'Não foi possível carregar a matriz de permissões.';
      }
    });
  }

  get permissoesForm() {
    return this.form.get('permissoesSelecionadas') as FormGroup;
  }

  filtrarPermissoes(): void {
    const busca = this.buscaPermissao.trim().toLocaleLowerCase('pt-BR');
    this.erroPermissao = '';
    this.gruposVisiveis = this.grupos.map(grupo => ({
      ...grupo,
      permissoes: grupo.permissoes.filter(permissao => !busca
        || grupo.chave.toLocaleLowerCase('pt-BR').includes(busca)
        || permissao.descricao.toLocaleLowerCase('pt-BR').includes(busca)
        || permissao.valor.toLocaleLowerCase('pt-BR').includes(busca))
    })).filter(grupo => grupo.permissoes.length > 0);
  }

  grupoExpandido(chave: string): boolean { return !this.gruposRecolhidos.has(chave); }

  alternarGrupo(chave: string): void {
    if (this.gruposRecolhidos.has(chave)) this.gruposRecolhidos.delete(chave);
    else this.gruposRecolhidos.add(chave);
  }

  permissaoSelecionada(permissao: PermissaoResponse): boolean {
    return Boolean(this.permissoesForm.get(permissao.valor)?.value);
  }

  grupoSelecionado(grupo: GrupoPermissao): boolean {
    const disponiveis = grupo.permissoes.filter(permissao => this.isAdmin || this.podeDelegar(permissao));
    return disponiveis.length > 0 && disponiveis.every(permissao => this.permissaoSelecionada(permissao));
  }

  grupoParcialmenteSelecionado(grupo: GrupoPermissao): boolean {
    return !this.grupoSelecionado(grupo) && grupo.permissoes.some(permissao => this.permissaoSelecionada(permissao));
  }

  alternarPermissoesGrupo(grupo: GrupoPermissao, selecionada: boolean): void {
    grupo.permissoes.filter(permissao => this.podeDelegar(permissao))
      .forEach(permissao => this.permissoesForm.get(permissao.valor)?.setValue(selecionada));
    this.erroPermissao = '';
  }

  todasSelecionadas(): boolean {
    return this.grupos.length > 0 && this.grupos
      .filter(grupo => this.isAdmin || grupo.permissoes.some(permissao => this.podeDelegar(permissao)))
      .every(grupo => this.grupoSelecionado(grupo)) && this.algumaSelecionada();
  }

  algumasSelecionadas(): boolean {
    return this.algumaSelecionada() && !this.todasSelecionadas();
  }

  private algumaSelecionada(): boolean {
    return this.todasPermissoes.some(permissao => this.permissaoSelecionada(permissao));
  }

  alternarTodasPermissoes(selecionada: boolean): void {
    this.todasPermissoes.filter(permissao => this.podeDelegar(permissao))
      .forEach(permissao => this.permissoesForm.get(permissao.valor)?.setValue(selecionada));
    this.erroPermissao = '';
  }

  aoAlterarPermissao(): void { this.erroPermissao = ''; }

  resetar(): void {
    this.form.patchValue({ nomePerfil: this.nomeOriginal });
    this.todasPermissoes.forEach(permissao => this.permissoesForm.get(permissao.valor)
      ?.setValue(this.permissoesOriginais.has(permissao.id)));
    this.erroPermissao = '';
    this.buscaPermissao = '';
    this.filtrarPermissoes();
  }

  salvar() {
    if (this.isAdmin) return;
    
    if (this.form.invalid) {
      this.messageService.add({ severity: 'warn', summary: 'Aviso', detail: 'Por favor, preencha todos os campos obrigatórios' });
      return;
    }
    
    const quantidadeSelecionada = this.todasPermissoes.filter(permissao => this.permissaoSelecionada(permissao)).length;
    if (quantidadeSelecionada < 1) {
      this.erroPermissao = 'Necessário informar ao menos 1 permissão';
      return;
    }

    this.loading = true;
    const value = this.form.value;
    
    // Filtra as keys selecionadas
    const valoresSelecionados = Object.keys(value.permissoesSelecionadas)
      .filter(key => value.permissoesSelecionadas[key]);
      
    // Mapeia para os IDs originais das permissões
    const permissoesIds = this.todasPermissoes
      .filter(p => valoresSelecionados.includes(p.valor))
      .map(p => ({ id: p.id }));

    const request = {
      nome: value.nomePerfil,
      descricao: value.descricao || value.nomePerfil,
      ativo: value.ativo,
      permissaoIds: permissoesIds.map(p => p.id),
      versao: this.versao
    };

    const action$ = this.funcaoId 
      ? this.permissaoService.updateFuncao(this.funcaoId, request)
      : this.permissaoService.createFuncao(request);

    action$.subscribe({
      next: () => {
        this.loading = false;
        this.messageService.add({ severity: 'success', summary: 'Sucesso', detail: 'Perfil salvo com sucesso' });
        this.voltar();
      },
      error: (error: HttpErrorResponse) => {
        this.loading = false;
        const detail = error.status === 403 ? 'Operação não autorizada.'
          : error.status === 409 ? (error.error?.message || 'Conflito: recarregue o perfil antes de salvar.')
          : error.status === 0 ? 'Sem conexão. Verifique sua rede e tente novamente.'
      : (error.error?.message || 'Erro ao salvar grupo de usuário');
        this.messageService.add({ severity: 'error', summary: 'Erro', detail });
      }
    });
  }

  voltar() {
    const podeListar = this.administrador || !!this.permissoes.getPermission(ACESSO_USUARIOS.visualizarGrupos);
    this.router.navigateByUrl(podeListar ? '/configuracoes/permissoes' : '/home');
  }
}
