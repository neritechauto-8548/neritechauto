'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {IconArrowLeft as ArrowLeft, IconFileText as FileText} from '@tabler/icons-react';
import type { PortalOrcamentoDetalhe, PortalOrcamentoStatus } from '@/lib/portal-contract';
import { Card, CardContent } from '@/components/ui/card';
import { usePortalContext } from '@/components/portal-shell';

const statusLabel: Record<PortalOrcamentoStatus, string> = {
  AGUARDANDO: 'Aguardando resposta', APROVADO: 'Aprovado', PARCIALMENTE_APROVADO: 'Aprovado parcialmente',
  RECUSADO: 'Recusado', EXPIRADO: 'Expirado', CANCELADO: 'Cancelado', CONVERTIDO_OS: 'Convertido em ordem de serviço',
  EM_REVISAO: 'Em revisão pela oficina',
};
const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' });

export default function OrcamentoDetalhePage() {
  const params = useParams<{ id: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const router = useRouter();
  const { oficina } = usePortalContext();
  const [data, setData] = useState<PortalOrcamentoDetalhe | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [decisions, setDecisions] = useState<Record<string, 'APROVAR' | 'RECUSAR'>>({});
  const [decisionBusy, setDecisionBusy] = useState(false);
  const [decisionError, setDecisionError] = useState('');
  const [receipt, setReceipt] = useState('');
  const decisionKey = useRef<string | null>(null);

  const load = useCallback(async (signal: AbortSignal) => {
    if (!oficina || !/^[1-9]\d{0,18}$/.test(id)) return;
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/portal/orcamentos/${id}`, {
        cache: 'no-store', signal, headers: { 'X-Portal-Vinculo': oficina.vinculoId },
      });
      if (response.status === 401) {
        router.replace(`/login?next=${encodeURIComponent(`/orcamentos/${id}`)}`);
        return;
      }
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(typeof body?.message === 'string' ? body.message : 'Não foi possível carregar este orçamento.');
        return;
      }
      setData(body as PortalOrcamentoDetalhe);
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') return;
      setError('Falha de conexão ao carregar o orçamento. Tente novamente.');
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [id, oficina, router]);

  const updateDecision = (itemId: string, decision: 'APROVAR' | 'RECUSAR') => {
    decisionKey.current = null;
    setDecisions((current) => ({ ...current, [itemId]: decision }));
    setDecisionError('');
    setReceipt('');
  };

  const submitDecision = async () => {
    if (!quote || !oficina || !data || data.itens.length !== Object.keys(decisions).length) return;
    const itemDecisions = data.itens.map((item) => ({ itemId: item.id, decisao: decisions[item.id] }));
    const approvedCount = itemDecisions.filter((item) => item.decisao === 'APROVAR').length;
    const confirmation = approvedCount === itemDecisions.length
      ? 'Confirmar a aprovação de todos os itens deste orçamento?'
      : approvedCount === 0
        ? 'Confirmar a recusa de todos os itens deste orçamento?'
        : 'Confirmar a decisão parcial dos itens deste orçamento?';
    if (!window.confirm(confirmation)) return;
    const key = decisionKey.current ?? `quote-${quote.id}-${quote.numeroRevisao}-${crypto.randomUUID()}`;
    decisionKey.current = key;
    setDecisionBusy(true);
    setDecisionError('');
    try {
      const response = await fetch(`/api/portal/orcamentos/${quote.id}/decisao`, {
        method: 'POST', cache: 'no-store',
        headers: { 'Content-Type': 'application/json', 'X-Portal-Vinculo': oficina.vinculoId,
          'Idempotency-Key': key },
        body: JSON.stringify({ numeroRevisao: quote.numeroRevisao, itens: itemDecisions }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setDecisionError(typeof body?.message === 'string' ? body.message : 'Não foi possível registrar a decisão.');
        return;
      }
      setReceipt(typeof body?.recibo === 'string' ? body.recibo : '');
      const controller = new AbortController();
      await load(controller.signal);
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') return;
      setDecisionError('Falha de conexão. Tente novamente; a chave da solicitação será reutilizada.');
    } finally {
      setDecisionBusy(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const quote = data?.orcamento;
  return (
    <div className="portal-page">
      <Link className="portal-back-link" href="/orcamentos"><ArrowLeft size={16} aria-hidden="true" /> Voltar aos orçamentos</Link>
      {loading && <p className="portal-status" role="status">Carregando orçamento…</p>}
      {!loading && error && <div className="portal-error" role="alert">{error}</div>}
      {!loading && !error && quote && (
        <>
          <div className="portal-page-heading">
            <p className="eyebrow">{quote.oficina}</p>
            <h1>Orçamento {quote.numero}</h1>
            <p className="portal-page-intro">Revisão {quote.numeroRevisao}</p>
            <p className="portal-page-intro">{[quote.veiculo, quote.placa].filter(Boolean).join(' · ')}</p>
          </div>
          <Card className="portal-quote-detail-card"><CardContent>
            <div className="portal-quote-detail-heading">
              <span className="portal-icon-tile"><FileText size={20} /></span>
              <div><span className={`portal-quote-status portal-quote-status-${quote.status.toLowerCase()}`}>{statusLabel[quote.status]}</span>
                <p>{quote.emitidoEm ? `Enviado em ${date.format(new Date(quote.emitidoEm))}` : 'Data de envio indisponível'}
                  {quote.validoAte ? ` · válido até ${date.format(new Date(quote.validoAte))}` : ''}</p></div>
            </div>
            {quote.problemaRelatado && <p className="portal-quote-problem">{quote.problemaRelatado}</p>}
            {data.itens.length === 0 ? <p>Nenhum item foi informado neste orçamento.</p> : (
              <div className="portal-quote-items" aria-label="Itens do orçamento">
                {data.itens.map((item) => (
                  <article className="portal-quote-item" key={item.id}>
                    <div><span className="portal-quote-item-kind">{item.tipo === 'SERVICO' ? 'Serviço' : 'Peça'}</span>
                      <h2>{item.descricao}</h2>
                      <p>{item.quantidade.toLocaleString('pt-BR')} × {money.format(item.valorUnitario)}
                        {item.descontoValor > 0 ? ` · desconto ${money.format(item.descontoValor)}` : ''}</p>
                      {item.motivoRecusa && <small>Motivo informado: {item.motivoRecusa}</small>}
                      {quote.status === 'AGUARDANDO' && (
                        <fieldset className="portal-quote-decision-options">
                          <legend>Sua resposta para este {item.tipo === 'SERVICO' ? 'serviço' : 'peça'}</legend>
                          <label><input type="radio" name={`decision-${item.id}`} value="APROVAR"
                            checked={decisions[item.id] === 'APROVAR'} onChange={() => updateDecision(item.id, 'APROVAR')} /> Aprovar</label>
                          <label><input type="radio" name={`decision-${item.id}`} value="RECUSAR"
                            checked={decisions[item.id] === 'RECUSAR'} onChange={() => updateDecision(item.id, 'RECUSAR')} /> Recusar</label>
                        </fieldset>
                      )}
                    </div>
                    <strong>{money.format(item.valorTotal)}</strong>
                  </article>
                ))}
              </div>
            )}
            <dl className="portal-quote-totals">
              <div><dt>Serviços</dt><dd>{money.format(quote.totalServicos)}</dd></div>
              <div><dt>Peças</dt><dd>{money.format(quote.totalPecas)}</dd></div>
              <div><dt>Descontos</dt><dd>− {money.format(quote.totalDesconto)}</dd></div>
              <div className="portal-quote-grand-total"><dt>Total</dt><dd>{money.format(quote.valorTotal)}</dd></div>
            </dl>
            <p className="portal-quote-payment-terms"><strong>Condições de pagamento:</strong> {quote.condicoesPagamento ?? 'Não informadas pela oficina.'}</p>
            {quote.status === 'AGUARDANDO' && (
              <div className="portal-quote-decision-submit">
                <p>Escolha uma resposta para cada item. A decisão ficará registrada com a sua conta e a revisão {quote.numeroRevisao}.</p>
                {decisionError && <div className="portal-error" role="alert">{decisionError}</div>}
                <button type="button" className="portal-primary-button" disabled={decisionBusy || data.itens.length === 0 ||
                  Object.keys(decisions).length !== data.itens.length} onClick={() => void submitDecision()}>
                  {decisionBusy ? 'Registrando…' : 'Registrar decisão'}
                </button>
              </div>
            )}
            {receipt && <div role="status" className="portal-quote-problem">
              <p>Decisão registrada. Identificador do recibo: <code>{receipt}</code></p>
              <Link className="portal-back-link" href={`/orcamentos/recibos/${encodeURIComponent(receipt)}`}>Consultar comprovante</Link>
            </div>}
            <p className="portal-quote-contact">Para esclarecer itens ou valores, entre em contato com {quote.oficina}.</p>
          </CardContent></Card>
        </>
      )}
    </div>
  );
}
