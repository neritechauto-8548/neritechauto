'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, CarFront } from 'lucide-react';
import type { PortalHistoricoRecepcoes } from '@/lib/portal-contract';
import { Card, CardContent } from '@/components/ui/card';
import { usePortalContext } from '@/components/portal-shell';

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'short' });

export default function HistoricoRecepcoesPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const router = useRouter();
  const { oficina } = usePortalContext();
  const [historico, setHistorico] = useState<PortalHistoricoRecepcoes | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (signal: AbortSignal) => {
    if (!oficina || !/^[1-9]\d{0,18}$/.test(id)) return;
    setLoading(true);
    setError('');
    try {
      const response = await fetch(`/api/portal/veiculos/${id}/recepcoes`, {
        cache: 'no-store', signal, headers: { 'X-Portal-Vinculo': oficina.vinculoId },
      });
      if (response.status === 401) {
        router.replace(`/login?next=${encodeURIComponent(`/veiculos/${id}`)}`);
        return;
      }
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setError(typeof body?.message === 'string' ? body.message : 'Não foi possível carregar as recepções.');
        return;
      }
      setHistorico(body as PortalHistoricoRecepcoes);
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') return;
      setError('Falha de conexão ao consultar as recepções. Tente novamente.');
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [id, oficina, router]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  return (
    <div className="portal-page">
      <div className="portal-page-heading">
        <p className="eyebrow">{oficina?.nome}</p>
        <h1>Histórico de recepção</h1>
        <p className="portal-page-intro">Consulte as chegadas físicas do veículo que a oficina registrou. Datas previstas aparecem separadamente no atendimento e não confirmam a recepção.</p>
      </div>
      <p><Link className="portal-card-link" href="/veiculos"><ArrowLeft size={16} aria-hidden="true" /> Voltar aos veículos</Link></p>
      {loading && <p className="portal-status" role="status">Carregando recepções…</p>}
      {!loading && error && <div className="portal-error" role="alert">{error}</div>}
      {!loading && !error && historico && (
        <Card className="portal-empty-card"><CardContent>
          <span className="portal-icon-tile"><CarFront size={20} aria-hidden="true" /></span>
          <h2>{[historico.marca, historico.modelo].filter(Boolean).join(' ') || 'Veículo'}</h2>
          <p>{historico.placa ? `Placa ${historico.placa}` : 'Placa indisponível'}</p>
        </CardContent></Card>
      )}
      {!loading && !error && historico?.recepcoes.length === 0 && (
        <Card className="portal-empty-card"><CardContent>
          <span className="portal-icon-tile"><CarFront size={20} aria-hidden="true" /></span>
          <h2>Nenhuma recepção registrada</h2>
          <p>A oficina ainda não confirmou a chegada física deste veículo.</p>
        </CardContent></Card>
      )}
      {!loading && !error && historico && historico.recepcoes.length > 0 && (
        <section aria-label="Chegadas físicas registradas">
          <h2>Chegadas confirmadas</h2>
          <div className="portal-vehicle-list" role="list">
            {historico.recepcoes.map((recepcao, index) => (
              <div key={`${recepcao.recebidaEm}-${index}`} role="listitem">
                <Card className="portal-vehicle-card"><CardContent>
                  <span className="portal-icon-tile"><CarFront size={20} aria-hidden="true" /></span>
                  <div className="portal-vehicle-copy">
                    <h3>Veículo recebido pela oficina</h3>
                    <p><time dateTime={recepcao.recebidaEm}>{dateTime.format(new Date(recepcao.recebidaEm))}</time></p>
                  </div>
                </CardContent></Card>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
