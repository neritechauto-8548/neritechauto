'use client';

import { useCallback, useEffect, useState } from 'react';
import { IconBell, IconCircleCheck, IconRefresh } from '@tabler/icons-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { usePortalContext } from '@/components/portal-shell';
import { normalizePortalNotificationsPage, type PortalNotificacoesPagina } from '@/lib/portal-notification-contract';

type Filtro = 'todas' | 'nao-lidas';

export function PortalNotifications() {
  const { oficina } = usePortalContext();
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [paginaAtual, setPaginaAtual] = useState(0);
  const [pagina, setPagina] = useState<PortalNotificacoesPagina | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [salvandoId, setSalvandoId] = useState<string | null>(null);
  const [erro, setErro] = useState('');
  const [atualizacao, setAtualizacao] = useState(0);

  const carregar = useCallback(async (signal: AbortSignal) => {
    if (!oficina) return;
    setCarregando(true);
    setErro('');
    const query = new URLSearchParams({ page: String(paginaAtual), size: '20' });
    if (filtro === 'nao-lidas') query.set('lida', 'false');
    try {
      const response = await fetch(`/api/portal/notificacoes?${query.toString()}`, {
        cache: 'no-store', signal,
        headers: { 'X-Portal-Vinculo': oficina.vinculoId },
      });
      if (!response.ok) {
        setErro(response.status === 401
          ? 'Sua sessão expirou. Entre novamente para continuar.'
          : response.status === 403 || response.status === 404
            ? 'Este vínculo não está mais disponível para consultar notificações.'
            : 'Não foi possível carregar suas notificações. Tente novamente.');
        setPagina(null);
        return;
      }
      const data: unknown = await response.json().catch(() => null);
      const validada = normalizePortalNotificationsPage(data);
      if (!validada) {
        setErro('A resposta recebida não está em um formato válido. Atualize a página para tentar novamente.');
        setPagina(null);
        return;
      }
      if (paginaAtual > 0 && validada.items.length === 0 && validada.total > 0) {
        setPagina(null);
        setPaginaAtual(Math.ceil(validada.total / validada.size) - 1);
        return;
      }
      setPagina(validada);
    } catch (falha) {
      if (!signal.aborted && !(falha instanceof DOMException && falha.name === 'AbortError')) {
        setErro('Falha de conexão. Verifique sua rede e tente novamente.');
        setPagina(null);
      }
    } finally {
      if (!signal.aborted) setCarregando(false);
    }
  }, [filtro, oficina, paginaAtual]);

  useEffect(() => {
    const controller = new AbortController();
    void carregar(controller.signal);
    return () => controller.abort();
  }, [carregar, atualizacao]);

  async function marcarLida(id: string) {
    if (!oficina || salvandoId) return;
    setSalvandoId(id);
    setErro('');
    try {
      const response = await fetch(`/api/portal/notificacoes/${id}/ler`, {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-Portal-Vinculo': oficina.vinculoId },
        body: '{}',
      });
      if (!response.ok && response.status !== 404) {
        setErro(response.status === 401
          ? 'Sua sessão expirou. Entre novamente para continuar.'
          : 'Não foi possível atualizar esta notificação. Tente novamente.');
        return;
      }
      setAtualizacao((valor) => valor + 1);
    } catch {
      setErro('Falha de conexão ao atualizar a notificação. Tente novamente.');
    } finally {
      setSalvandoId(null);
    }
  }

  return <div className="portal-page">
    <header className="portal-page-heading">
      <h1>Notificações</h1>
      <p className="portal-page-intro">Acompanhe as atualizações desta oficina sobre seus agendamentos e serviços.</p>
    </header>

    <div className="portal-notification-filters" role="group" aria-label="Filtrar notificações">
      <Button type="button" variant={filtro === 'todas' ? 'primary' : 'secondary'}
        aria-pressed={filtro === 'todas'} onClick={() => { setPaginaAtual(0); setFiltro('todas'); }}>Todas</Button>
      <Button type="button" variant={filtro === 'nao-lidas' ? 'primary' : 'secondary'}
        aria-pressed={filtro === 'nao-lidas'} onClick={() => { setPaginaAtual(0); setFiltro('nao-lidas'); }}>Não lidas</Button>
    </div>

    {erro ? <p className="portal-error" role="alert">{erro}</p> : null}
    {carregando ? <p className="portal-status" role="status" aria-live="polite">
      <IconRefresh size={18} aria-hidden="true"/>Carregando notificações…
    </p> : null}

    {!carregando && !erro && pagina?.items.length === 0 ? <Card className="portal-notification-empty">
      <CardHeader><IconBell size={22} aria-hidden="true"/><CardTitle>Nenhuma notificação</CardTitle></CardHeader>
      <CardContent><p>{filtro === 'nao-lidas'
        ? 'Você não tem notificações pendentes de leitura nesta oficina.'
        : 'Quando houver uma atualização, ela aparecerá aqui.'}</p></CardContent>
    </Card> : null}

    {!carregando && !erro && pagina?.items.length ? <section className="portal-notification-list"
      aria-label={`Notificações, ${pagina.total} no total`}>
      {pagina.items.map((item) => <Card key={item.id} className={`portal-notification-card${item.lida ? '' : ' is-unread'}`}>
        <CardHeader className="portal-notification-header">
          <div className="portal-notification-title-row">
            <CardTitle>{item.titulo}</CardTitle>
            {!item.lida ? <span className="portal-notification-unread">Não lida</span> : null}
          </div>
          <time dateTime={item.criadaEm} className="portal-notification-date">
            {new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(item.criadaEm))}
          </time>
        </CardHeader>
        <CardContent className="portal-notification-content">
          <p>{item.mensagem}</p>
          {!item.lida ? <Button type="button" variant="secondary" disabled={salvandoId !== null}
            aria-label={`Marcar “${item.titulo}” como lida`}
            onClick={() => void marcarLida(item.id)}>
            <IconCircleCheck size={17} aria-hidden="true"/>
            {salvandoId === item.id ? 'Atualizando…' : 'Marcar como lida'}
          </Button> : null}
        </CardContent>
      </Card>)}
      {pagina.total > pagina.size ? <nav className="portal-notification-pagination" aria-label="Paginação de notificações">
        <Button type="button" variant="secondary" disabled={pagina.page === 0 || carregando}
          onClick={() => setPaginaAtual((page) => Math.max(0, page - 1))}>Anterior</Button>
        <span className="portal-notification-count" role="status" aria-live="polite">
          Página {pagina.page + 1} de {Math.ceil(pagina.total / pagina.size)}
        </span>
        <Button type="button" variant="secondary" disabled={(pagina.page + 1) * pagina.size >= pagina.total || carregando}
          onClick={() => setPaginaAtual((page) => Math.min(Math.ceil(pagina.total / pagina.size) - 1, page + 1))}>Próxima</Button>
      </nav> : null}
    </section> : null}
  </div>;
}
