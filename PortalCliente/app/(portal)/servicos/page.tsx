'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ClipboardCheck, Wrench } from 'lucide-react';
import type { PortalDiagnostico } from '@/lib/portal-contract';
import { Card, CardContent } from '@/components/ui/card';
import { usePortalContext } from '@/components/portal-shell';

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'short' });

export default function ServicosPage() {
  const router = useRouter();
  const { oficina } = usePortalContext();
  const [diagnosticos, setDiagnosticos] = useState<PortalDiagnostico[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!oficina) return;
    const controller = new AbortController();
    async function carregar() {
      setLoading(true);
      setError('');
      try {
        const response = await fetch('/api/portal/servicos/diagnosticos', {
          cache: 'no-store', signal: controller.signal,
          headers: { 'X-Portal-Vinculo': oficina!.vinculoId },
        });
        if (response.status === 401) {
          router.replace(`/login?next=${encodeURIComponent('/servicos')}`);
          return;
        }
        const body = await response.json().catch(() => null);
        if (!response.ok || !Array.isArray(body)) {
          setError(typeof body?.message === 'string' ? body.message : 'Não foi possível carregar seus serviços.');
          return;
        }
        setDiagnosticos(body as PortalDiagnostico[]);
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === 'AbortError') return;
        setError('Falha de conexão ao consultar seus serviços. Tente novamente.');
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void carregar();
    return () => controller.abort();
  }, [oficina, router]);

  return (
    <div className="portal-page">
      <div className="portal-page-heading">
        <p className="eyebrow">{oficina?.nome}</p>
        <h1>Meus serviços</h1>
        <p className="portal-page-intro">Acompanhe diagnósticos que a oficina disponibilizou para você.</p>
      </div>
      {loading && <p className="portal-status" role="status">Carregando serviços…</p>}
      {!loading && error && <div className="portal-error" role="alert">{error}</div>}
      {!loading && !error && diagnosticos.length === 0 && (
        <Card className="portal-empty-card"><CardContent>
          <span className="portal-icon-tile"><Wrench size={20} aria-hidden="true" /></span>
          <h2>Nenhum diagnóstico disponível</h2>
          <p>Quando a oficina compartilhar um diagnóstico, ele aparecerá aqui.</p>
        </CardContent></Card>
      )}
      {!loading && !error && diagnosticos.length > 0 && (
        <section aria-label="Diagnósticos compartilhados">
          <div className="portal-vehicle-list" role="list">
            {diagnosticos.map((diagnostico) => (
              <div key={diagnostico.id} role="listitem">
                <Card className="portal-vehicle-card"><CardContent>
                  <span className="portal-icon-tile"><ClipboardCheck size={20} aria-hidden="true" /></span>
                  <div className="portal-vehicle-copy">
                    <h2>Ordem de serviço {diagnostico.ordemServico}</h2>
                    <p>{[diagnostico.veiculo, diagnostico.placa ? `Placa ${diagnostico.placa}` : null].filter(Boolean).join(' · ')}</p>
                    <p>{diagnostico.sistema}{diagnostico.componente ? ` · ${diagnostico.componente}` : ''}</p>
                    <p><strong>Diagnóstico:</strong> {diagnostico.problema}</p>
                    {diagnostico.orientacao && <p><strong>Orientação:</strong> {diagnostico.orientacao}</p>}
                    {diagnostico.urgencia && <p><strong>Urgência:</strong> {diagnostico.urgencia}</p>}
                    <p><time dateTime={diagnostico.publicadoEm}>Disponibilizado em {dateTime.format(new Date(diagnostico.publicadoEm))}</time></p>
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
