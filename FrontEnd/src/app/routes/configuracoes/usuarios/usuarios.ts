import { AfterViewInit, Component, inject, OnDestroy, OnInit, TemplateRef, ViewChild, ViewContainerRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { A11yModule } from '@angular/cdk/a11y';
import { Overlay, OverlayRef } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { MatMenuModule } from '@angular/material/menu';
import { MessageService } from 'primeng/api';
import { NgxPermissionsService } from 'ngx-permissions';
import { forkJoin, of, type Observable, type Subscription } from 'rxjs';
import { environment } from '@env/environment';
import { ConfirmationService } from '@shared/services/confirmation.service';
import { UsuarioService, OpcoesCadastroUsuario } from '../usuario.service';
import { UsuarioRequest, UsuarioResponse } from '../permissoes/usuario.models';
import { ACESSO_USUARIOS } from './acesso-usuarios';

interface AlteracaoUsuario { operacao: string; campos: string; valores: string; autor: number; data: string; }

@Component({
  standalone: true,
  selector: 'app-usuarios',
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.scss',
  imports: [CommonModule, RouterModule, FormsModule, A11yModule, MatMenuModule],
})
export class UsuariosComponent implements OnInit, AfterViewInit, OnDestroy {
  private readonly servico = inject(UsuarioService);
  private readonly roteador = inject(Router);
  private readonly rota = inject(ActivatedRoute);
  private readonly permissoes = inject(NgxPermissionsService);
  private readonly mensagens = inject(MessageService);
  private readonly confirmacao = inject(ConfirmationService);
  private readonly sobreposicao = inject(Overlay);
  private readonly localVisualizacao = inject(ViewContainerRef);
  private painelModalUsuario?: OverlayRef;
  private painelModalHistorico?: OverlayRef;
  private consultaLista?: Subscription;
  private consultaFormulario?: Subscription;
  private consultaHistorico?: Subscription;

  @ViewChild('modalUsuarioPortal') private modalUsuarioPortal?: TemplateRef<unknown>;
  @ViewChild('modalHistoricoPortal') private modalHistoricoPortal?: TemplateRef<unknown>;

  usuarios: UsuarioResponse[] = [];
  grupos: OpcoesCadastroUsuario['grupos'] = [];
  funcionarios: OpcoesCadastroUsuario['funcionarios'] = [];
  carregando = false;
  erroCarregamento = '';
  salvandoId: number | null = null;
  busca = '';
  ordem = 'nomeCompleto,asc';
  situacao: 'todos' | 'ativos' | 'inativos' = 'todos';
  pagina = 0;
  tamanhoPagina = 20;
  total = 0;
  modalAberto = false;
  carregandoFormulario = false;
  salvando = false;
  usuarioEmEdicao: number | null = null;
  usuarioEmConsulta: UsuarioResponse | null = null;
  enviarConvite = false;
  funcionarioOriginal: number | null = null;
  mostrarSenha = false;
  mostrarConfirmacao = false;
  historicoUsuario: UsuarioResponse | null = null;
  historico: AlteracaoUsuario[] = [];
  paginaHistorico = 0;
  totalPaginasHistorico = 0;
  carregandoHistorico = false;
  formulario = this.formularioVazio();

  get podeVisualizar(): boolean { return this.temAcesso(ACESSO_USUARIOS.visualizar); }
  get podeEditar(): boolean { return this.temAcesso(ACESSO_USUARIOS.editar); }
  get podeExcluir(): boolean { return this.temAcesso(ACESSO_USUARIOS.excluir); }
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
    this.consultaLista?.unsubscribe();
    this.consultaFormulario?.unsubscribe();
    this.consultaHistorico?.unsubscribe();
    this.painelModalUsuario?.dispose();
    this.painelModalHistorico?.dispose();
  }

  carregar(): void {
    if (!this.podeVisualizar) return;
    this.consultaLista?.unsubscribe();
    this.carregando = true;
    this.erroCarregamento = '';
    const ativo = this.situacao === 'todos' ? null : this.situacao === 'ativos';
    this.consultaLista = this.servico.search(this.busca, ativo, this.pagina, this.tamanhoPagina, this.ordem).subscribe({
      next: dados => {
        this.usuarios = dados.content;
        this.total = dados.totalElements;
        this.carregando = false;
        if (this.pagina && this.pagina >= this.paginaAtual()) {
          this.pagina = Math.max(0, this.paginaAtual() - 1);
          this.carregar();
        }
      },
      error: erro => {
        this.usuarios = [];
        this.total = 0;
        this.erroCarregamento = this.detalheErro(erro, 'Não foi possível carregar os usuários.');
        this.carregando = false;
      }
    });
  }

  filtrar(): void { this.pagina = 0; this.carregar(); }
  mudarPagina(delta: number): void { this.pagina += delta; this.carregar(); }
  novaConta(): void { this.abrirFormulario(); }
  abrirGrupos(): void { this.roteador.navigateByUrl('/configuracoes/permissoes'); }
  abrirFormulario(usuario?: UsuarioResponse): void {
    if (usuario ? !this.podeEditar : !this.podeAdicionar) return;
    this.usuarioEmEdicao = usuario?.id ?? null;
    this.usuarioEmConsulta = null;
    this.enviarConvite = false;
    this.funcionarioOriginal = null;
    this.formulario = this.formularioVazio();
    this.mostrarSenha = false;
    this.mostrarConfirmacao = false;
    this.modalAberto = true;
    this.montarModalUsuario();
    this.carregandoFormulario = true;
    this.consultaFormulario?.unsubscribe();
    this.consultaFormulario = forkJoin({
      dados: usuario ? this.servico.get(usuario.id) : of(null),
      opcoes: this.servico.listarOpcoesCadastro(usuario?.id),
    }).subscribe({
      next: ({ dados, opcoes }) => {
        this.grupos = opcoes.grupos;
        this.funcionarios = opcoes.funcionarios;
        this.funcionarioOriginal = dados?.funcionarioId ?? null;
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
        this.mensagens.add({ severity: 'error', summary: 'Erro ao abrir usuário',
          detail: erro?.error?.message || 'Não foi possível carregar o formulário de usuário.' });
      }
    });
  }

  fecharFormulario(): void {
    if (this.salvando) return;
    this.consultaFormulario?.unsubscribe();
    this.modalAberto = false;
    this.painelModalUsuario?.detach();
    if (this.rota.snapshot.data['novoUsuario'] || this.rota.snapshot.paramMap.has('id')) {
      this.roteador.navigateByUrl(this.podeVisualizar || this.podeAdicionar ? '/configuracoes/usuarios' : '/home');
    }
  }

  visualizarUsuario(usuario: UsuarioResponse): void {
    this.usuarioEmEdicao = null;
    this.usuarioEmConsulta = usuario;
    this.modalAberto = true;
    this.carregandoFormulario = false;
    this.montarModalUsuario();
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
    if (this.salvando || this.carregandoFormulario || !this.formularioValido()) return;
    if (this.funcionarioOriginal && this.funcionarioOriginal !== this.formulario.funcionarioId) {
      this.confirmacao.confirm({
        title: 'Alterar vínculo com funcionário',
        message: `O vínculo atual de ${this.formulario.login} será removido. O registro do funcionário e seu histórico serão preservados.`,
        confirmText: 'Alterar vínculo', cancelText: 'Cancelar', type: 'danger'
      }).subscribe(confirmado => { if (confirmado) this.enviarFormulario(); });
      return;
    }
    this.enviarFormulario();
  }

  private enviarFormulario(): void {
    if (this.salvando) return;
    const funcionario = this.funcionarios.find(item => item.id === Number(this.formulario.funcionarioId));
    const requisicao: UsuarioRequest = {
      nomeCompleto: this.formulario.nomeCompleto.trim() || funcionario?.nomeCompleto || '',
      login: this.formulario.login.trim().toLowerCase(),
      email: this.formulario.email.trim().toLowerCase(),
      senha: !this.enviarConvite && this.formulario.senha || undefined,
      ativo: this.formulario.ativo,
      bloqueado: this.formulario.bloqueado,
      grupoId: this.formulario.grupoId ? Number(this.formulario.grupoId) : null,
      funcionarioId: this.formulario.funcionarioId,
      versao: this.formulario.versao
    };
    this.salvando = true;
    const operacao = this.usuarioEmEdicao
      ? this.servico.update(this.usuarioEmEdicao, requisicao)
      : this.enviarConvite ? this.servico.invite(requisicao) : this.servico.create(requisicao);
    operacao.subscribe({
      next: () => {
        this.salvando = false;
        this.fecharFormulario();
        this.mensagens.add({ severity: 'success',
          summary: this.usuarioEmEdicao ? 'Usuário atualizado com sucesso.'
            : this.enviarConvite ? 'Convite enviado.' : 'Usuário cadastrado com sucesso.' });
        this.carregar();
      },
      error: erro => {
        this.salvando = false;
        this.mensagens.add({ severity: 'error', summary: 'Erro ao salvar usuário',
          detail: this.detalheErro(erro, 'Não foi possível salvar o usuário.') });
      }
    });
  }

  alternarSituacao(usuario: UsuarioResponse, ativo: boolean, evento: Event): void {
    evento.stopPropagation();
    if (!this.podeEditar || (usuario.ativo === ativo && !(ativo && usuario.bloqueado)) || this.salvandoId !== null) return;
    if (ativo) {
      this.salvarSituacao(usuario, true);
      return;
    }
    this.confirmacao.confirm({
      title: 'Inativar usuário',
      message: `Inativar ${usuario.login || usuario.nomeCompleto}? O acesso será bloqueado e as sessões abertas serão encerradas.`,
      confirmText: 'Inativar',
      cancelText: 'Cancelar',
      type: 'danger',
    }).subscribe(confirmado => {
      if (confirmado) this.salvarSituacao(usuario, false);
    });
  }

  private salvarSituacao(usuario: UsuarioResponse, ativo: boolean): void {
    this.executarAcao(usuario, this.servico.alterarSituacao(usuario.id, ativo),
      !ativo ? 'Usuário inativado.' : usuario.bloqueado ? 'Acesso desbloqueado.' : 'Usuário ativado.');
  }

  excluirUsuario(usuario: UsuarioResponse): void {
    this.confirmacao.confirm({
      title: 'Excluir usuário',
      message: `O acesso de ${usuario.login || usuario.nomeCompleto} será encerrado, e o vínculo com funcionário será removido. Os registros e a auditoria serão preservados.`,
      confirmText: 'Excluir usuário', cancelText: 'Cancelar', type: 'danger'
    }).subscribe(confirmado => {
      if (confirmado) this.executarAcao(usuario, this.servico.delete(usuario.id), 'Usuário excluído.');
    });
  }

  revogarSessoes(usuario: UsuarioResponse): void {
    this.confirmacao.confirm({
      title: 'Revogar sessões', message: `Encerra as sessões abertas de ${usuario.login || usuario.nomeCompleto}.`,
      confirmText: 'Revogar sessões', cancelText: 'Cancelar', type: 'danger'
    }).subscribe(confirmado => {
      if (confirmado) this.executarAcao(usuario, this.servico.revogarSessoes(usuario.id), 'Sessões revogadas.');
    });
  }

  enviarLink(usuario: UsuarioResponse): void {
    const convite = !!usuario.convitePendente;
    this.executarAcao(usuario, this.servico.enviarLink(usuario.id, convite), convite ? 'Convite reenviado.' : 'Link de redefinição enviado.');
  }

  private executarAcao(usuario: UsuarioResponse, acao: Observable<unknown>, sucesso: string): void {
    if (this.salvandoId !== null) return;
    this.salvandoId = usuario.id;
    acao.subscribe({
      next: () => {
        this.salvandoId = null;
        this.mensagens.add({ severity: 'success', summary: sucesso });
        this.carregar();
      },
      error: erro => {
        this.salvandoId = null;
        this.mensagens.add({ severity: 'error', summary: 'Operação indisponível',
          detail: this.detalheErro(erro, 'Não foi possível concluir a operação.') });
      }
    });
  }

  abrirHistorico(usuario: UsuarioResponse, evento: Event): void {
    evento.stopPropagation();
    this.historicoUsuario = usuario;
    this.historico = [];
    this.paginaHistorico = 0;
    this.totalPaginasHistorico = 0;
    if (this.modalHistoricoPortal && !this.painelModalHistorico?.hasAttached()) {
      this.painelModalHistorico ??= this.sobreposicao.create({
        hasBackdrop: false,
        panelClass: 'nt-usuarios-modal-painel',
        positionStrategy: this.sobreposicao.position().global().top('0').left('0'),
        scrollStrategy: this.sobreposicao.scrollStrategies.block()
      });
      this.painelModalHistorico.attach(new TemplatePortal(this.modalHistoricoPortal, this.localVisualizacao));
    }
    this.carregarHistorico();
  }

  mudarPaginaHistorico(delta: number): void {
    this.paginaHistorico += delta;
    this.carregarHistorico();
  }

  private carregarHistorico(): void {
    if (!this.historicoUsuario) return;
    this.consultaHistorico?.unsubscribe();
    this.carregandoHistorico = true;
    this.consultaHistorico = this.servico.history(this.historicoUsuario.id, this.paginaHistorico).subscribe({
      next: dados => {
        this.historico = dados.content;
        this.totalPaginasHistorico = dados.totalPages;
        this.carregandoHistorico = false;
      },
      error: erro => {
        this.fecharHistorico();
        this.mensagens.add({ severity: 'error', summary: 'Erro ao abrir histórico',
          detail: erro?.error?.message || 'Não foi possível carregar o histórico.' });
      }
    });
  }

  fecharHistorico(): void {
    this.consultaHistorico?.unsubscribe();
    this.historicoUsuario = null;
    this.painelModalHistorico?.detach();
  }

  grupoDoUsuario(usuario: UsuarioResponse): string { return usuario.grupoNome || '—'; }
  funcionarioDoUsuario(usuario: UsuarioResponse): string {
    return usuario.funcionarioNome || '—';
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
    if (!this.loginValido() || !this.emailValido() || !formulario.grupoId
      || !(formulario.funcionarioId || formulario.nomeCompleto.trim())) return false;
    if (!this.usuarioEmEdicao && !this.enviarConvite && (formulario.senha.trim().length === 0
      || formulario.senha.length < 12 || new TextEncoder().encode(formulario.senha).length > 72
      || formulario.senha !== formulario.confirmacaoSenha)) return false;
    return true;
  }

  loginValido(): boolean { return /^[a-zA-Z0-9._-]{3,80}$/.test(this.formulario.login.trim()); }
  emailValido(): boolean { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.formulario.email.trim()); }

  private detalheErro(erro: { status?: number; error?: { errors?: Record<string, string>; message?: string } }, mensagem: string): string {
    if (erro?.status === 0) return 'Sem conexão com o sistema. Verifique sua rede e tente novamente.';
    if (erro?.status === 401) return 'A sessão expirou. Entre novamente para continuar.';
    const campos = erro?.status === 422 ? Object.values(erro.error?.errors ?? {}) : [];
    return campos.length ? campos.join(' ') : erro?.error?.message || mensagem;
  }
}
