'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { IconAlertTriangle, IconRefresh, IconShieldLock } from '@tabler/icons-react';
import { ApiError, api, type BackofficeIdentity, type BackofficeStripeFailedEvent } from '@/lib/api';

export default function EventosStripePage() {
  const client = useQueryClient();
  const [evento, setEvento] = useState<BackofficeStripeFailedEvent | null>(null);
  const [senhaAtual, setSenhaAtual] = useState('');
  const [codigoMfa, setCodigoMfa] = useState('');
  const [justificativa, setJustificativa] = useState('');
  const identidade = useQuery({ queryKey: ['backoffice', 'me'], queryFn: () => api<BackofficeIdentity>('/v1/backoffice/auth/me'), retry: false });
  const eventos = useQuery({ queryKey: ['backoffice', 'assinaturas', 'eventos-falhos'], queryFn: () => api<BackofficeStripeFailedEvent[]>('/v1/backoffice/assinaturas/eventos-falhos?limite=100') });
  const reprocessar = useMutation({
    mutationFn: (item: BackofficeStripeFailedEvent) => api<void>(`/v1/backoffice/assinaturas/eventos-falhos/${encodeURIComponent(item.eventId)}/reprocessamento`, { method: 'POST', body: JSON.stringify({ justificativa: justificativa.trim(), senhaAtual, codigoMfa }) }),
    onSuccess: async () => { fechar(); await client.invalidateQueries({ queryKey: ['backoffice', 'assinaturas', 'eventos-falhos'] }); },
  });
  const podeEditar = identidade.data?.permissoes.includes('assinaturas.editar') ?? false;

  function fechar() { setEvento(null); setSenhaAtual(''); setCodigoMfa(''); setJustificativa(''); reprocessar.reset(); }
  function confirmar(event: FormEvent<HTMLFormElement>) { event.preventDefault(); if (evento) reprocessar.mutate(evento); }

  return <>
    <div className="page-heading"><div><span className="eyebrow">PLATAFORMA · COBRANÇA</span><h1>Eventos Stripe</h1><p>Eventos de webhook que falharam no processamento e podem exigir nova tentativa.</p></div><button className="button-secondary" onClick={() => eventos.refetch()} disabled={eventos.isFetching}><IconRefresh size={15} /> Atualizar</button></div>
    <nav className="report-tabs admin-user-tabs" aria-label="Gestão de assinaturas"><Link href="/assinaturas">Assinaturas</Link><Link href="/assinaturas/planos">Planos e preços</Link><Link className="selected" href="/assinaturas/eventos" aria-current="page">Eventos Stripe</Link></nav>
    <div className="alert info" role="note">A tela exibe somente metadados e código de falha; payloads assinados não são armazenados nem apresentados. Reprocessar consulta o estado atual no Stripe e exige senha, novo MFA e justificativa.</div>
    {eventos.isError && <div className="alert error" role="alert">{mensagem(eventos.error)}<button onClick={() => eventos.refetch()}>Tentar novamente</button></div>}
    <section className="panel company-panel">
      <div className="table-toolbar"><span>Fila de eventos com falha</span><span>{eventos.data?.length ?? 0} eventos · máximo 100</span></div>
      {eventos.isPending ? <div className="loading-table"><span className="spinner" />Carregando eventos…</div> : eventos.data?.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Evento</th><th>Tipo</th><th>Objeto Stripe</th><th>Tentativas</th><th>Falha</th><th>Recebido</th><th /></tr></thead><tbody>{eventos.data.map(item => <tr key={item.eventId}><td><code className="stripe-event-code">{item.eventId}</code></td><td>{item.tipoEvento}</td><td><code className="stripe-event-code">{item.objetoId || '—'}</code></td><td>{item.tentativas}</td><td><span className="status-badge warning"><i />{item.codigoErro || 'Falha não classificada'}</span></td><td>{formatDate(item.recebidoEm)}</td><td>{podeEditar && <button className="button-secondary" onClick={() => { setEvento(item); reprocessar.reset(); }}>Reprocessar</button>}</td></tr>)}</tbody></table></div> : <div className="empty-state"><span><IconShieldLock size={22} /></span><h2>Nenhum evento com falha</h2><p>Os eventos recebidos aparecerão aqui somente quando o processamento exigir atenção.</p></div>}
    </section>
    {evento && <div className="admin-access-backdrop"><section className="panel admin-access-dialog stripe-reprocess-dialog" role="dialog" aria-modal="true" aria-labelledby="stripe-reprocess-title"><form onSubmit={confirmar}><span className="stripe-reprocess-icon"><IconAlertTriangle size={19} /></span><h2 id="stripe-reprocess-title">Reprocessar evento Stripe</h2><p><code>{evento.eventId}</code> · {evento.tipoEvento}. A operação buscará o objeto atual no Stripe e poderá atualizar assinatura ou fatura.</p><label htmlFor="stripe-reprocess-password">Sua senha atual</label><input id="stripe-reprocess-password" type="password" autoComplete="current-password" required maxLength={128} value={senhaAtual} onChange={event => setSenhaAtual(event.target.value)} /><label htmlFor="stripe-reprocess-mfa">Novo código MFA</label><input id="stripe-reprocess-mfa" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required maxLength={6} value={codigoMfa} onChange={event => setCodigoMfa(event.target.value.replace(/\D/g, '').slice(0, 6))} /><label htmlFor="stripe-reprocess-reason">Justificativa</label><textarea id="stripe-reprocess-reason" required minLength={10} maxLength={1000} value={justificativa} onChange={event => setJustificativa(event.target.value)} placeholder="Descreva por que o evento deve ser reprocessado." />{reprocessar.isError && <div className="alert error" role="alert">{mensagem(reprocessar.error)}</div>}<div className="company-action-buttons"><button type="button" className="button-secondary" onClick={fechar} disabled={reprocessar.isPending}>Cancelar</button><button type="submit" className="button-primary" disabled={reprocessar.isPending || codigoMfa.length !== 6 || justificativa.trim().length < 10}>{reprocessar.isPending ? 'Reprocessando…' : 'Confirmar reprocessamento'}</button></div></form></section></div>}
  </>;
}

function formatDate(value: string | null) { return value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)) : '—'; }
function mensagem(error: unknown) { return error instanceof ApiError ? error.message : 'Não foi possível consultar ou reprocessar eventos Stripe.'; }
