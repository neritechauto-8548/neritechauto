import { Routes } from '@angular/router';
import { permissionGuard } from '@core';
import { ACESSO_USUARIOS } from './usuarios/acesso-usuarios';

export const routes: Routes = [
  {
    path: 'usuarios',
    canActivate: [permissionGuard],
    loadComponent: () => import('./usuarios/usuarios').then(m => m.UsuariosComponent),
    data: {
      title: 'Usuários', permissionMode: 'any',
      requiredPermissions: ['ADMIN', ACESSO_USUARIOS.visualizar, ACESSO_USUARIOS.adicionar]
    }
  },
  {
    path: 'usuarios/novo',
    canActivate: [permissionGuard],
    loadComponent: () => import('./usuarios/usuarios').then(m => m.UsuariosComponent),
    data: { title: 'Novo Usuário', requiredPermissions: ACESSO_USUARIOS.adicionar, novoUsuario: true }
  },
  {
    path: 'usuarios/editar/:id',
    canActivate: [permissionGuard],
    loadComponent: () => import('./usuarios/usuarios').then(m => m.UsuariosComponent),
    data: { title: 'Editar Usuário', requiredPermissions: ['ADMIN', ACESSO_USUARIOS.editar], permissionMode: 'any' }
  },
  {
    path: 'integracoes',
    canActivate: [permissionGuard],
    loadComponent: () => import('./integracoes/integracoes.page').then(m => m.IntegracoesComponent),
    data: { title: 'Integrações', requiredPermissions: 'GERAL_CONFIG_SISTEMA' }
  },
  {
    path: 'preferencias',
    canActivate: [permissionGuard],
    loadComponent: () => import('./preferencias/preferencias').then(m => m.PreferenciasGeraisComponent),
    data: { title: 'Configurações gerais', requiredPermissions: 'GERAL_CONFIG_SISTEMA' }
  },
  {
    path: 'empresa',
    canActivate: [permissionGuard],
    loadComponent: () => import('./empresa/empresa').then(m => m.EmpresaConfig),
    data: {
      title: 'Empresa',
      breadcrumb: ['Administração', 'Empresa'],
      requiredPermissions: ['ADMIN', 'GERAL_CONFIG_SISTEMA', 'ADM_EMPRESA'],
      permissionMode: 'any'
    }
  },
  {
    path: 'transportadoras',
    canActivate: [permissionGuard],
    loadComponent: () => import('./transportadoras/transportadoras').then(m => m.TransportadorasComponent),
    data: {
      title: 'Transportadoras',
      requiredPermissions: ['GERAL_CONFIG_SISTEMA', 'FORN_LISTAR_PEDIDOS'],
      permissionMode: 'any'
    }
  },
  {
    path: 'seguradoras',
    canActivate: [permissionGuard],
    loadComponent: () => import('./seguradoras/seguradoras').then(m => m.SeguradorasComponent),
    data: {
      title: 'Seguradoras',
      requiredPermissions: ['GERAL_CONFIG_SISTEMA', 'OS_EDITAR'],
      permissionMode: 'any'
    }
  },
  {
    path: 'assinatura',
    loadComponent: () => import('./assinatura/assinatura').then(m => m.AssinaturaComponent),
    data: { title: 'Assinatura' }
  },
  {
    path: 'checklist',
    loadComponent: () => import('./checklist/checklist').then(m => m.Checklist),
    data: { title: 'Checklist' }
  },
  {
    path: 'colaboradores',
    canActivate: [permissionGuard],
    loadComponent: () => import('./colaboradores/colaboradores').then(m => m.Colaboradores),
    data: {
      title: 'Colaboradores',
      breadcrumb: ['Gestão de pessoas', 'Funcionários'],
      requiredPermissions: 'GERAL_CONFIG_SISTEMA'
    }
  },
  {
    path: 'colaboradores/cadastro',
    canActivate: [permissionGuard],
    loadComponent: () => import('./colaboradores/cadastro-colaborador/cadastro-colaborador').then(m => m.CadastroColaborador),
    data: { title: 'Novo Colaborador', requiredPermissions: 'GERAL_CONFIG_SISTEMA' }
  },
  {
    path: 'colaboradores/cadastro/:id',
    canActivate: [permissionGuard],
    loadComponent: () => import('./colaboradores/cadastro-colaborador/cadastro-colaborador').then(m => m.CadastroColaborador),
    data: { title: 'Editar Colaborador', requiredPermissions: 'GERAL_CONFIG_SISTEMA' }
  },
  {
    path: 'formas-pagamento',
    loadComponent: () => import('./formas-pagamento/formas-pagamento').then(m => m.FormasPagamento),
    data: { title: 'Formas de Pagamento' }
  },
  {
    path: 'categoria',
    loadComponent: () => import('./categoria/categoria').then(m => m.Categoria),
    data: { title: 'Categoria' }
  },
  {
    path: 'epis',
    canActivate: [permissionGuard],
    loadComponent: () => import('./epis/epis').then(m => m.EpisComponent),
    data: { title: 'EPIs', breadcrumb: ['Gestão de pessoas', 'EPIs'], requiredPermissions: 'GERAL_CONFIG_SISTEMA' }
  },
  {
    path: 'cargos',
    canActivate: [permissionGuard],
    loadComponent: () => import('./cargos/cargos').then(m => m.CargosComponent),
    data: { title: 'Cargos', breadcrumb: ['Gestão de pessoas', 'Funcionários'], requiredPermissions: 'GERAL_CONFIG_SISTEMA' }
  },
  {
    path: 'departamentos',
    canActivate: [permissionGuard],
    loadComponent: () => import('./departamentos/departamentos').then(m => m.Departamentos),
    data: { title: 'Áreas', requiredPermissions: 'GERAL_CONFIG_SISTEMA' }
  },
  {
    path: 'setores',
    loadComponent: () => import('./setores/setores').then(m => m.Setores),
    data: { title: 'Setores' }
  },
  {
    path: 'situacao',
    loadComponent: () => import('./situacao/situacao').then(m => m.Situacao),
    data: { title: 'Situações' }
  },
  {
    path: 'contas',
    loadComponent: () => import('./contas/contas').then(m => m.Contas),
    data: { title: 'Contas Bancárias' }
  },
  {
    path: 'localizacao',
    loadComponent: () => import('./localizacao/localizacao').then(m => m.Localizacao),
    data: { title: 'Localização' }
  },
  {
    path: 'inventario',
    canActivate: [permissionGuard],
    loadComponent: () => import('./inventario/inventario').then(m => m.Inventario),
    data: {
      title: 'Inventário',
      requiredPermissions: ['ADMIN', 'perm_inventario_visualizar_inventario'],
      permissionMode: 'any'
    }
  },
  {
    path: 'inventario/:id/itens',
    canActivate: [permissionGuard],
    loadComponent: () => import('./inventario/itens/itens-inventario-page').then(m => m.ItensInventarioPage),
    data: {
      title: 'Peças Bipadas',
      requiredPermissions: ['ADMIN', 'perm_inventario_visualizar_inventario'],
      permissionMode: 'any'
    }
  },
  {
    path: 'questionario-envio',
    loadComponent: () => import('./questionamento/questionamento').then(m => m.Questionamento),
    data: { title: 'Questionário de Envio' },
  },
  {
    path: 'informativos',
    canActivate: [permissionGuard],
    loadComponent: () => import('./informativos/informativos').then(m => m.InformativosComponent),
    data: { title: 'Informativos', requiredPermissions: ['ADMIN', 'perm_informativo_informativos'], permissionMode: 'any' }
  },
  {
    path: 'opcoes-envio',
    loadComponent: () => import('./modelos-mensagens/modelos-mensagens').then(m => m.ModelosMensagens),
    data: { title: 'Opções de Envio' },
  },
  {
    path: 'opcoes-envio/cadastro',
    loadComponent: () => import('./modelos-mensagens/cadastro-mensagem/cadastro-mensagem').then(m => m.CadastroMensagem),
    data: { title: 'Novo Modelo de Envio' },
  },
  {
    path: 'opcoes-envio/editar/:id',
    loadComponent: () => import('./modelos-mensagens/cadastro-mensagem/cadastro-mensagem').then(m => m.CadastroMensagem),
    data: { title: 'Editar Modelo de Envio' },
  },
  {
    path: 'permissoes',
    canActivate: [permissionGuard],
    loadComponent: () => import('./permissoes/permissoes').then(m => m.Permissoes),
    data: {
      title: 'Permissões',
      requiredPermissions: ['ADMIN', ACESSO_USUARIOS.visualizarGrupos],
      permissionMode: 'any'
    }
  },
  {
    path: 'permissoes/cadastro',
    canActivate: [permissionGuard],
    loadComponent: () => import('./permissoes/permissoes-cadastro').then(m => m.PermissoesCadastro),
    data: {
      title: 'Cadastro de Perfil',
      requiredPermissions: ['ADMIN', ACESSO_USUARIOS.adicionarGrupos],
      permissionMode: 'any'
    }
  },
  {
    path: 'permissoes/editar/:id',
    canActivate: [permissionGuard],
    loadComponent: () => import('./permissoes/permissoes-cadastro').then(m => m.PermissoesCadastro),
    data: {
      title: 'Editar Perfil',
      requiredPermissions: ['ADMIN', ACESSO_USUARIOS.visualizarGrupos, ACESSO_USUARIOS.gerenciarPermissoes],
      permissionMode: 'any'
    }
  },
  {
    path: 'veiculo-modelo',
    loadComponent: () => import('./veiculo-modelo/veiculo-modelo').then(m => m.VeiculoModelo),
    data: { title: 'Modelos de Veículo' }
  },
  {
    path: 'administrador',
    loadComponent: () => import('./administrador/administrador').then(m => m.Administrador),
    data: { title: 'Administrador' }
  },
  {
    path: '',
    redirectTo: 'usuarios',
    pathMatch: 'full'
  }
];
