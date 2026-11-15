import { AfterViewInit, Component, inject, OnDestroy, OnInit, TemplateRef, ViewChild, ViewContainerRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { HotToastService } from '@ngxpert/hot-toast';
import { NgxPermissionsService } from 'ngx-permissions';
import { forkJoin, of } from 'rxjs';
import { environment } from '@env/environment';
import { UsuarioService, OpcoesCadastroUsuario } from '../usuario.service';
import { UsuarioRequest, UsuarioResponse } from '../permissoes/usuario.models';
import { ACESSO_USUARIOS } from './acesso-usuarios';

interface AlteracaoUsuario { operacao: string; campos: string; valores: string; autor: number; data: string; }

@Component({
  standalone: true,
  selector: 'app-usuarios',
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.scss',
  imports: [CommonModule, RouterModule, FormsModule],
})
export class UsuariosComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly servico = inject(UsuarioService);
  private readonly roteador = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  private readonly permissoes = inject(NgxPermissionsService);
  private readonly toast = inject(HotToastService);
  private readonly sobreposicao = inject(Overlay);
  private readonly localVisualizacao = inject(ViewContainerRef);
  private painelModalUsuario?: OverlayRef;
  private painelModalHistorico?: OverlayRef;

  @ViewChild('modalUsuarioPortal') private modalUsuarioPortal?: TemplateRef<unknown>;
  @ViewChild('modalHistoricoPortal') private modalHistoricoPortal?: TemplateRef<unknown>;

  usuarios: UsuarioResponse[] = [];
  grupos: OpcoesCadastroUsuario['grupos'] = [];
  funcionarios: OpcoesCadastroUsuario['funcionarios'] = [];
  carregando = false;
  erroCarregamento = '';
  salvandoId: number | null = null;
  busca = '';
  situacao: 'todos' | 'ativos' | 'inativos' = 'todos';
  pagina = 0;
  tamanhoPagina = 20;
  total = 0;
  modalAberto = false;
  carregandoFormulario = false;
  salvando = false;
  usuarioEmEdicao: number | null = null;
  mostrarSenha = false;
  mostrarConfirmacao = false;
  historicoUsuario: UsuarioResponse | null = null;
  historico: AlteracaoUsuario[] = [];
  formulario = this.formularioVazio();

  get podeVisualizar(): boolean { return this.temAcesso(ACESSO_USUARIOS.visualizar); }
  get podeEditar(): boolean { return this.temAcesso(ACESSO_USUARIOS.editar); }
  get podeVisualizarGrupos(): boolean { return this.temAcesso(ACESSO_USUARIOS.visualizarGrupos); }
  get podeAdicionar(): boolean {
    return environment.uxPreview || !!this.permissoes.getPermission(ACESSO_USUARIOS.adicionar);
  }

  private temAcesso(permissao: string): boolean {
    return environment.uxPreview || !!this.permissoes.getPermission('ADMIN') || !!this.permissoes.getPermission(permissao);
  }

  ngOnInit(): void {
    this.carregar();
    const id = this.rota.snapshot.paramMap.get('id');
    if (this.rota.snapshot.data['novoUsuario'] || history.state?.abrirNovoUsuario) {
      history.replaceState({ ...history.state, abrirNovoUsuario: false }, '');
      this.novaConta();
    } else if (id || history.state?.editarUsuarioId) {
      const usuarioId = Number(id || history.state.editarUsuarioId);
      history.replaceState({ ...history.state, editarUsuarioId: null }, '');
      this.abrirFormulario({ id: usuarioId } as UsuarioResponse);
    }
  }

  ngAfterViewInit(): void {
    // A abertura pode vir do estado da rota antes de a referência do template existir.
    if (this.modalAberto) this.montarModalUsuario();
  }

  ngOnDestroy(): void {
    this.painelModalUsuario?.dispose();
    this.painelModalHistorico?.dispose();
  }

  carregar(): void {
    if (!this.podeVisualizar) return;
    this.carregando = true;
    this.erroCarregamento = '';
    const ativo = this.situacao === 'todos' ? null : this.situacao === 'ativos';
    this.servico.search(this.busca, ativo, this.pagina, this.tamanhoPagina).subscribe({
      next: dados => { this.usuarios = dados.content || []; this.total = dados.totalElements || 0; this.carregando = false; },
      error: () => { this.usuarios = []; this.erroCarregamento = 'Não foi possível carregar os usuários. Tente novamente.'; this.carregando = false; }
    });
  }

  filtrar(): void { this.pagina = 0; this.carregar(); }
  mudarPagina(delta: number): void { this.pagina += delta; this.carregar(); }
  novaConta(): void { this.abrirFormulario(); }
  abrirGrupos(): void { this.roteador.navigateByUrl('/configuracoes/permissoes'); }
  abrirFormulario(usuario?: UsuarioResponse): void {
    if (usuario ? !this.podeEditar : !this.podeAdicionar) return;
    this.usuarioEmEdicao = usuario?.id ?? null;
    this.formulario = this.formularioVazio();
    this.historico = [];
    this.mostrarSenha = false;
    this.mostrarConfirmacao = false;
    this.modalAberto = true;
    this.montarModalUsuario();
    this.carregandoFormulario = true;
    forkJoin({
      dados: usuario ? this.servico.get(usuario.id) : of(null),
      opcoes: this.servico.listarOpcoesCadastro(usuario?.id),
    }).subscribe({
      next: ({ dados, opcoes }) => {
        this.grupos = opcoes.grupos;
        this.funcionarios = opcoes.funcionarios;
        if (dados) this.formulario = {
          login: dados.login || '', email: dados.email || '', senha: '', confirmacaoSenha: '',
          grupoId: dados.grupoId ?? null, funcionarioId: dados.funcionarioId ?? null,
          ativo: dados.ativo, bloqueado: dados.bloqueado, nomeCompleto: dados.nomeCompleto,
          versao: dados.versao
        };
        this.carregandoFormulario = false;
      },
      error: erro => {
        this.carregandoFormulario = false;
        this.fecharFormulario();
        this.toast.error(erro?.error?.message || 'Não foi possível carregar o formulário de usuário.');
      }
    });
  }

  fecharFormulario(): void {
    if (this.salvando) return;
    this.modalAberto = false;
    this.painelModalUsuario?.detach();
    if (this.rota.snapshot.data['novoUsuario'] || this.rota.snapshot.paramMap.has('id')) {
      this.roteador.navigateByUrl(this.podeVisualizar || this.podeAdicionar ? '/configuracoes/usuarios' : '/home');
    }
  }

  private montarModalUsuario(): void {
    if (!this.modalAberto || !this.modalUsuarioPortal || this.painelModalUsuario?.hasAttached()) return;
    this.painelModalUsuario ??= this.sobreposicao.create({
      hasBackdrop: false,
      panelClass: 'nt-usuarios-modal-painel',
      positionStrategy: this.sobreposicao.position().global().top('0').left('0'),
      scrollStrategy: this.sobreposicao.scrollStrategies.block()
    });
    this.painelModalUsuario.attach(new TemplatePortal(this.modalUsuarioPortal, this.localVisualizacao));
  }

  salvar(): void {
    if (this.salvando || !this.formularioValido()) return;
    const funcionario = this.funcionarios.find(item => item.id === Number(this.formulario.funcionarioId));
    const requisicao: UsuarioRequest = {
      nomeCompleto: funcionario?.nomeCompleto || this.formulario.nomeCompleto,
      login: this.formulario.login.trim().toLowerCase(),
      email: this.formulario.email.trim().toLowerCase(),
      senha: this.formulario.senha || undefined,
      ativo: this.formulario.ativo,
      bloqueado: this.formulario.bloqueado,
      grupoId: this.formulario.grupoId ? Number(this.formulario.grupoId) : null,
      funcionarioId: Number(this.formulario.funcionarioId),
      versao: this.formulario.versao
    };
    this.salvando = true;
    const operacao = this.usuarioEmEdicao
      ? this.servico.update(this.usuarioEmEdicao, requisicao)
      : this.servico.create(requisicao);
    operacao.subscribe({
      next: () => {
        this.salvando = false;
        this.fecharFormulario();
        this.toast.success(this.usuarioEmEdicao ? 'Usuário atualizado com sucesso.' : 'Usuário cadastrado com sucesso.');
        this.carregar();
      },
      error: erro => {
        this.salvando = false;
        this.toast.error(erro?.error?.message || 'Não foi possível salvar o usuário.');
      }
    });
  }

  alternarSituacao(usuario: UsuarioResponse, ativo: boolean, evento: Event): void {
    evento.stopPropagation();
    if (!this.podeEditar || usuario.ativo === ativo || this.salvandoId !== null) return;
    this.salvandoId = usuario.id;
    const requisicao: UsuarioRequest = {
      nomeCompleto: usuario.nomeCompleto, login: usuario.login, email: usuario.email,
      ativo, bloqueado: ativo ? false : usuario.bloqueado,
      grupoId: usuario.grupoId ?? null, funcionarioId: usuario.funcionarioId,
      cargo: usuario.cargo, departamento: usuario.departamento, telefone: usuario.telefone,
      preferencias: usuario.preferencias, versao: usuario.versao
    };
    this.servico.update(usuario.id, requisicao).subscribe({
      next: () => { this.salvandoId = null; this.toast.success(`Usuário ${ativo ? 'ativado' : 'inativado'}.`); this.carregar(); },
      error: erro => { this.salvandoId = null; this.toast.error(erro?.error?.message || 'Não foi possível alterar a situação.'); }
    });
  }

  abrirHistorico(usuario: UsuarioResponse, evento: Event): void {
    evento.stopPropagation();
    this.historicoUsuario = usuario;
    this.historico = [];
    if (this.modalHistoricoPortal && !this.painelModalHistorico?.hasAttached()) {
      this.painelModalHistorico ??= this.sobreposicao.create({
        hasBackdrop: false,
        panelClass: 'nt-usuarios-modal-painel',
        positionStrategy: this.sobreposicao.position().global().top('0').left('0'),
        scrollStrategy: this.sobreposicao.scrollStrategies.block()
      });
      this.painelModalHistorico.attach(new TemplatePortal(this.modalHistoricoPortal, this.localVisualizacao));
    }
    this.servico.history(usuario.id).subscribe({
      next: dados => this.historico = dados.content || [],
      error: erro => { this.fecharHistorico(); this.toast.error(erro?.error?.message || 'Não foi possível carregar o histórico.'); }
    });
  }

  fecharHistorico(): void {
    this.historicoUsuario = null;
    this.painelModalHistorico?.detach();
  }

  grupoDoUsuario(usuario: UsuarioResponse): string { return usuario.grupoNome || '—'; }
  funcionarioDoUsuario(usuario: UsuarioResponse): string {
    return this.funcionarios.find(funcionario => funcionario.id === usuario.funcionarioId)?.nomeCompleto || usuario.nomeCompleto || '—';
  }
  nomeIniciais(nome: string): string {
    return (nome || '').trim().split(/\s+/).slice(0, 2).map(parte => parte[0] || '').join('').toUpperCase();
  }
  paginaAtual(): number { return Math.ceil(this.total / this.tamanhoPagina); }

  private formularioVazio() {
    return { login: '', email: '', senha: '', confirmacaoSenha: '', grupoId: null as number | null,
      funcionarioId: null as number | null, ativo: true, bloqueado: false, nomeCompleto: '', versao: undefined as number | undefined };
  }
  formularioValido(): boolean {
    const formulario = this.formulario;
    if (!formulario.login.trim() || !/^[a-zA-Z0-9._-]{3,80}$/.test(formulario.login.trim())
      || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formulario.email.trim())
      || !formulario.grupoId || !formulario.funcionarioId) return false;
    if (!this.usuarioEmEdicao && formulario.senha.length < 8) return false;
    if (formulario.senha && (formulario.senha.length < 8 || formulario.senha !== formulario.confirmacaoSenha)) return false;
    return true;
  }
}
