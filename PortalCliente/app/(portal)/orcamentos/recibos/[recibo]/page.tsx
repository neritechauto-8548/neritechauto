'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {IconArrowLeft as ArrowLeft, IconDownload as Download, IconFileCheck as FileCheck2} from '@tabler/icons-react';
import { Card, CardContent } from '@/components/ui/card';
import { usePortalContext } from '@/components/portal-shell';
import type { PortalComprovanteOrcamento } from '@/lib/portal-contract';

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'short' });

const resultLabel = {
  APROVADO: 'Aprovado integralmente',
  PARCIALMENTE_APROVADO: 'Aprovado parcialmente',
  RECUSADO: 'Recusado integralmente',
} as const;

export default function OrcamentoReceiptPage() {
  const params = useParams<{ recibo: string }>();
  const recibo = typeof params.recibo === 'string' ? params.recibo : '';
  const router = useRouter();
  const { oficina } = usePortalContext();
  const [data, setData] = useState<PortalComprovanteOrcamento | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (signal: AbortSignal) => {
    if (!oficina || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(recibo)) {
      setError('Comprovante inválido ou oficina não selecionada.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/portal/orcamentos/recibos/${encodeURIComponent(recibo)}`, {
        cache: 'no-store', signal, headers: { 'X-Portal-Vinculo': oficina.vinculoId },
      });
      if (response.status === 401) {
        router.replace(`/login?next=${encodeURIComponent(`/orcamentos/recibos/${recibo}`)}`);
        return;
      }
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(typeof body?.message === 'string' ? body.message : 'Não foi possível carregar o comprovante.');
        return;
      }
      setData(body as PortalComprovanteOrcamento);
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') return;
      setError('Falha de conexão ao carregar o comprovante. Tente novamente.');
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [oficina, recibo, router]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const baixarPdf = async () => {
    if (!oficina || !data || downloading) return;
    setDownloading(true);
    setError('');
    try {
      const response = await fetch(`/api/portal/orcamentos/recibos/${encodeURIComponent(recibo)}/pdf`, {
        cache: 'no-store', headers: { 'X-Portal-Vinculo': oficina.vinculoId },
      });
      if (response.status === 401) {
        router.replace(`/login?next=${encodeURIComponent(`/orcamentos/recibos/${recibo}`)}`);
        return;
      }
      if (!response.ok || response.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/pdf') {
        const body = await response.json().catch(() => null);
        setError(typeof body?.message === 'string' ? body.message : 'Não foi possível gerar o PDF do comprovante.');
        return;
      }
      const file = await response.blob();
      const url = URL.createObjectURL(file);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `comprovante-${data.numero}-revisao-${data.numeroRevisao}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError('Falha de conexão ao gerar o PDF do comprovante. Tente novamente.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="portal-page">
      <Link className="portal-back-link" href="/orcamentos">
        <ArrowLeft size={16} aria-hidden="true" /> Voltar aos orçamentos
      </Link>
      {loading && <p className="portal-status" role="status">Carregando comprovante…</p>}
      {!loading && error && <div className="portal-error" role="alert">{error}</div>}
      {!loading && !error && data && (
        <>
          <div className="portal-page-heading">
            <p className="eyebrow">{data.oficina}</p>
            <h1>Comprovante da decisão</h1>
            <p className="portal-page-intro">Orçamento {data.numero} · Revisão {data.numeroRevisao}</p>
            <p className="portal-page-intro">{[data.veiculo, data.placa].filter(Boolean).join(' · ')}</p>
          </div>
          <Card className="portal-quote-detail-card"><CardContent>
            <div className="portal-quote-detail-heading">
              <span className="portal-icon-tile"><FileCheck2 size={20} aria-hidden="true" /></span>
              <div><span className={`portal-quote-status portal-quote-status-${data.resultado.toLowerCase()}`}>{resultLabel[data.resultado]}</span>
                <p>Registrado em {dateTime.format(new Date(data.decididoEm))}</p></div>
            </div>
            <div className="portal-quote-problem">
              <strong>Decisão registrada por {data.autorNome}</strong>
              <p>{data.autorEmail}</p>
              <p>Recibo: <code>{data.recibo}</code></p>
            </div>
            {data.problemaRelatado && <p className="portal-quote-problem">Relato: {data.problemaRelatado}</p>}
            <div className="portal-quote-items" aria-label="Itens e decisões preservados">
              {data.itens.map((item) => (
                <article className="portal-quote-item" key={item.id}>
                  <div><span className="portal-quote-item-kind">{item.tipo === 'SERVICO' ? 'Serviço' : 'Peça'}</span>
                    <h2>{item.descricao}</h2>
                    <p>{item.quantidade.toLocaleString('pt-BR')} × {money.format(item.valorUnitario)}</p>
                    {item.motivoRecusa && <small>Motivo da recusa: {item.motivoRecusa}</small>}
                  </div>
                  <div className="text-right"><strong>{money.format(item.valorTotal)}</strong>
                    <p>{item.decisao === 'APROVADO' ? 'Aprovado' : 'Recusado'}</p></div>
                </article>
              ))}
            </div>
            <dl className="portal-quote-totals">
              <div><dt>Serviços</dt><dd>{money.format(data.totalServicos)}</dd></div>
              <div><dt>Peças</dt><dd>{money.format(data.totalPecas)}</dd></div>
              <div><dt>Descontos</dt><dd>− {money.format(data.totalDesconto)}</dd></div>
              <div className="portal-quote-grand-total"><dt>Total da revisão</dt><dd>{money.format(data.valorTotal)}</dd></div>
            </dl>
            <details className="portal-quote-problem">
              <summary>Integridade do registro</summary>
              <p>SHA-256 do snapshot: <code>{data.snapshotSha256}</code></p>
              <p>SHA-256 da decisão: <code>{data.payloadSha256}</code></p>
            </details>
            {error && <div className="portal-error" role="alert">{error}</div>}
            <button type="button" className="portal-primary-button" disabled={downloading} onClick={() => void baixarPdf()}>
              <Download size={16} aria-hidden="true" /> {downloading ? 'Gerando PDF…' : 'Baixar comprovante PDF'}
            </button>
          </CardContent></Card>
        </>
      )}
    </div>
  );
}
