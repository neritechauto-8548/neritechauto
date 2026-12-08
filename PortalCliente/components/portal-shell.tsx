'use client';

import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { IconBell, IconCalendar, IconCar, IconChevronLeft, IconChevronRight, IconFileText, IconFiles, IconHome, IconLogout, IconRefresh, IconUser, IconTool } from '@tabler/icons-react';
import type { PortalOficina, PortalSessao } from '@/lib/portal-contract';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ThemeSwitcher } from '@/components/theme-control';
import { Brand } from '@/components/brand';

type PortalContextValue = {
  sessao: PortalSessao | null;
  oficina: PortalOficina | null;
  carregando: boolean;
};

const PortalContext = createContext<PortalContextValue | null>(null);

export function usePortalContext() {
  const context = useContext(PortalContext);
  if (!context) throw new Error('usePortalContext precisa estar dentro do PortalShell.');
  return context;
}

const navigation = [
  { href: '/inicio', label: 'Início', icon: IconHome },
  { href: '/agendamentos', label: 'Agendamentos', icon: IconCalendar },
  { href: '/veiculos', label: 'Meus veículos', icon: IconCar },
  { href: '/servicos', label: 'Meus serviços', icon: IconTool },
  { href: '/orcamentos', label: 'Orçamentos', icon: IconFileText },
  { href: '/documentos', label: 'Documentos', icon: IconFiles },
  { href: '/conta', label: 'Minha conta', icon: IconUser },
];

export function PortalShell({ children, ambiente }: { children: React.ReactNode; ambiente?: 'DEV' | 'HML' }) {
  const pathname = usePathname();
  const router = useRouter();
  const [sessao, setSessao] = useState<PortalSessao | null>(null);
  const [oficina, setOficina] = useState<PortalOficina | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');
  const [selecionando, setSelecionando] = useState(false);
  const [menuRecolhido, setMenuRecolhido] = useState(false);

  useEffect(() => {
    let ativo = true;
    async function carregarSessao() {
      try {
        const response = await fetch('/api/portal/sessao', { cache: 'no-store' });
        if (!response.ok) {
          if (response.status === 401) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
          else if (ativo) setErro('Não foi possível carregar sua conta. Tente novamente.');
          return;
        }
        const data = await response.json() as PortalSessao;
        if (!ativo) return;
        setSessao(data);
        const vinculadas = data.oficinas.filter((item) => item.estado === 'ATIVO');
        if (vinculadas.length === 0) {
          setErro('Sua conta não possui uma oficina com acesso ativo. Entre em contato com a oficina.');
          return;
        }
        let preferida: string | null = null;
        try { preferida = window.sessionStorage.getItem('portal-vinculo'); } catch { /* storage pode estar indisponível */ }
        const primeira = vinculadas.find((item) => item.vinculoId === preferida) ?? vinculadas[0];
        await selecionarOficina(primeira, ativo);
      } catch {
        if (ativo) setErro('Falha de conexão. Verifique sua rede e tente novamente.');
      } finally {
        if (ativo) setCarregando(false);
      }
    }

    async function selecionarOficina(item: PortalOficina, stillActive: boolean) {
      const response = await fetch(`/api/portal/oficinas/${item.vinculoId}/selecionar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
      });
      if (!response.ok) {
        if (stillActive) setErro('Não foi possível validar a oficina selecionada. Atualize e tente novamente.');
        return;
      }
      if (!stillActive) return;
      setOficina(item);
      setErro('');
      try { window.sessionStorage.setItem('portal-vinculo', item.vinculoId); } catch { /* contexto permanece na memória da aba */ }
    }

    void carregarSessao();
    return () => { ativo = false; };
    // A seleção deve ser validada uma vez por montagem; cada dado continua revalidado no backend.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function trocarOficina(vinculoId: string) {
    const item = sessao?.oficinas.find((candidate) => candidate.vinculoId === vinculoId && candidate.estado === 'ATIVO');
    if (!item) return;
    setSelecionando(true);
    setOficina(null);
    setErro('');
    try {
      const response = await fetch(`/api/portal/oficinas/${item.vinculoId}/selecionar`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
      });
      if (!response.ok) {
        setErro('Essa oficina não está mais disponível. Atualize a página para continuar.');
        return;
      }
      setOficina(item);
      try { window.sessionStorage.setItem('portal-vinculo', item.vinculoId); } catch { /* contexto permanece na memória da aba */ }
    } catch {
      setErro('Falha de conexão ao trocar de oficina.');
    } finally {
      setSelecionando(false);
    }
  }

  async function sair() {
    await fetch('/api/portal/logout', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, cache: 'no-store',
    }).catch(() => undefined);
    try { window.sessionStorage.removeItem('portal-vinculo'); } catch { /* sem armazenamento local */ }
    router.replace('/login');
    router.refresh();
  }

  const contextValue = useMemo(() => ({ sessao, oficina, carregando }), [sessao, oficina, carregando]);
  return (
    <PortalContext.Provider value={contextValue}>
      <div className="portal-app">
        <a className="portal-skip-link" href="#portal-main-content">Pular para o conteúdo principal</a>
        <header className="portal-app-header">
          <Brand href="/inicio" />
          <div className="portal-header-actions">
            <div className="portal-theme-group">
              {ambiente && <span className="portal-environment-badge" aria-label={`Ambiente ${ambiente}`}>{ambiente}</span>}
              <ThemeSwitcher />
            </div>
            {sessao && sessao.oficinas.length > 1 && (
              <label className="office-select-field">
                <span>Oficina</span>
                <select
                  aria-label="Selecionar oficina"
                  value={oficina?.vinculoId ?? ''}
                  disabled={carregando || selecionando}
                  onChange={(event) => void trocarOficina(event.target.value)}
                >
                  {!oficina && <option value="">Validando vínculo…</option>}
                  {sessao.oficinas.map((item) => (
                    <option key={item.vinculoId} value={item.vinculoId} disabled={item.estado !== 'ATIVO'}>
                      {item.nome}{item.estado === 'SUSPENSO' ? ' — suspenso' : ''}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <Link href="/notificacoes" aria-label="Notificações"
              aria-current={pathname === '/notificacoes' ? 'page' : undefined}
              className={cn(buttonVariants({ variant: 'ghost' }), 'portal-notification-link')}>
              <IconBell size={18} aria-hidden="true"/><span>Notificações</span>
            </Link>
            <span className="portal-account-name" title={sessao?.conta.email}>{sessao?.conta.nome ?? ''}</span>
            <Button variant="ghost" className="portal-logout" onClick={() => void sair()} aria-label="Sair da conta">
              <IconLogout size={17} aria-hidden="true" /><span>Sair</span>
            </Button>
          </div>
        </header>
        <div className={cn('portal-app-body', menuRecolhido && 'portal-app-body-collapsed')}>
          <nav className="portal-nav" aria-label="Navegação do Portal">
            <div className="portal-nav-links" id="portal-nav-links">
              {navigation.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} aria-label={label} title={menuRecolhido ? label : undefined}
                  aria-current={pathname === href ? 'page' : undefined}
                  className={`portal-nav-link${pathname === href ? ' is-active' : ''}`}
                  onClick={() => { if (menuRecolhido) setMenuRecolhido(false); }}>
                  <Icon size={20} aria-hidden="true" /><span className="portal-nav-label">{label}</span>
                </Link>
              ))}
            </div>
            <button type="button" className="portal-nav-toggle"
              aria-label={menuRecolhido ? 'Expandir menu lateral' : 'Recolher menu lateral'}
              aria-controls="portal-nav-links" aria-expanded={!menuRecolhido}
              title={menuRecolhido ? 'Expandir menu lateral' : 'Recolher menu lateral'}
              onClick={() => setMenuRecolhido((recolhido) => !recolhido)}>
              {menuRecolhido ? <IconChevronRight size={20} aria-hidden="true" /> : <IconChevronLeft size={20} aria-hidden="true" />}
              <span className="portal-nav-toggle-label">{menuRecolhido ? 'Expandir menu' : 'Recolher menu'}</span>
            </button>
          </nav>
          <main id="portal-main-content" tabIndex={-1} className="portal-main" key={oficina?.vinculoId ?? 'sem-oficina'}>
            {carregando ? <div className="portal-status" role="status"><IconRefresh size={18} />Validando sua sessão…</div> : null}
            {!carregando && erro ? <div className="portal-error" role="alert">{erro}</div> : null}
            {!carregando && !erro && oficina ? children : null}
          </main>
        </div>
      </div>
    </PortalContext.Provider>
  );
}
