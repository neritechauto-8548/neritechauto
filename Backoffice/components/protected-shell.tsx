'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  IconActivity, IconBuilding, IconChartBar, IconChevronLeft, IconCreditCard,
  IconFileAnalytics, IconHelpCircle, IconLayoutDashboard, IconLogout,
  IconMenu2, IconMessage, IconPlugConnected, IconSettings, IconShieldLock,
  IconUsers, IconCar, IconHistory,
} from '@tabler/icons-react';
import { useEffect, useState, type ReactNode } from 'react';
import { api, type BackofficeIdentity } from '@/lib/api';

const navigation = [
  { title: 'Início', items: [{ label: 'Visão geral', href: '/', icon: IconLayoutDashboard, permission: 'dashboard.visualizar', active: true }] },
  { title: 'Plataforma', items: [
    { label: 'Empresas', href: '/empresas', icon: IconBuilding, permission: 'empresas.visualizar', active: true },
    { label: 'Assinaturas', href: '/assinaturas', icon: IconCreditCard, permission: 'assinaturas.visualizar', active: true },
    { label: 'Financeiro SaaS', href: '/financeiro', icon: IconChartBar, permission: 'financeiro.visualizar', active: true },
    { label: 'Catálogo automotivo', href: '/catalogo', icon: IconCar, permission: 'catalogo.visualizar', active: true },
    { label: 'Administradores', href: '/usuarios', icon: IconUsers, permission: 'usuarios.visualizar', active: true },
  ] },
  { title: 'Operações', items: [
    { label: 'Suporte', href: '/suporte', icon: IconHelpCircle, permission: 'suporte.visualizar', active: true },
    { label: 'Comunicação', href: '/comunicacao', icon: IconMessage, permission: 'comunicacao.editar', active: true },
    { label: 'Integrações', href: '/integracoes', icon: IconPlugConnected, permission: 'integracoes.visualizar', active: true },
    { label: 'Monitoramento', href: '/monitoramento', icon: IconActivity, permission: 'monitoramento.visualizar', active: true },
    { label: 'Relatórios', href: '/relatorios', icon: IconFileAnalytics, permission: 'relatorios.visualizar', active: true },
  ] },
  { title: 'Administração', items: [
    { label: 'Auditoria', href: '/auditoria', icon: IconHistory, permission: 'auditoria.visualizar', active: true },
    { label: 'Configurações', href: '/administracao', icon: IconSettings, permission: 'administracao.editar', active: true },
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
  const [collapsed, setCollapsed] = useState(false);
  const identity = useQuery({ queryKey: ['backoffice', 'me'], queryFn: () => api<BackofficeIdentity>('/v1/backoffice/auth/me'), retry: false });
  useEffect(() => {
    if (identity.isError) router.replace('/login');
  }, [identity.isError, router]);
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
      <aside className="sidebar" aria-label="Navegação administrativa">
        <div className="brand-row"><span className="brand-mark">N</span>{!collapsed && <span className="brand-name">NERITECH <b>AUTO</b><small>BACKOFFICE</small></span>}</div>
        <nav className="main-nav">
          {navigation.map(group => <section className="nav-group" key={group.title}>
            {!collapsed && <h2>{group.title}</h2>}
            {group.items.filter(item => identity.data.permissoes.includes(item.permission)).map(item => {
              const Icon = item.icon;
              const selected = pathname === item.href || (['/suporte', '/integracoes', '/monitoramento', '/comunicacao', '/usuarios', '/assinaturas'].includes(item.href) && pathname.startsWith(`${item.href}/`));
              if (!item.active) return <div className="nav-item disabled" key={item.href} title="Módulo previsto para uma próxima fase" aria-disabled="true">
                <Icon size={18} stroke={1.7} /><span>{item.label}</span>{!collapsed && <small>Fase futura</small>}
              </div>;
              return <Link className={`nav-item${selected ? ' selected' : ''}`} href={item.href} key={item.href}
                aria-label={item.label} aria-current={selected ? 'page' : undefined} title={collapsed ? item.label : undefined}>
                <Icon size={18} stroke={1.7} /><span>{item.label}</span>
              </Link>;
            })}
          </section>)}
        </nav>
        <div className="sidebar-bottom"><div className="admin-badge"><span>{initials(identity.data.nome)}</span>{!collapsed && <div><strong>{identity.data.nome}</strong><small>{identity.data.perfis.map(profileLabel).join(' · ')}</small></div>}</div>
          <button className="icon-button sidebar-toggle" onClick={() => setCollapsed(value => !value)} aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'} title={collapsed ? 'Expandir menu' : 'Recolher menu'}>
            {collapsed ? <IconMenu2 size={18} /> : <IconChevronLeft size={18} />}
          </button>
        </div>
      </aside>
      <div className="workspace">
        <header className="topbar">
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
        <main className="page-content">{children}</main>
      </div>
    </div>
  );
}

function initials(name: string) { return name.split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase()).join(''); }
function profileLabel(profile: string) { return profile.toLocaleLowerCase('pt-BR').replaceAll('_', ' '); }
function routeName(path: string) { return path.startsWith('/empresas/') ? 'Empresa' : path.split('/').filter(Boolean).at(-1)?.replaceAll('-', ' ') ?? 'Visão geral'; }
