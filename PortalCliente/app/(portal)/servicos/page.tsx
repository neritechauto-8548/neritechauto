'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {IconClipboardCheck as ClipboardCheck, IconTool as Wrench} from '@tabler/icons-react';
import type { PortalDiagnostico, PortalServicoAndamento } from '@/lib/portal-contract';
import { Card, CardContent } from '@/components/ui/card';
import { usePortalContext } from '@/components/portal-shell';

const dateTime = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeStyle: 'short' });

export default function ServicosPage() {
  const router = useRouter();
  const { oficina } = usePortalContext();
  const [diagnosticos, setDiagnosticos] = useState<PortalDiagnostico[]>([]);
  const [andamentos, setAndamentos] = useState<PortalServicoAndamento[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const formatarDataHora = (valor: string) => {
    const [data, hora] = valor.split('T');
    const [ano, mes, dia] = data.split('-');
    return `${dia}/${mes}/${ano} às ${hora.slice(0, 5)}`;
  };

  useEffect(() => {
    if (!oficina) return;
    const controller = new AbortController();
    async function carregar() {
      setLoading(true);
      setError('');
      try {
        const headers = { 'X-Portal-Vinculo': oficina!.vinculoId };
        const [diagnosticosResponse, andamentosResponse] = await Promise.all([
          fetch('/api/portal/servicos/diagnosticos', { cache: 'no-store', signal: controller.signal, headers }),
          fetch('/api/portal/servicos/andamentos', { cache: 'no-store', signal: controller.signal, headers }),
        ]);
        if (diagnosticosResponse.status === 401 || andamentosResponse.status === 401) {
          router.replace(`/login?next=${encodeURIComponent('/servicos')}`);
          return;
        }
        const [diagnosticosBody, andamentosBody] = await Promise.all([
          diagnosticosResponse.json().catch(() => null), andamentosResponse.json().catch(() => null),
        ]);
        if (!diagnosticosResponse.ok || !Array.isArray(diagnosticosBody)) {
          setError(typeof diagnosticosBody?.message === 'string' ? diagnosticosBody.message : 'Não foi possível carregar seus diagnósticos.');
          return;
        }
        if (!andamentosResponse.ok || !Array.isArray(andamentosBody)) {
          setError(typeof andamentosBody?.message === 'string' ? andamentosBody.message : 'Não foi possível carregar as etapas do serviço.');
          return;
        }
        setDiagnosticos(diagnosticosBody as PortalDiagnostico[]);
        setAndamentos(andamentosBody as PortalServicoAndamento[]);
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
        <p className="portal-page-intro">Acompanhe as etapas dos serviços e os diagnósticos que a oficina compartilhou com você.</p>
      </div>
      {loading && <p className="portal-status" role="status">Carregando serviços…</p>}
      {!loading && error && <div className="portal-error" role="alert">{error}</div>}
      {!loading && !error && diagnosticos.length === 0 && andamentos.length === 0 && (
        <Card className="portal-empty-card"><CardContent>
          <span className="portal-icon-tile"><Wrench size={20} aria-hidden="true" /></span>
          <h2>Nenhuma atualização disponível</h2>
          <p>Quando a oficina compartilhar um diagnóstico ou registrar uma etapa, ela aparecerá aqui.</p>
        </CardContent></Card>
      )}
      {!loading && !error && andamentos.length > 0 && (
        <section aria-labelledby="service-status-heading" className="mb-6">
          <h2 id="service-status-heading" className="mb-3 text-lg font-semibold text-[var(--ds-text-primary)]">Etapas registradas pela oficina</h2>
          <div className="portal-vehicle-list" role="list">
            {andamentos.map((andamento) => (
              <div key={`${andamento.ordemServico}-${andamento.etapa}`} role="listitem">
                <Card className="portal-vehicle-card"><CardContent>
                  <span className="portal-icon-tile"><Wrench size={20} aria-hidden="true" /></span>
                  <div className="portal-vehicle-copy">
                    <h3 className="font-semibold text-[var(--ds-text-primary)]">
                      {andamento.etapa === 'AGUARDANDO_APROVACAO' ? 'Aguardando aprovação'
                        : andamento.etapa === 'AGUARDANDO_PECAS' ? 'Aguardando peças'
                          : andamento.etapa === 'EM_EXECUCAO' ? 'Em execução' : 'Pronto para retirada'}
                    </h3>
                    <p>Ordem de serviço {andamento.ordemServico}</p>
                    <p>{[andamento.veiculo, andamento.placa ? `Placa ${andamento.placa}` : null].filter(Boolean).join(' · ')}</p>
                    {andamento.execucaoIniciadaEm && (
                      <p><time dateTime={andamento.execucaoIniciadaEm}>
                        Execução iniciada em {formatarDataHora(andamento.execucaoIniciadaEm)}
                      </time></p>
                    )}
                    {andamento.prontoRetiradaEm && (
                      <p><time dateTime={andamento.prontoRetiradaEm}>
                        Liberado para retirada em {formatarDataHora(andamento.prontoRetiradaEm)}
                      </time></p>
                    )}
                    {andamento.previsaoEntrega ? (
                      <p><time dateTime={andamento.previsaoEntrega}>
                        Previsão informada pela oficina: {formatarDataHora(andamento.previsaoEntrega)}
                      </time></p>
                    ) : (
                      <p>A oficina ainda não informou uma previsão de entrega.</p>
                    )}
                  </div>
                </CardContent></Card>
              </div>
            ))}
          </div>
        </section>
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
