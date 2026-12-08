'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {IconArrowLeft as ArrowLeft, IconCar as CarFront} from '@tabler/icons-react';
import type { PortalHistoricoEntregas, PortalHistoricoRecepcoes, PortalVeiculoMidia } from '@/lib/portal-contract';
import { Card, CardContent } from '@/components/ui/card';
import { usePortalContext } from '@/components/portal-shell';

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'short' });

export default function HistoricoRecepcoesPage() {
  const params = useParams<{ id: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const router = useRouter();
  const { oficina } = usePortalContext();
  const [historico, setHistorico] = useState<PortalHistoricoRecepcoes | null>(null);
  const [entregas, setEntregas] = useState<PortalHistoricoEntregas | null>(null);
  const [midias, setMidias] = useState<PortalVeiculoMidia[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (signal: AbortSignal) => {
    if (!oficina || !/^[1-9]\d{0,18}$/.test(id)) return;
    setLoading(true);
    setError('');
    try {
      const headers = { 'X-Portal-Vinculo': oficina.vinculoId };
      const [response, responseEntregas, responseMidias] = await Promise.all([
        fetch(`/api/portal/veiculos/${id}/recepcoes`, { cache: 'no-store', signal, headers }),
        fetch(`/api/portal/veiculos/${id}/entregas`, { cache: 'no-store', signal, headers }),
        fetch(`/api/portal/veiculos/${id}/midias`, { cache: 'no-store', signal, headers }),
      ]);
      if (response.status === 401 || responseEntregas.status === 401 || responseMidias.status === 401) {
        router.replace(`/login?next=${encodeURIComponent(`/veiculos/${id}`)}`);
        return;
      }
      const [body, bodyEntregas, bodyMidias] = await Promise.all([
        response.json().catch(() => null), responseEntregas.json().catch(() => null), responseMidias.json().catch(() => null),
      ]);
      if (!response.ok || !responseEntregas.ok || !responseMidias.ok) {
        const erroApi = !response.ok ? body : !responseEntregas.ok ? bodyEntregas : bodyMidias;
        setError(typeof erroApi?.message === 'string' ? erroApi.message : 'Não foi possível carregar o histórico do veículo.');
        return;
      }
      if (!Array.isArray(bodyEntregas?.entregas)) {
        setError('Não foi possível validar as entregas físicas deste veículo.');
        return;
      }
      if (!Array.isArray(bodyMidias)) {
        setError('Não foi possível validar as mídias compartilhadas deste veículo.');
        return;
      }
      setHistorico(body as PortalHistoricoRecepcoes);
      setEntregas(bodyEntregas as PortalHistoricoEntregas);
      setMidias(bodyMidias as PortalVeiculoMidia[]);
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
      <p className="portal-page-intro">Consulte as chegadas e entregas físicas do veículo que a oficina registrou. Datas previstas não confirmam movimentação real.</p>
      </div>
      <p><Link className="portal-card-link" href="/veiculos"><ArrowLeft size={16} aria-hidden="true" /> Voltar aos veículos</Link></p>
      {loading && <p className="portal-status" role="status">Carregando histórico…</p>}
      {!loading && error && <div className="portal-error" role="alert">{error}</div>}
      {!loading && !error && historico && (
        <Card className="portal-empty-card"><CardContent>
          <span className="portal-icon-tile"><CarFront size={20} aria-hidden="true" /></span>
          <h2>{[historico.marca, historico.modelo].filter(Boolean).join(' ') || 'Veículo'}</h2>
          <p>{historico.placa ? `Placa ${historico.placa}` : 'Placa indisponível'}</p>
        </CardContent></Card>
      )}
      {!loading && !error && historico?.recepcoes.length === 0 && entregas?.entregas.length === 0 && (
        <Card className="portal-empty-card"><CardContent>
          <span className="portal-icon-tile"><CarFront size={20} aria-hidden="true" /></span>
          <h2>Nenhuma recepção registrada</h2>
          <p>A oficina ainda não confirmou a chegada física deste veículo.</p>
        </CardContent></Card>
      )}
      {!loading && !error && historico && oficina && historico.recepcoes.length > 0 && (
        <section aria-label="Chegadas físicas registradas">
          <h2>Chegadas confirmadas</h2>
          <div className="portal-vehicle-list" role="list">
            {historico.recepcoes.map((recepcao, index) => (
              <div key={recepcao.id} role="listitem">
                <Card className="portal-vehicle-card"><CardContent>
                  <span className="portal-icon-tile"><CarFront size={20} aria-hidden="true" /></span>
                  <div className="portal-vehicle-copy">
                    <h3>Veículo recebido pela oficina</h3>
                    <p><time dateTime={recepcao.recebidaEm}>{dateTime.format(new Date(recepcao.recebidaEm))}</time></p>
                    <p>
                      <a className="portal-card-link"
                        href={`/api/portal/veiculos/${id}/recepcoes/${recepcao.id}/comprovante?vinculo=${encodeURIComponent(oficina.vinculoId)}`}
                        download>
                        Baixar comprovante de entrada (PDF)
                      </a>
                    </p>
                  </div>
                </CardContent></Card>
              </div>
            ))}
          </div>
        </section>
      )}
      {!loading && !error && entregas && oficina && entregas.entregas.length > 0 && (
        <section aria-label="Entregas físicas registradas">
          <h2>Entregas confirmadas</h2>
          <div className="portal-vehicle-list" role="list">
            {entregas.entregas.map((entrega) => (
              <div key={entrega.id} role="listitem">
                <Card className="portal-vehicle-card"><CardContent>
                  <span className="portal-icon-tile"><CarFront size={20} aria-hidden="true" /></span>
                  <div className="portal-vehicle-copy">
                    <h3>Veículo entregue pela oficina</h3>
                    <p><time dateTime={entrega.entregueEm}>{dateTime.format(new Date(entrega.entregueEm))}</time></p>
                    <p>
                      <a className="portal-card-link"
                        href={`/api/portal/veiculos/${id}/entregas/${entrega.id}/comprovante?vinculo=${encodeURIComponent(oficina.vinculoId)}`}
                        download>
                        Baixar comprovante de entrega (PDF)
                      </a>
                    </p>
                  </div>
                </CardContent></Card>
              </div>
            ))}
          </div>
        </section>
      )}
      {!loading && !error && midias.length > 0 && oficina && (
        <section className="portal-shared-media" aria-label="Fotos e vídeos compartilhados pela oficina">
          <h2>Mídias compartilhadas</h2>
          <div className="portal-media-grid" role="list">
            {midias.map((midia) => {
              const src = `/api/portal/veiculos/${id}/midias/${midia.id}/arquivo?vinculo=${encodeURIComponent(oficina.vinculoId)}`;
              return (
                <article className="portal-media-card" key={midia.id} role="listitem">
                  {midia.tipoMime === 'video/mp4' ? (
                    <video controls preload="metadata" aria-label={midia.nomeArquivo}>
                      <source src={src} type={midia.tipoMime} />
                      Seu navegador não reproduz este vídeo.
                    </video>
                  ) : (
                    <img src={src} alt={midia.nomeArquivo} loading="lazy" />
                  )}
                  <div>
                    <p>{midia.nomeArquivo}</p>
                    <time dateTime={midia.compartilhadaEm}>{dateTime.format(new Date(midia.compartilhadaEm))}</time>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
