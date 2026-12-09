'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  IconActivity, IconBuilding, IconChartBar, IconChevronLeft, IconCreditCard,
  IconFileAnalytics, IconLayoutDashboard, IconLogout, IconMenu2, IconMessage,
  IconPlugConnected, IconSettings, IconShieldLock, IconUsers, IconCar, IconHistory,
} from '@tabler/icons-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { api, type BackofficeIdentity } from '@/lib/api';

type NavigationItem = {
  label: string;
  icon: typeof IconLayoutDashboard;
  href?: string;
  permission?: string;
  matchPrefix?: boolean;
  disabledReason?: string;
};

const navigation: { title: string; items: NavigationItem[] }[] = [
  { title: 'Início', items: [
    { label: 'Visão geral', href: '/', icon: IconLayoutDashboard, permission: 'dashboard.visualizar' },
  ] },
  { title: 'Empresas', items: [
    { label: 'Gerenciar empresas', href: '/empresas', icon: IconBuilding, permission: 'empresas.visualizar', matchPrefix: true },
    { label: 'Usuários das oficinas', href: '/usuarios/oficinas', icon: IconUsers, permission: 'usuarios.visualizar' },
  ] },
  { title: 'Comercial', items: [
    { label: 'Visão geral comercial', icon: IconChartBar, disabledReason: 'Fase futura' },
    { label: 'Avaliações gratuitas', icon: IconChartBar, disabledReason: 'Fase futura' },
    { label: 'Conversões', icon: IconChartBar, disabledReason: 'Fase futura' },
  ] },
  { title: 'Assinaturas', items: [
    { label: 'Gerenciar assinaturas', href: '/assinaturas', icon: IconCreditCard, permission: 'assinaturas.visualizar' },
    { label: 'Planos e preços', href: '/assinaturas/planos', icon: IconCreditCard, permission: 'assinaturas.visualizar' },
    { label: 'Eventos e conciliação Stripe', href: '/assinaturas/eventos', icon: IconCreditCard, permission: 'assinaturas.visualizar' },
  ] },
  { title: 'Financeiro', items: [
    { label: 'Visão geral financeira', icon: IconChartBar, disabledReason: 'Fase futura' },
    { label: 'Contas a pagar e receber', icon: IconChartBar, disabledReason: 'Fase futura' },
    { label: 'Movimentações financeiras', icon: IconChartBar, disabledReason: 'Fase futura' },
    { label: 'Faturas e pagamentos', href: '/financeiro', icon: IconChartBar, permission: 'financeiro.visualizar' },
  ] },
  { title: 'Catálogos', items: [
    { label: 'Catálogo de veículos', href: '/catalogo', icon: IconCar, permission: 'catalogo.visualizar' },
    { label: 'Atualizações de catálogo', href: '/catalogo/atualizacoes', icon: IconCar, permission: 'catalogo.visualizar' },
    { label: 'Importações', href: '/catalogo/importacoes', icon: IconCar, permission: 'catalogo.visualizar' },
  ] },
  { title: 'Marketing', items: [
    { label: 'Site institucional', icon: IconMessage, disabledReason: 'Escopo pendente' },
    { label: 'Comunicações', href: '/comunicacao', icon: IconMessage, permission: 'comunicacao.editar' },
    { label: 'Analytics', icon: IconMessage, disabledReason: 'Fase futura' },
  ] },
  { title: 'Operações', items: [
    { label: 'Monitoramento', href: '/monitoramento', icon: IconActivity, permission: 'monitoramento.visualizar' },
    { label: 'Integrações', href: '/integracoes', icon: IconPlugConnected, permission: 'integracoes.visualizar' },
    { label: 'Processamentos', icon: IconActivity, disabledReason: 'Fase futura' },
    { label: 'Links úteis', icon: IconPlugConnected, disabledReason: 'Fase futura' },
  ] },
  { title: 'Relatórios', items: [
    { label: 'Central de relatórios', href: '/relatorios', icon: IconFileAnalytics, permission: 'relatorios.visualizar' },
  ] },
  { title: 'Jurídico', items: [
    { label: 'Documentos jurídicos', icon: IconShieldLock, disabledReason: 'Fase futura' },
    { label: 'Histórico de aceites', icon: IconShieldLock, disabledReason: 'Fase futura' },
    { label: 'Privacidade e LGPD', icon: IconShieldLock, disabledReason: 'Fase futura' },
  ] },
  { title: 'Administração', items: [
    { label: 'Dados da empresa', icon: IconBuilding, disabledReason: 'Fase futura' },
    { label: 'Administradores', href: '/usuarios', icon: IconUsers, permission: 'usuarios.visualizar' },
    { label: 'Perfis e permissões', href: '/usuarios/perfis', icon: IconUsers, permission: 'usuarios.visualizar' },
    { label: 'Auditoria', href: '/auditoria', icon: IconHistory, permission: 'auditoria.visualizar' },
    { label: 'Configurações', href: '/administracao', icon: IconSettings, permission: 'administracao.editar' },
    { label: 'Configurações de e-mail', icon: IconSettings, disabledReason: 'Fase futura' },
    { label: 'Modelos de mensagens', href: '/comunicacao/modelos', icon: IconMessage, permission: 'comunicacao.editar' },
  ] },
];

const environmentLabels = {
  dev: 'DEV',
  hml: 'Homologação',
  prd: 'Produção',
  unknown: 'Ambiente não informado',
};

export type BackofficeEnvironment = keyof typeof environmentLabels;

export function ProtectedShell({ children, environment }: { children: ReactNode; environment: BackofficeEnvironment }) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const pathname = usePathname();
  const mobileMenuButton = useRef<HTMLButtonElement>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const identity = useQuery({ queryKey: ['backoffice', 'me'], queryFn: () => api<BackofficeIdentity>('/v1/backoffice/auth/me'), retry: false });
  useEffect(() => {
    if (identity.isError) router.replace('/login');
  }, [identity.isError, router]);
  useEffect(() => {
    const closeOnHistoryNavigation = () => setMobileMenuOpen(false);
    window.addEventListener('popstate', closeOnHistoryNavigation);
    return () => window.removeEventListener('popstate', closeOnHistoryNavigation);
  }, []);
  useEffect(() => {
    if (!mobileMenuOpen) return;
    const menuButton = mobileMenuButton.current;
    document.querySelector<HTMLElement>('#backoffice-sidebar a')?.focus();
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      menuButton?.focus();
    };
  }, [mobileMenuOpen]);
  const logout = useMutation({
    mutationFn: () => api<void>('/v1/backoffice/auth/logout', { method: 'POST' }),
    onSettled: async () => {
      await queryClient.clear();
      router.replace('/login');
    },
  });

  if (identity.isPending) return <div className="boot-screen"><span className="spinner" />Verificando sessão administrativa…</div>;
  if (identity.isError || !identity.data) {
    return <div className="boot-screen">Redirecionando para o acesso administrativo…</div>;
  }

  return (
    <div className={`app-shell${collapsed ? ' is-collapsed' : ''}`}>
      <a className="skip-link" href="#conteudo-principal">Pular para o conteúdo</a>
      <aside id="backoffice-sidebar" className={`sidebar${mobileMenuOpen ? ' mobile-open' : ''}`} aria-label="Navegação administrativa">
        <div className="brand-row"><span className="brand-mark">N</span>{!collapsed && <span className="brand-name">NERITECH <b>AUTO</b><small>BACKOFFICE</small></span>}</div>
        <nav className="main-nav">
          {navigation.map(group => {
            const items = group.items.filter(item => item.href
              ? identity.data.permissoes.includes(item.permission ?? '')
              : identity.data.perfis.includes('SUPERADMINISTRADOR'));
            if (!items.length) return null;
            return <section className="nav-group" key={group.title}>
              {!collapsed && <h2>{group.title}</h2>}
              {items.map((item, index) => {
                const Icon = item.icon;
                if (!item.href) return <div className="nav-item disabled" key={`${group.title}-${item.label}`} title={collapsed ? `${item.label} — ${item.disabledReason ?? 'Fase futura'}` : undefined} aria-disabled="true">
                  <Icon size={18} stroke={1.7} /><span>{item.label}</span>{!collapsed && <small>{item.disabledReason ?? 'Fase futura'}</small>}
                </div>;
                const selected = pathname === item.href || ('matchPrefix' in item && item.matchPrefix === true && pathname.startsWith(`${item.href}/`));
                return <Link className={`nav-item${selected ? ' selected' : ''}`} href={item.href} key={`${group.title}-${item.label}-${index}`} aria-label={item.label} title={collapsed ? item.label : undefined} aria-current={selected ? 'page' : undefined} onClick={() => setMobileMenuOpen(false)}>
                  <Icon size={18} stroke={1.7} /><span>{item.label}</span>
                </Link>;
              })}
            </section>;
          })}
        </nav>
        <div className="sidebar-bottom"><div className="admin-badge"><span>{initials(identity.data.nome)}</span>{!collapsed && <div><strong>{identity.data.nome}</strong><small>{identity.data.perfis.map(profileLabel).join(' · ')}</small></div>}</div>
          <button className="icon-button sidebar-toggle" onClick={() => setCollapsed(value => !value)} aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'} title={collapsed ? 'Expandir menu' : 'Recolher menu'}>
            {collapsed ? <IconMenu2 size={18} /> : <IconChevronLeft size={18} />}
          </button>
        </div>
      </aside>
      {mobileMenuOpen && <button className="sidebar-backdrop" type="button" aria-label="Fechar menu de navegação" onClick={() => setMobileMenuOpen(false)} />}
      <div className="workspace">
        <header className="topbar">
          <button ref={mobileMenuButton} className="icon-button mobile-menu-toggle" type="button" aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'} aria-controls="backoffice-sidebar" aria-expanded={mobileMenuOpen} onClick={() => setMobileMenuOpen(value => !value)}><IconMenu2 size={18} /></button>
          <div className="crumb">
            <IconShieldLock size={18} aria-hidden="true" />
            <span>Administração global</span><b aria-hidden="true">/</b>
            <strong>{pathname === '/' ? 'Visão geral' : routeName(pathname)}</strong>
          </div>
          <div className="top-actions">
            <span className="environment-tag" data-environment={environment}>
              <i aria-hidden="true" />
              <span>{environmentLabels[environment]}</span>
            </span>
            <button className="icon-button" onClick={() => logout.mutate()} disabled={logout.isPending} aria-label="Sair" title="Sair"><IconLogout size={18} /></button>
          </div>
        </header>
        <main id="conteudo-principal" className="page-content" tabIndex={-1}>{children}</main>
      </div>
    </div>
  );
}

function initials(name: string) { return name.split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join(''); }
function profileLabel(profile: string) { return profile.toLocaleLowerCase('pt-BR').replaceAll('_', ' '); }
function routeName(path: string) { if (path.startsWith('/empresas/')) return 'Empresa'; if (path === '/comunicacao/modelos') return 'Modelos de mensagens'; if (path === '/comunicacao') return 'Comunicações'; return path.split('/').filter(Boolean).at(-1)?.replaceAll('-', ' ') ?? 'Visão geral'; }
