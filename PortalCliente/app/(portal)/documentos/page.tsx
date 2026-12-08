'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import {IconDownload as Download, IconEye as Eye, IconFileText as FileText, IconSearch as Search} from '@tabler/icons-react';
import type { PortalDocumento, PortalDocumentoTipo, PortalDocumentosPagina, PortalVeiculo, PortalVeiculosPagina } from '@/lib/portal-contract';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { usePortalContext } from '@/components/portal-shell';

const tipos: Record<PortalDocumentoTipo, string> = {
  ORCAMENTO_PUBLICADO: 'Orçamento publicado',
  COMPROVANTE_APROVACAO: 'Comprovante de aprovação',
  COMPROVANTE_ENTRADA: 'Comprovante de entrada',
  COMPROVANTE_ENTREGA: 'Comprovante de entrega',
  COMPROVANTE_PAGAMENTO: 'Comprovante de pagamento',
};
const dataHora = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Sao_Paulo',
});
const tamanhoPagina = 20;

type Filtros = { veiculoId: string; tipo: string; dataDe: string; dataAte: string; q: string };
const filtrosVazios: Filtros = { veiculoId: '', tipo: '', dataDe: '', dataAte: '', q: '' };

function vehicleLabel(vehicle: PortalVeiculo) {
  const name = [vehicle.marca, vehicle.modelo, vehicle.versao].filter(Boolean).join(' ');
  return [name || 'Veículo', vehicle.placa].filter(Boolean).join(' · ');
}

function documentUrl(item: PortalDocumento, vinculoId: string, download = false) {
  const params = new URLSearchParams({ vinculo: vinculoId });
  if (download) params.set('download', '1');
  return `/api/portal/documentos/${encodeURIComponent(item.id)}/pdf?${params.toString()}`;
}

export default function DocumentosPage() {
  const router = useRouter();
  const { oficina } = usePortalContext();
  const [draft, setDraft] = useState<Filtros>(filtrosVazios);
  const [filters, setFilters] = useState<Filtros>(filtrosVazios);
  const [page, setPage] = useState(0);
  const [documents, setDocuments] = useState<PortalDocumentosPagina | null>(null);
  const [vehicles, setVehicles] = useState<PortalVeiculo[]>([]);
  const [vehicleError, setVehicleError] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!oficina) return;
    const controller = new AbortController();
    async function loadVehicles() {
      try {
        const response = await fetch('/api/portal/veiculos?page=0&size=100', {
          cache: 'no-store', signal: controller.signal,
          headers: { 'X-Portal-Vinculo': oficina!.vinculoId },
        });
        if (response.status === 401) {
          router.replace(`/login?next=${encodeURIComponent('/documentos')}`);
          return;
        }
        const result = await response.json().catch(() => null) as PortalVeiculosPagina | null;
        if (!response.ok || !result || !Array.isArray(result.items)) {
          setVehicleError('Não foi possível carregar os veículos para o filtro.');
          return;
        }
        setVehicles(result.items);
        if (result.total > result.items.length) {
          setVehicleError('A lista de veículos está paginada. Use também a busca por placa ou modelo para localizar outros documentos.');
        }
      } catch (cause) {
        if (!(cause instanceof DOMException && cause.name === 'AbortError')) {
          setVehicleError('Falha de conexão ao carregar os veículos.');
        }
      }
    }
    void loadVehicles();
    return () => controller.abort();
  }, [oficina, router]);

  const load = useCallback(async (signal: AbortSignal) => {
    if (!oficina) return;
    setLoading(true);
    setError('');
    try {
      const query = new URLSearchParams({ page: String(page), size: String(tamanhoPagina) });
      if (filters.veiculoId) query.set('veiculoId', filters.veiculoId);
      if (filters.tipo) query.set('tipo', filters.tipo);
      if (filters.dataDe) query.set('dataDe', filters.dataDe);
      if (filters.dataAte) query.set('dataAte', filters.dataAte);
      if (filters.q) query.set('q', filters.q);
      const response = await fetch(`/api/portal/documentos?${query.toString()}`, {
        cache: 'no-store', signal, headers: { 'X-Portal-Vinculo': oficina.vinculoId },
      });
      if (response.status === 401) {
        router.replace(`/login?next=${encodeURIComponent('/documentos')}`);
        return;
      }
      const result = await response.json().catch(() => null);
      if (!response.ok) {
        setError(typeof result?.message === 'string' ? result.message : 'Não foi possível carregar seus documentos.');
        return;
      }
      setDocuments(result as PortalDocumentosPagina);
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') return;
      setError('Falha de conexão ao carregar os documentos. Tente novamente.');
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [filters, oficina, page, router]);

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(0);
    setFilters({ ...draft, q: draft.q.trim() });
  }

  function clearFilters() {
    setDraft(filtrosVazios);
    setFilters(filtrosVazios);
    setPage(0);
  }

  return (
    <div className="portal-page">
      <div className="portal-page-heading">
        <p className="eyebrow">{oficina?.nome}</p>
        <h1>Documentos</h1>
        <p className="portal-page-intro">Consulte os documentos que a oficina disponibilizou para seus veículos.</p>
      </div>

      <form className="portal-document-filters" onSubmit={submit}>
        <label>Veículo
          <select aria-label="Filtrar por veículo" value={draft.veiculoId} onChange={(event) => setDraft({ ...draft, veiculoId: event.target.value })}>
            <option value="">Todos os veículos</option>
            {vehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicleLabel(vehicle)}</option>)}
          </select>
        </label>
        <label>Tipo de documento
          <select aria-label="Filtrar por tipo de documento" value={draft.tipo} onChange={(event) => setDraft({ ...draft, tipo: event.target.value })}>
            <option value="">Todos os tipos</option>
            {Object.entries(tipos).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label>Disponibilizado a partir de
          <input type="date" value={draft.dataDe} onChange={(event) => setDraft({ ...draft, dataDe: event.target.value })} />
        </label>
        <label>Disponibilizado até
          <input type="date" value={draft.dataAte} onChange={(event) => setDraft({ ...draft, dataAte: event.target.value })} />
        </label>
        <label className="portal-document-search">Buscar documento, número, veículo ou placa
          <input value={draft.q} maxLength={100} onChange={(event) => setDraft({ ...draft, q: event.target.value })}
            placeholder="Ex.: orçamento, placa ou modelo" />
        </label>
        <div className="portal-document-filter-actions">
          <Button type="submit" variant="secondary"><Search size={16} />Buscar</Button>
          {(filters.veiculoId || filters.tipo || filters.dataDe || filters.dataAte || filters.q) &&
            <Button type="button" variant="secondary" onClick={clearFilters}>Limpar filtros</Button>}
        </div>
      </form>
      {vehicleError && <p className="portal-document-filter-note" role="status">{vehicleError}</p>}

      {loading && <p className="portal-status" role="status">Carregando documentos…</p>}
      {!loading && error && <div className="portal-error" role="alert">{error}</div>}
      {!loading && !error && documents?.items.length === 0 && (
        <Card className="portal-empty-card"><CardContent>
          <span className="portal-icon-tile"><FileText size={20} /></span>
          <h2>{filters.veiculoId || filters.tipo || filters.dataDe || filters.dataAte || filters.q
            ? 'Nenhum documento corresponde aos filtros' : 'Nenhum documento disponível'}</h2>
          <p>Documentos autorizados aparecerão aqui quando forem publicados pela oficina.</p>
        </CardContent></Card>
      )}
      {!loading && !error && documents && documents.items.length > 0 && (
        <>
          <p className="portal-document-count" aria-live="polite">{documents.total} {documents.total === 1 ? 'documento disponível' : 'documentos disponíveis'}</p>
          <div className="portal-document-list" aria-label="Documentos disponíveis">
            {documents.items.map((item) => (
              <Card key={item.id} className="portal-document-card">
                <CardContent>
                  <span className="portal-icon-tile"><FileText size={20} aria-hidden="true" /></span>
                  <div className="portal-document-copy">
                    <h2>{item.nome}</h2>
                    <p>{[item.numero, item.veiculo, item.placa].filter(Boolean).join(' · ')}</p>
                    <p>{tipos[item.tipo]} · {dataHora.format(new Date(item.disponibilizadoEm))}</p>
                  </div>
                  <div className="portal-document-actions">
                    <a className="ui-button ui-button-secondary" href={documentUrl(item, oficina!.vinculoId)}
                      target="_blank" rel="noreferrer" aria-label={`Visualizar ${item.nome}`}>
                      <Eye size={16} aria-hidden="true" /><span>Visualizar</span>
                    </a>
                    <a className="ui-button ui-button-secondary" href={documentUrl(item, oficina!.vinculoId, true)}
                      aria-label={`Baixar ${item.nome}`}>
                      <Download size={16} aria-hidden="true" /><span>Baixar PDF</span>
                    </a>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="portal-pagination" aria-label="Paginação de documentos">
            <Button variant="secondary" disabled={documents.page === 0 || loading}
              onClick={() => setPage((value) => Math.max(0, value - 1))}>Anterior</Button>
            <span>Página {documents.page + 1} de {Math.max(1, Math.ceil(documents.total / documents.size))}</span>
            <Button variant="secondary" disabled={(documents.page + 1) * documents.size >= documents.total || loading}
              onClick={() => setPage((value) => value + 1)}>Próxima</Button>
          </div>
        </>
      )}
    </div>
  );
}
