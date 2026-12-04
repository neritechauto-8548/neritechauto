import { Injectable, inject } from '@angular/core';
import { AuthService, User } from '@core/authentication';
import { NgxPermissionsService, NgxRolesService } from 'ngx-permissions';
import { catchError, of, switchMap, tap } from 'rxjs';
import { Menu, MenuChildrenItem, MenuService } from './menu.service';
import { environment } from '@env/environment';

@Injectable({ providedIn: 'root' })
export class StartupService {
  private readonly authService = inject(AuthService);
  private readonly menuService = inject(MenuService);
  private readonly permissonsService = inject(NgxPermissionsService);
  private readonly rolesService = inject(NgxRolesService);

  load() {
    return new Promise<void>((resolve) => {
      this.authService.change().pipe(
        tap(user => this.setPermissions(user)),
        switchMap((user: User) => {
          // O mesmo menu.json alimenta produção e UX Preview. A prévia carrega
          // o recurso estático sem token; nunca solicita dados ao backend.
          return this.authService.menu().pipe(
            catchError(() => of([] as Menu[])),
            tap((menu: Menu[]) => {
              const resolved = Array.isArray(menu) ? menu : [];
              this.setMenu(
                environment.uxPreview && resolved.length === 0 ? this.obterMenuPadrao() : resolved,
                environment.uxPreview ? ({ planoNivel: 99 } as User) : user
              );
            })
          );
        })
      ).subscribe({
        next: () => resolve(),
        error: () => {
          if (environment.uxPreview) {
            this.setMenu(this.obterMenuPadrao(), { planoNivel: 99 } as User);
          }
          resolve();
        },
      });
    });
  }

  private setMenu(menu: Menu[], user: User) {
    const planLevel = user?.planoNivel || 1;
    const filteredMenu = this.filterMenuByPlan(this.filterMenuByPermissions(menu), planLevel);
    this.menuService.addNamespace(filteredMenu, 'menu');
    this.menuService.set(filteredMenu);
  }

  /** Menu visibility is UX only: backend permissions remain authoritative. */
  private filterMenuByPermissions<T extends Menu | MenuChildrenItem>(menu: T[]): T[] {
    const hasAny = (value?: string | string[]) => {
      if (!value) return false;
      const names = Array.isArray(value) ? value : [value];
      return names.some(name => !!this.permissonsService.getPermission(name));
    };

    return menu.filter(item => {
      if (item.permissions?.only && !hasAny(item.permissions.only)) return false;
      if (item.permissions?.except && hasAny(item.permissions.except)) return false;
      if (item.children?.length) {
        item.children = this.filterMenuByPermissions(item.children);
        if (item.type === 'sub' && item.children.length === 0) return false;
      }
      return true;
    });
  }

  private filterMenuByPlan(menu: any[], planLevel: number): any[] {
    return menu.filter(item => {
      if (item.minPlan && item.minPlan > planLevel) return false;
      if (item.children?.length) {
        item.children = this.filterMenuByPlan(item.children, planLevel);
        if (item.type === 'sub' && item.children.length === 0) return false;
      }
      return true;
    });
  }

  private setPermissions(user: User) {
    const permissoesClientes = new Map([
      ['perm_cliente_visualizar_clientes', 'CLIENTE_VISUALIZAR'],
      ['perm_cliente_adicionar_clientes', 'CLIENTE_CRIAR'],
      ['perm_cliente_editar_clientes', 'CLIENTE_EDITAR'],
      ['perm_cliente_excluir_clientes', 'CLIENTE_EXCLUIR'],
      ['perm_cliente_visualizar_veiculo', 'VEICULO_VISUALIZAR'],
      ['perm_cliente_criar_veiculo', 'VEICULO_CRIAR'],
      ['perm_cliente_editar_veiculo', 'VEICULO_EDITAR'],
      ['perm_cliente_excluir_veiculo', 'VEICULO_EXCLUIR'],
      ['perm_categoria_cliente_visualizar_categoria_cliente', 'CATEGORIA_CLIENTE_VISUALIZAR'],
      ['perm_categoria_cliente_adicionar_categoria_cliente', 'CATEGORIA_CLIENTE_CRIAR'],
      ['perm_categoria_cliente_editar_categoria_cliente', 'CATEGORIA_CLIENTE_EDITAR'],
      ['perm_categoria_cliente_excluir_categoria_cliente', 'CATEGORIA_CLIENTE_EXCLUIR'],
    ]);
    let permissions = [...new Set((user?.permissions ?? []).flatMap(permissao => {
      const equivalente = permissoesClientes.get(permissao);
      return equivalente ? [permissao, equivalente] : [permissao];
    }))];
    // A API publica o papel administrativo no JWT como `ROLE_ADMIN`, enquanto
    // respostas antigas podem trazê-lo em `funcoes` como `ADMIN`. Normalize
    // ambos os contratos sem conceder privilégios a nomes parecidos.
    const funcoes = [
      ...(Array.isArray(user?.funcoes) ? user.funcoes : []),
      ...(Array.isArray(user?.roles) ? user.roles : []),
    ].map((papel: any) => typeof papel === 'string'
      ? papel
      : papel?.authority ?? papel?.name ?? papel?.role ?? '')
      .filter((papel: string) => !!papel);
    const temPapelAdmin = funcoes.some((papel: string) => {
      const normalizado = papel.toUpperCase().replace(/^ROLE_/, '');
      return normalizado === 'ADMIN' || normalizado === 'ADMINISTRADOR' || normalizado === 'SUPER_ADMIN';
    });
    const hasAdmin = user?.administrador === true || temPapelAdmin;
    if (hasAdmin || environment.uxPreview) {
      permissions = Array.from(new Set([
        ...permissions,
        'ADMIN',
        'CLIENTE_CRIAR', 'CLIENTE_EDITAR', 'CLIENTE_EXCLUIR', 'CLIENTE_EXPORTAR',
        'VEICULO_CRIAR', 'VEICULO_EDITAR', 'VEICULO_EXCLUIR', 'VEICULO_EXPORTAR',
        'AGENDAMENTO_CRIAR', 'AGENDAMENTO_EDITAR', 'AGENDAMENTO_EXCLUIR',
        'OS_INCLUIR', 'OS_EDITAR', 'OS_EXCLUIR', 'OS_ALT_FUNCIONARIO', 'OS_ALT_STATUS',
        'GERAL_USUARIO', 'GERAL_CALENDARIO', 'GERAL_AGENDAMENTO_VISUALIZAR', 'GERAL_FATURAS',
        'GERAL_CONFIG_SISTEMA', 'GERAL_MEU_CALENDARIO', 'GERAL_CONFIG_CHECKLIST', 'GERAL_ORCAMENTO',
        'GERAL_AGENDAMENTO_EDITAR', 'GERAL_CONFIG_SITE', 'FIN_VIS_CAIXA', 'FIN_FECHAMENTO'
      ]));
    }
    this.permissonsService.loadPermissions(permissions);
    this.rolesService.flushRoles();
    funcoes.forEach((role: string) => this.rolesService.addRole(role, permissions));
    if (environment.uxPreview) this.rolesService.addRole('ADMIN', permissions);
  }

  /** Menu padrão usado apenas quando a configuração estática de navegação falha. */
  obterMenuPadrao(): Menu[] {
    const menu: Menu[] = [
      { route: 'home', name: 'Visão geral', type: 'link', icon: 'dashboard' },
      { route: 'patio', name: 'Gestão de pátio', type: 'link', icon: 'patio', permissions: { only: ['GERAL_USUARIO', 'ADMIN'] } },
      { route: 'recepcao/fila', name: 'Recepção', type: 'link', icon: 'oficina', permissions: { only: ['GERAL_USUARIO', 'ADMIN'] } },
      { route: 'agendamento/calendario', name: 'Agenda', type: 'link', icon: 'calendar', permissions: { only: ['GERAL_AGENDAMENTO_VISUALIZAR', 'ADMIN'] } },
      { route: '', name: 'Área do cliente', type: 'sub', icon: 'clientes', children: [
        { route: 'cliente/solicitacoes', name: 'Solicitações', type: 'link', icon: 'calendar', permissions: { only: ['GERAL_AGENDAMENTO_VISUALIZAR', 'ADMIN'] } },
      ] },
      { route: '', name: 'Orçamentos & Serviços', type: 'sub', icon: 'oficina', children: [
        { route: 'configuracoes/checklist', name: 'Checklist', type: 'link', icon: 'clipboard' },
        { route: 'diagnostico', name: 'Diagnósticos', type: 'link', icon: 'pulse' },
        { route: 'orcamento/orcamento', name: 'Orçamentos', type: 'link', icon: 'document' },
        { route: 'os', name: 'Ordens de serviço', type: 'link', icon: 'oficina' },
      ] },
      { route: '', name: 'Clientes', type: 'sub', icon: 'clientes', children: [
        { route: 'cliente/listar', name: 'Gerenciar clientes', type: 'link', icon: 'clientes' },
        { route: 'cliente/historico-veiculos', name: 'Histórico de veículos', type: 'link', icon: 'car' },
      ] },
      { route: '', name: 'Gestão de recursos', type: 'sub', icon: 'settings', children: [
        { route: 'produtos-servicos/recursos', name: 'Cadastros', type: 'link', icon: 'clipboard' },
        { route: 'configuracoes/seguradoras', name: 'Seguradoras', type: 'link', icon: 'recursos' },
        { route: 'fornecedor/lista', name: 'Fornecedores', type: 'link', icon: 'recursos', permissions: { only: ['PS_LISTAR_FORN', 'FORNECEDOR_VISUALIZAR', 'GERAL_CONFIG_SISTEMA', 'ADMIN'] } },
        { route: 'configuracoes/transportadoras', name: 'Transportadoras', type: 'link', icon: 'truck' },
      ] },
      { route: '', name: 'Peças & Estoque', type: 'sub', icon: 'estoque', children: [
        { route: 'produtos-servicos/estoque', name: 'Produtos', type: 'link', icon: 'estoque' },
        { route: 'produtos-servicos/consulta-pecas', name: 'Consulta de peças', type: 'link', icon: 'search' },
        { route: 'kits', name: 'Kits', type: 'link', icon: 'estoque' },
        { route: 'produtos-servicos/cotacoes', name: 'Cotações', type: 'link', icon: 'search' },
        { route: 'fornecedor/compras', name: 'Compras', type: 'link', icon: 'bag' },
        { route: 'produtos-servicos/entregas-devolucoes', name: 'Entregas & Devoluções', type: 'link', icon: 'bag' },
        { route: 'configuracoes/inventario', name: 'Inventários', type: 'link', icon: 'clipboard' },
        { route: 'correcoes-estoque', name: 'Ajustes de estoque', type: 'link', icon: 'estoque', permissions: { only: ['ADMIN', 'perm_correcao_estoque_correcao_estoque'] } },
      ] },
      { route: 'financeiro', name: 'Financeiro', type: 'sub', icon: 'financeiro', children: [
        { route: 'contas', name: 'Contas', type: 'link', icon: 'financeiro', permissions: { only: ['ADMIN', 'perm_contas_pagar_visualizar_contas_pagar', 'perm_contas_receber_visualizar_contas_receber'] } },
        { route: 'receber', name: 'Pagar & Receber', type: 'link', icon: 'financeiro' },
        { route: 'movimentacao-financeira', name: 'Movimentação financeira', type: 'link', icon: 'financeiro', permissions: { only: ['perm_lancamento_bancario_visualizar_movimento_caixa', 'ADMIN'] } },
        { route: 'boletos', name: 'Boletos bancários', type: 'link', icon: 'document', disabled: true, label: { color: 'em-breve', value: 'Em breve' } },
        { route: 'conciliacao', name: 'Conciliação bancária', type: 'link', icon: 'financeiro', disabled: true, label: { color: 'em-breve', value: 'Em breve' } },
      ] },
      { route: 'fiscal', name: 'Fiscal', type: 'sub', icon: 'fiscal', children: [
        { route: 'nfe/nfe-lista', name: 'Nota fiscal', type: 'link', icon: 'document' },
        { route: 'manifestacao', name: 'Manifestação do destinatário', type: 'link', icon: 'document', disabled: true },
        { route: 'sintegra', name: 'Sintegra', type: 'link', icon: 'refresh', disabled: true },
        { route: 'ncm', name: 'NCM', type: 'link', icon: 'number', disabled: true },
        { route: 'nfe/inutilizar-numeracao', name: 'Inutilizar faixa de numeração', type: 'link', icon: 'document' },
      ] },
      { route: 'importacoes/visual', name: 'Importações', type: 'link', icon: 'import', badge: { color: 'novo', value: 'Novo' } },
      { route: 'relatorios/curva-abc', name: 'Relatórios', type: 'link', icon: 'analytics' },
      { route: 'pdv', name: 'Venda direta', type: 'link', icon: 'pdv', permissions: { only: ['ADMIN', 'perm_venda_visualizar_vendas', 'perm_venda_criar_nova_venda'] } },
    ];

    // Apenas destinos confirmados no app.routes.ts e seus módulos lazy-loaded.
    // A árvore oficial continua visível; funcionalidades futuras não redirecionam
    // silenciosamente para /home e não simulam telas prontas.
    const registeredRoutes = new Set([
      '/home', '/patio', '/agendamento/calendario', '/configuracoes/checklist', '/orcamento/orcamento', '/os',
      '/cliente/listar', '/cliente/historico-veiculos', '/cliente/solicitacoes', '/configuracoes/colaboradores',
      '/produtos-servicos/recursos', '/configuracoes/seguradoras', '/fornecedor/lista', '/kits',
      '/configuracoes/transportadoras', '/produtos-servicos/estoque', '/produtos-servicos/consulta-pecas', '/produtos-servicos/cotacoes', '/fornecedor/compras',
      '/configuracoes/inventario', '/correcoes-estoque', '/financeiro/contas', '/financeiro/receber',
      '/financeiro/caixa', '/fiscal/nfe/nfe-lista', '/fiscal/nfe/inutilizar-numeracao',
      '/relatorios/curva-abc', '/pdv', '/importacoes/visual',
    ]);
    const markUnavailable = (items: Array<Menu | MenuChildrenItem>, parents: string[] = []) => {
      for (const item of items) {
        const segments = [...parents, item.route];
        if (item.type === 'link') {
          item.disabled = item.disabled || !registeredRoutes.has(this.menuService.buildRoute(segments));
        } else if (item.type === 'extLink' || item.type === 'extTabLink') {
          // Links externos só ficam ativos com URL real.
          item.disabled = !/^https?:\/\/[^\s/]+/i.test(item.route);
        }
        if (item.children?.length) markUnavailable(item.children, segments);
      }
    };
    markUnavailable(menu);
    return menu;
  }
}
