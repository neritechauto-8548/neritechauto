'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { IconChevronLeft, IconChevronRight, IconChartBar, IconFileInvoice, IconSearch } from '@tabler/icons-react';
import { api, type BackofficeFinancePayment, type BackofficeFinanceSummary, type PageResponse } from '@/lib/api';

export default function FinanceiroPage() {
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');
  const [status, setStatus] = useState('');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [pagina, setPagina] = useState(0);
  const parametros = new URLSearchParams({ busca: termo, pagina: String(pagina), tamanho: '25' });
  if (status) parametros.set('status', status);
  if (dataInicio) parametros.set('dataInicio', dataInicio);
  if (dataFim) parametros.set('dataFim', dataFim);
  const filtros = `busca=${encodeURIComponent(termo)}&status=${encodeURIComponent(status)}&dataInicio=${encodeURIComponent(dataInicio)}&dataFim=${encodeURIComponent(dataFim)}`;
  const pagamentos = useQuery({ queryKey: ['backoffice', 'financeiro', termo, status, dataInicio, dataFim, pagina], queryFn: () => api<PageResponse<BackofficeFinancePayment>>(`/v1/backoffice/financeiro/pagamentos?${parametros}`) });
  const resumo = useQuery({ queryKey: ['backoffice', 'financeiro', 'resumo', termo, status, dataInicio, dataFim], queryFn: () => api<BackofficeFinanceSummary>(`/v1/backoffice/financeiro/resumo?${filtros}`) });

  function pesquisar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPagina(0);
    setTermo(busca.trim());
  }

  function limpar() {
    setBusca(''); setTermo(''); setStatus(''); setDataInicio(''); setDataFim(''); setPagina(0);
  }

  return <>
    <div className="page-heading"><div><span className="eyebrow">PLATAFORMA</span><h1>Financeiro SaaS</h1><p>Valores de faturas da plataforma confirmados pelos eventos recebidos do Stripe.</p></div></div>
    {resumo.isError && <div className="alert error" role="alert">{resumo.error.message}<button onClick={() => resumo.refetch()}>Tentar novamente</button></div>}
    {resumo.isPending ? <div className="metrics-grid"><article className="metric-card"><div className="skeleton metric-skeleton" /></article></div> : resumo.data?.porMoeda.length ? <div className="finance-summary-grid">{resumo.data.porMoeda.map(moeda => <section className="panel finance-currency-card" key={moeda.moeda}><div className="metric-top"><span>Receita registrada · {moeda.moeda}</span><span className="metric-icon"><IconChartBar size={18} /></span></div><strong>{formatMoney(moeda.recebido, moeda.moeda)}</strong><div className="finance-summary-stats"><span>{moeda.pagos.toLocaleString('pt-BR')} pagamentos confirmados</span><span>Pendente: {formatMoney(moeda.pendente, moeda.moeda)} · {moeda.pendentes}</span><span>Recusado: {formatMoney(moeda.recusado, moeda.moeda)} · {moeda.recusados}</span></div></section>)}</div> : <div className="finance-summary-note">Os valores são agregados separadamente por moeda. Somente pagamentos registrados no webhook entram na receita recebida; estimativas comerciais não são tratadas como recebimento.</div>}
    <section className="panel finance-panel" aria-label="Pagamentos e faturas">
      <div className="table-toolbar"><form className="search-form" onSubmit={pesquisar}><IconSearch size={18} /><input aria-label="Buscar pagamentos" maxLength={100} placeholder="Buscar oficina ou ID de fatura" value={busca} onChange={event => setBusca(event.target.value)} /><button type="submit">Buscar</button></form><select className="catalog-select" aria-label="Filtrar status do pagamento" value={status} onChange={event => { setStatus(event.target.value); setPagina(0); }}><option value="">Todos os status</option><option value="PAGO">Pago</option><option value="PENDENTE">Pendente</option><option value="RECUSADO">Recusado</option><option value="CANCELADO">Cancelado</option></select><label className="finance-date">De<input aria-label="Data inicial" type="date" value={dataInicio} max={dataFim || undefined} onChange={event => { setDataInicio(event.target.value); setPagina(0); }} /></label><label className="finance-date">Até<input aria-label="Data final" type="date" value={dataFim} min={dataInicio || undefined} onChange={event => { setDataFim(event.target.value); setPagina(0); }} /></label><button className="button-secondary" type="button" onClick={limpar} disabled={!busca && !termo && !status && !dataInicio && !dataFim}>Limpar filtros</button><span>{pagamentos.data?.totalItens.toLocaleString('pt-BR') ?? '—'} faturas</span></div>
      {pagamentos.isError && <div className="alert error" role="alert">{pagamentos.error.message}<button onClick={() => pagamentos.refetch()}>Tentar novamente</button></div>}
      {pagamentos.isPending ? <div className="loading-table"><span className="spinner" />Consultando pagamentos registrados…</div> : pagamentos.data?.itens.length ? <>
        <div className="table-scroll"><table className="data-table"><thead><tr><th>Atualização</th><th>Oficina</th><th>Invoice ID</th><th>Status</th><th>Valor</th><th>Pago em</th><th>Fatura</th></tr></thead><tbody>{pagamentos.data.itens.map(item => <tr key={item.id}><td>{formatDateTime(item.atualizadoEm)}</td><td><Link href={`/empresas/${item.empresaId}`}>{item.empresa}</Link><small className="finance-subscription-id">Subscription: {item.subscriptionId || '—'}</small></td><td><code>{item.invoiceId}</code></td><td><span className={`status-badge ${statusClass(item.status)}`}>{statusLabel(item.status)}</span></td><td>{formatMoney(item.valor, item.moeda)}</td><td>{item.pagoEm ? formatDateTime(item.pagoEm) : '—'}</td><td>{isStripeInvoiceUrl(item.urlFatura) ? <a href={item.urlFatura!} target="_blank" rel="noreferrer">Abrir fatura</a> : '—'}</td></tr>)}</tbody></table></div>
        <footer className="table-pagination"><span>Mostrando {pagamentos.data.itens.length} de {pagamentos.data.totalItens} registros</span><div><button disabled={pagina === 0 || pagamentos.isFetching} onClick={() => setPagina(value => value - 1)} aria-label="Página anterior"><IconChevronLeft size={17} /></button><span>Página {pagina + 1} de {Math.max(pagamentos.data.totalPaginas, 1)}</span><button disabled={pagina + 1 >= pagamentos.data.totalPaginas || pagamentos.isFetching} onClick={() => setPagina(value => value + 1)} aria-label="Próxima página"><IconChevronRight size={17} /></button></div></footer>
      </> : <div className="empty-state"><span><IconFileInvoice size={22} /></span><h2>Nenhum pagamento registrado</h2><p>Faturas aparecerão aqui quando os webhooks do Stripe forem recebidos.</p></div>}
    </section>
  </>;
}

function formatMoney(value: number, currency: string) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: /^[A-Z]{3}$/.test(currency) ? currency : 'BRL' }).format(value);
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
}

function statusLabel(status: string) {
  return ({ PAGO: 'Pago', PENDENTE: 'Pendente', RECUSADO: 'Recusado', CANCELADO: 'Cancelado' } as Record<string, string>)[status] ?? status;
}

function statusClass(status: string) {
  return ({ PAGO: 'active', PENDENTE: 'warning', RECUSADO: 'inactive', CANCELADO: 'inactive' } as Record<string, string>)[status] ?? 'inactive';
}

function isStripeInvoiceUrl(value: string | null): value is string {
  if (!value) return false;
  try { const url = new URL(value); return url.protocol === 'https:' && url.hostname === 'invoice.stripe.com'; }
  catch { return false; }
}
