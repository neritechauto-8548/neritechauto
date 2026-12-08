'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {IconArrowRight as ArrowRight, IconFileText as FileText} from '@tabler/icons-react';
import type { PortalOrcamentoStatus, PortalOrcamentosPagina } from '@/lib/portal-contract';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { usePortalContext } from '@/components/portal-shell';

const statusLabel: Record<PortalOrcamentoStatus, string> = {
  AGUARDANDO: 'Aguardando resposta',
  APROVADO: 'Aprovado',
  PARCIALMENTE_APROVADO: 'Aprovado parcialmente',
  RECUSADO: 'Recusado',
  EXPIRADO: 'Expirado',
  CANCELADO: 'Cancelado',
  CONVERTIDO_OS: 'Convertido em ordem de serviço',
  EM_REVISAO: 'Em revisão pela oficina',
};

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' });

export default function OrcamentosPage() {
  const router = useRouter();
  const { oficina } = usePortalContext();
  const [page, setPage] = useState(0);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [data, setData] = useState<PortalOrcamentosPagina | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (signal: AbortSignal) => {
    if (!oficina) return;
    setLoading(true);
    setError('');
    try {
      const query = new URLSearchParams({ page: String(page), size: '20' });
      if (search) query.set('q', search);
      if (status) query.set('status', status);
      const response = await fetch(`/api/portal/orcamentos?${query.toString()}`, {
        cache: 'no-store', signal, headers: { 'X-Portal-Vinculo': oficina.vinculoId },
      });
      if (response.status === 401) {
        router.replace(`/login?next=${encodeURIComponent('/orcamentos')}`);
        return;
      }
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(typeof body?.message === 'string' ? body.message : 'Não foi possível carregar os orçamentos.');
        return;
      }
      setData(body as PortalOrcamentosPagina);
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') return;
      setError('Falha de conexão ao carregar os orçamentos. Tente novamente.');
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [oficina, page, router, search, status]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  return (
    <div className="portal-page">
      <div className="portal-page-heading">
        <p className="eyebrow">{oficina?.nome}</p>
        <h1>Orçamentos</h1>
        <p className="portal-page-intro">Consulte os orçamentos compartilhados pela oficina selecionada.</p>
      </div>

      <form className="portal-quote-filters" onSubmit={(event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setPage(0);
        setSearch(searchInput.trim());
      }}>
        <label>Buscar orçamento, veículo ou placa
          <input value={searchInput} maxLength={100} onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Número, veículo ou placa" />
        </label>
        <label>Filtrar por status
          <select value={status} onChange={(event) => { setPage(0); setStatus(event.target.value); }}>
            <option value="">Todos os status</option>
            {Object.entries(statusLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <Button type="submit" variant="secondary">Buscar</Button>
        {(search || status) && <Button type="button" variant="secondary" onClick={() => {
          setSearchInput(''); setSearch(''); setStatus(''); setPage(0);
        }}>Limpar filtros</Button>}
      </form>

      {loading && <p className="portal-status" role="status">Carregando orçamentos…</p>}
      {!loading && error && <div className="portal-error" role="alert">{error}</div>}
      {!loading && !error && data?.items.length === 0 && (
        <Card className="portal-empty-card"><CardContent>
          <span className="portal-icon-tile"><FileText size={20} /></span>
          <h2>{search || status ? 'Nenhum orçamento corresponde aos filtros' : 'Nenhum orçamento compartilhado'}</h2>
          <p>{search || status ? 'Ajuste os filtros para consultar outros orçamentos.' : 'Quando a oficina compartilhar um orçamento, ele aparecerá aqui.'}</p>
        </CardContent></Card>
      )}
      {!loading && !error && data && data.items.length > 0 && (
        <>
          <div className="portal-quote-list" aria-label={`${data.total} orçamentos`}>
            {data.items.map((quote) => (
              <Card key={quote.id} className="portal-quote-card">
                <CardContent>
                  <span className="portal-icon-tile"><FileText size={20} /></span>
                  <div className="portal-quote-copy">
                    <div className="portal-quote-title-row">
                      <h2>Orçamento {quote.numero}</h2>
                      <span className={`portal-quote-status portal-quote-status-${quote.status.toLowerCase()}`}>
                        {statusLabel[quote.status]}
                      </span>
                    </div>
                    <p>{[quote.veiculo, quote.placa].filter(Boolean).join(' · ') || 'Veículo não informado'}</p>
                    <p>{quote.emitidoEm ? `Enviado em ${date.format(new Date(quote.emitidoEm))}` : 'Data de envio indisponível'}</p>
                  </div>
                  <strong className="portal-quote-total">{money.format(quote.valorTotal)}</strong>
                  <Link className="portal-card-link" href={`/orcamentos/${quote.id}`} aria-label={`Consultar orçamento ${quote.numero}`}>
                    Consultar <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="portal-pagination" aria-label="Paginação de orçamentos">
            <Button variant="secondary" disabled={data.page === 0 || loading}
              onClick={() => setPage((value) => Math.max(0, value - 1))}>Anterior</Button>
            <span>Página {data.page + 1} de {Math.max(1, Math.ceil(data.total / data.size))}</span>
            <Button variant="secondary" disabled={(data.page + 1) * data.size >= data.total || loading}
              onClick={() => setPage((value) => value + 1)}>Próxima</Button>
          </div>
        </>
      )}
    </div>
  );
}
