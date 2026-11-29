'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { IconArrowLeft, IconBuilding, IconCalendar, IconCreditCard, IconFileInvoice, IconLock, IconLockOpen, IconMapPin, IconUsers } from '@tabler/icons-react';
import { api, type BackofficeAssinatura, type BackofficeInvoice, type BackofficeIdentity, type EmpresaResumo, type PageResponse } from '@/lib/api';

type DetailTab = 'geral' | 'assinatura' | 'faturas';

export default function EmpresaDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [aba, setAba] = useState<DetailTab>('geral');
  const [paginaFaturas, setPaginaFaturas] = useState(0);
  const [justificativa, setJustificativa] = useState('');
  const [acaoAberta, setAcaoAberta] = useState(false);
  const [acaoAssinatura, setAcaoAssinatura] = useState<'cancelar' | 'reativar' | null>(null);
  const [justificativaAssinatura, setJustificativaAssinatura] = useState('');
  const empresa = useQuery({ queryKey: ['backoffice', 'empresas', id], queryFn: () => api<EmpresaResumo>(`/v1/backoffice/empresas/${encodeURIComponent(id)}`), enabled: Boolean(id) });
  const identidade = useQuery({ queryKey: ['backoffice', 'me'], queryFn: () => api<BackofficeIdentity>('/v1/backoffice/auth/me'), retry: false });
  const temPermissaoAssinatura = identidade.data?.permissoes.includes('assinaturas.visualizar') ?? false;
  const temPermissaoEditarAssinatura = identidade.data?.permissoes.includes('assinaturas.editar') ?? false;
  const temPermissaoEditar = identidade.data?.permissoes.includes('empresas.editar') ?? false;
  const bloqueio = useMutation({
    mutationFn: (payload: { bloquear: boolean; justificativa: string }) => api<void>(
      `/v1/backoffice/empresas/${encodeURIComponent(id)}/${payload.bloquear ? 'bloquear-acesso' : 'liberar-acesso'}`,
      { method: 'POST', body: JSON.stringify({ justificativa: payload.justificativa }) },
    ),
    onSuccess: async () => {
      setAcaoAberta(false);
      setJustificativa('');
      await queryClient.invalidateQueries({ queryKey: ['backoffice', 'empresas', id] });
      await queryClient.invalidateQueries({ queryKey: ['backoffice', 'empresas'] });
    },
  });
  const assinatura = useQuery({ queryKey: ['backoffice', 'empresa', id, 'assinatura'], queryFn: () => api<BackofficeAssinatura>(`/v1/backoffice/empresas/${encodeURIComponent(id)}/assinatura`), enabled: Boolean(id) && aba === 'assinatura' && temPermissaoAssinatura });
  const mutacaoAssinatura = useMutation({
    mutationFn: (acao: 'cancelar' | 'reativar') => api<void>(
      `/v1/backoffice/empresas/${encodeURIComponent(id)}/assinatura/${acao === 'cancelar' ? 'cancelar-periodo' : 'reativar'}`,
      { method: 'POST', body: JSON.stringify({ justificativa: justificativaAssinatura.trim() }) },
    ),
    onSuccess: async () => {
      setAcaoAssinatura(null);
      setJustificativaAssinatura('');
      await queryClient.invalidateQueries({ queryKey: ['backoffice', 'empresa', id, 'assinatura'] });
      await queryClient.invalidateQueries({ queryKey: ['backoffice', 'empresas'] });
    },
  });
  const faturas = useQuery({ queryKey: ['backoffice', 'empresa', id, 'faturas', paginaFaturas], queryFn: () => api<PageResponse<BackofficeInvoice>>(`/v1/backoffice/empresas/${encodeURIComponent(id)}/faturas?pagina=${paginaFaturas}&tamanho=10`), enabled: Boolean(id) && aba === 'faturas' && temPermissaoAssinatura });
  const data = empresa.data;

  if (empresa.isPending) return <div className="loading-table"><span className="spinner" />Carregando dados da empresa…</div>;
  if (empresa.isError) return <><div className="alert error" role="alert">{empresa.error.message}<button onClick={() => empresa.refetch()}>Tentar novamente</button></div><Link className="text-link" href="/empresas"><IconArrowLeft size={15} /> Voltar às empresas</Link></>;
  if (!data) return null;
  const empresaAtual = data;

  function enviarAcao(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    bloqueio.mutate({ bloquear: !empresaAtual.bloqueioAdministrativo, justificativa: justificativa.trim() });
  }

  function enviarAcaoAssinatura(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (acaoAssinatura) mutacaoAssinatura.mutate(acaoAssinatura);
  }

  return <>
    <div className="page-heading company-detail-heading"><div><Link className="back-link" href="/empresas"><IconArrowLeft size={15} /> Empresas</Link><span className="eyebrow">EMPRESA #{data.id}</span><h1>{data.nomeFantasia || data.razaoSocial || 'Empresa sem nome'}</h1><p>{data.razaoSocial || 'Razão social não informada'}</p></div><div className="company-detail-actions"><span className={`status-badge ${data.acessoLiberado ? 'active' : 'inactive'}`}>{data.acessoLiberado ? 'Acesso liberado' : 'Acesso bloqueado'}</span>{temPermissaoEditar && <button className={data.bloqueioAdministrativo ? 'button-secondary' : 'button-danger'} onClick={() => { setJustificativa(''); setAcaoAberta(true); bloqueio.reset(); }}>{data.bloqueioAdministrativo ? <><IconLockOpen size={15} /> Liberar acesso</> : <><IconLock size={15} /> Bloquear acesso</>}</button>}</div></div>
    {acaoAberta && <section className="panel company-action-panel" aria-labelledby="company-action-title"><form onSubmit={enviarAcao}><div><h2 id="company-action-title">{data.bloqueioAdministrativo ? 'Liberar o acesso da oficina' : 'Bloquear o acesso da oficina'}</h2><p>A ação fica registrada na auditoria administrativa e não altera o estado da assinatura.</p></div><label htmlFor="company-action-reason">Justificativa</label><textarea id="company-action-reason" required minLength={10} maxLength={1000} value={justificativa} onChange={event => setJustificativa(event.target.value)} placeholder="Descreva o motivo da alteração (mínimo de 10 caracteres)" />{bloqueio.isError && <div className="alert error" role="alert">{bloqueio.error.message}</div>}<div className="company-action-buttons"><button type="button" className="button-secondary" onClick={() => setAcaoAberta(false)} disabled={bloqueio.isPending}>Cancelar</button><button type="submit" className={data.bloqueioAdministrativo ? 'button-primary' : 'button-danger'} disabled={bloqueio.isPending || justificativa.trim().length < 10}>{bloqueio.isPending ? 'Salvando…' : data.bloqueioAdministrativo ? 'Confirmar liberação' : 'Confirmar bloqueio'}</button></div></form></section>}
    <section className="metrics-grid company-detail-metrics" aria-label="Resumo da empresa">
      <article className="metric-card"><div className="metric-top"><span>Plano atual</span><span className="metric-icon"><IconBuilding /></span></div><strong className="detail-value">{data.plano || 'Sem assinatura'}</strong><small>{statusLabel(data.statusAssinatura)}</small></article>
      <article className="metric-card"><div className="metric-top"><span>Usuários</span><span className="metric-icon"><IconUsers /></span></div><strong>{data.quantidadeUsuarios.toLocaleString('pt-BR')}</strong><small>Contas da oficina</small></article>
      <article className="metric-card"><div className="metric-top"><span>Localização</span><span className="metric-icon"><IconMapPin /></span></div><strong className="detail-value">{[data.cidade, data.estado].filter(Boolean).join(' / ') || 'Não informada'}</strong><small>Endereço principal cadastrado</small></article>
      <article className="metric-card"><div className="metric-top"><span>Cadastro</span><span className="metric-icon"><IconCalendar /></span></div><strong className="detail-value">{formatDate(data.cadastradaEm)}</strong><small>Último acesso: {formatDateTime(data.ultimoAcessoEm)}</small></article>
    </section>
    <div className="detail-tabs" role="tablist" aria-label="Detalhes da empresa">
      <button role="tab" aria-selected={aba === 'geral'} className={aba === 'geral' ? 'selected' : ''} onClick={() => setAba('geral')}><IconBuilding size={15} /> Visão geral</button>
      {temPermissaoAssinatura && <button role="tab" aria-selected={aba === 'assinatura'} className={aba === 'assinatura' ? 'selected' : ''} onClick={() => setAba('assinatura')}><IconCreditCard size={15} /> Assinatura</button>}
      {temPermissaoAssinatura && <button role="tab" aria-selected={aba === 'faturas'} className={aba === 'faturas' ? 'selected' : ''} onClick={() => { setAba('faturas'); setPaginaFaturas(0); }}><IconFileInvoice size={15} /> Faturas e pagamentos</button>}
    </div>
    {aba === 'geral' && <section className="panel company-detail-panel"><h2>Dados da empresa</h2><dl className="company-detail-grid">
      <Detail label="ID" value={String(data.id)} /><Detail label="Nome fantasia" value={data.nomeFantasia} /><Detail label="Razão social" value={data.razaoSocial} /><Detail label="CPF / CNPJ" value={data.documento} /><Detail label="E-mail" value={data.email} /><Detail label="Telefone" value={data.telefone} /><Detail label="Situação operacional" value={data.statusOperacional === 'ATIVA' ? 'Ativa' : 'Inativa'} /><Detail label="Situação comercial" value={statusLabel(data.statusAssinatura)} /><Detail label="Início da avaliação" value={formatDate(data.inicioAvaliacao)} /><Detail label="Término da avaliação" value={formatDate(data.fimAvaliacao)} /><Detail label="Próxima cobrança" value={formatDate(data.proximaCobranca)} />
    </dl></section>}
    {aba === 'assinatura' && <section className="panel company-detail-panel"><h2>Assinatura da oficina</h2>{assinatura.isError && <div className="alert error" role="alert">{assinatura.error.message}<button onClick={() => assinatura.refetch()}>Tentar novamente</button></div>}{assinatura.isPending ? <div className="loading-table"><span className="spinner" />Consultando assinatura…</div> : assinatura.data && <><dl className="company-detail-grid"><Detail label="Plano" value={assinatura.data.plano} /><Detail label="Situação comercial" value={statusLabel(assinatura.data.statusInterno)} /><Detail label="Estado no Stripe" value={assinatura.data.statusStripe} /><Detail label="Periodicidade" value={assinatura.data.periodicidade} /><Detail label="Valor mensal" value={formatMoney(assinatura.data.valorMensal, assinatura.data.moeda)} /><Detail label="Valor anual" value={assinatura.data.valorAnual === null ? null : formatMoney(assinatura.data.valorAnual, assinatura.data.moeda)} /><Detail label="Desconto" value={assinatura.data.descontoPercentual === null ? null : `${assinatura.data.descontoPercentual}%`} /><Detail label="Início" value={formatDate(assinatura.data.inicio)} /><Detail label="Fim do período" value={formatDate(assinatura.data.fim)} /><Detail label="Cancelamento agendado" value={assinatura.data.cancelamentoAgendado ? 'Sim' : 'Não'} /><Detail label="Stripe customer_id" value={assinatura.data.stripeCustomerId} /><Detail label="Stripe subscription_id" value={assinatura.data.stripeSubscriptionId} /><Detail label="Stripe product_id" value={assinatura.data.stripeProductId} /><Detail label="Stripe price_id" value={assinatura.data.stripePriceId} /><Detail label="Última invoice_id" value={assinatura.data.ultimaFaturaId} /></dl>{temPermissaoEditarAssinatura && (assinatura.data.cancelamentoAgendado ? <button className="button-secondary" onClick={() => { setJustificativaAssinatura(''); setAcaoAssinatura('reativar'); mutacaoAssinatura.reset(); }}>Reverter cancelamento</button> : assinatura.data.stripeSubscriptionId || assinatura.data.statusInterno === 'TESTE' ? <button className="button-danger" onClick={() => { setJustificativaAssinatura(''); setAcaoAssinatura('cancelar'); mutacaoAssinatura.reset(); }}>Cancelar ao fim do período</button> : <p className="muted-copy">Ações Stripe indisponíveis para esta assinatura.</p>)}{acaoAssinatura && <form className="company-action-panel" onSubmit={enviarAcaoAssinatura}><h3>{acaoAssinatura === 'cancelar' ? 'Agendar cancelamento' : 'Reverter cancelamento'}</h3><p>{acaoAssinatura === 'cancelar' ? 'A assinatura segue ativa até o fim do período já contratado.' : 'A renovação automática será restaurada no Stripe.'} A ação exige justificativa e fica registrada na auditoria.</p><label htmlFor="subscription-action-reason">Justificativa</label><textarea id="subscription-action-reason" required minLength={10} maxLength={1000} value={justificativaAssinatura} onChange={event => setJustificativaAssinatura(event.target.value)} placeholder="Descreva o motivo (mínimo de 10 caracteres)" />{mutacaoAssinatura.isError && <div className="alert error" role="alert">{mutacaoAssinatura.error.message}</div>}<div className="company-action-buttons"><button type="button" className="button-secondary" onClick={() => setAcaoAssinatura(null)} disabled={mutacaoAssinatura.isPending}>Cancelar</button><button type="submit" className={acaoAssinatura === 'cancelar' ? 'button-danger' : 'button-primary'} disabled={mutacaoAssinatura.isPending || justificativaAssinatura.trim().length < 10}>{mutacaoAssinatura.isPending ? 'Salvando…' : acaoAssinatura === 'cancelar' ? 'Confirmar agendamento' : 'Confirmar reativação'}</button></div></form>}</>}</section>}
    {aba === 'faturas' && <section className="panel company-detail-panel"><h2>Faturas e pagamentos</h2>{faturas.isError && <div className="alert error" role="alert">{faturas.error.message}<button onClick={() => faturas.refetch()}>Tentar novamente</button></div>}{faturas.isPending ? <div className="loading-table"><span className="spinner" />Carregando faturas…</div> : faturas.data?.itens.length ? <><div className="table-scroll"><table><thead><tr><th>Invoice ID</th><th>Status</th><th>Valor</th><th>Período</th><th>Pago em</th><th>Fatura</th></tr></thead><tbody>{faturas.data.itens.map(fatura => <tr key={fatura.id}><td>{fatura.invoiceId}</td><td>{fatura.status}</td><td>{formatMoney(fatura.valor, fatura.moeda)}</td><td>{formatDateTime(fatura.periodoInicio)} — {formatDateTime(fatura.periodoFim)}</td><td>{formatDateTime(fatura.pagoEm)}</td><td>{fatura.urlFatura ? <a href={fatura.urlFatura} target="_blank" rel="noreferrer">Abrir fatura</a> : '—'}</td></tr>)}</tbody></table></div><div className="table-pagination"><span>{faturas.data.totalItens.toLocaleString('pt-BR')} faturas</span><div><button aria-label="Página anterior" disabled={paginaFaturas === 0 || faturas.isFetching} onClick={() => setPaginaFaturas(value => value - 1)}>‹</button><span>Página {paginaFaturas + 1} de {Math.max(1, faturas.data.totalPaginas)}</span><button aria-label="Próxima página" disabled={paginaFaturas + 1 >= faturas.data.totalPaginas || faturas.isFetching} onClick={() => setPaginaFaturas(value => value + 1)}>›</button></div></div></> : <div className="empty-state"><span><IconFileInvoice size={21} /></span><h2>Nenhuma fatura registrada</h2><p>Os pagamentos aparecerão após a confirmação dos webhooks Stripe.</p></div>}</section>}
  </>;
}

function Detail({ label, value }: { label: string; value: string | null }) { return <div><dt>{label}</dt><dd>{value || 'Não informado'}</dd></div>; }
function formatDate(value: string | null) { return value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' }).format(new Date(`${value.slice(0, 10)}T12:00:00`)) : '—'; }
function formatDateTime(value: string | null) { return value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : 'Sem registro'; }
function formatMoney(value: number, currency: string) { const moeda = /^[A-Z]{3}$/.test(currency) ? currency : 'BRL'; return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: moeda }).format(value); }
function statusLabel(status: string | null) { return status ? ({ ATIVA: 'Ativa', EM_AVALIACAO: 'Em avaliação', INADIMPLENTE: 'Inadimplente', SUSPENSA: 'Suspensa', CANCELADA: 'Cancelada', CANCELAMENTO_AGENDADO: 'Cancelamento agendado', PAGAMENTO_PENDENTE: 'Pagamento pendente', INCOMPLETO_EXPIRADO: 'Pagamento expirado', SEM_ASSINATURA: 'Sem assinatura' } as Record<string, string>)[status] ?? status : 'Não informado'; }
