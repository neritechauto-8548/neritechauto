'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {IconArrowRight as ArrowRight, IconCar as CarFront, IconSearch as Search} from '@tabler/icons-react';
import Link from 'next/link';
import type { PortalVeiculosPagina } from '@/lib/portal-contract';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { usePortalContext } from '@/components/portal-shell';

const dataBr = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'UTC' });

export default function VeiculosPage() {
  const router = useRouter();
  const { oficina } = usePortalContext();
  const [termo, setTermo] = useState('');
  const [busca, setBusca] = useState('');
  const [paginaAtual, setPaginaAtual] = useState(0);
  const [tentativaBusca, setTentativaBusca] = useState(0);
  const [pagina, setPagina] = useState<PortalVeiculosPagina | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async (signal: AbortSignal) => {
    if (!oficina) return;
    setCarregando(true);
    setErro('');
    const params = new URLSearchParams({ page: String(paginaAtual), size: '20' });
    if (busca) params.set('busca', busca);
    try {
      const response = await fetch(`/api/portal/veiculos?${params.toString()}`, {
        cache: 'no-store',
        signal,
        headers: { 'X-Portal-Vinculo': oficina.vinculoId },
      });
      if (response.status === 401) {
        router.replace('/login?next=/veiculos');
        return;
      }
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        setErro(typeof body?.message === 'string' ? body.message : 'Não foi possível carregar os veículos.');
        return;
      }
      setPagina(body as PortalVeiculosPagina);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      setErro('Falha de conexão ao carregar os veículos. Tente novamente.');
    } finally {
      if (!signal.aborted) setCarregando(false);
    }
  }, [busca, oficina, paginaAtual, router, tentativaBusca]);

  useEffect(() => {
    const controller = new AbortController();
    void carregar(controller.signal);
    return () => controller.abort();
  }, [carregar]);

  function pesquisar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPagina(null);
    setPaginaAtual(0);
    setBusca(termo.trim());
    setTentativaBusca((tentativa) => tentativa + 1);
  }

  return (
    <div className="portal-page">
      <div className="portal-page-heading">
        <p className="eyebrow">{oficina?.nome}</p>
        <h1>Meus veículos</h1>
        <p className="portal-page-intro">Veículos vinculados aos atendimentos compartilhados com sua conta.</p>
      </div>
      <form className="portal-search" onSubmit={pesquisar} role="search">
        <label htmlFor="busca-veiculo">Buscar veículo</label>
        <div className="portal-search-row">
          <div className="portal-search-input"><Search size={17} aria-hidden="true" />
            <input id="busca-veiculo" value={termo} maxLength={100} onChange={(event) => setTermo(event.target.value)}
              placeholder="Placa, marca ou modelo" /></div>
          <Button type="submit" variant="primary">Buscar</Button>
        </div>
      </form>

      {carregando && <p className="portal-status" role="status">Carregando veículos…</p>}
      {!carregando && erro && <div className="portal-error" role="alert">{erro}</div>}
      {!carregando && !erro && pagina?.items.length === 0 && (
        <Card className="portal-empty-card"><CardContent>
          <span className="portal-icon-tile"><CarFront size={20} /></span>
          <h2>Nenhum veículo encontrado</h2>
          <p>{busca ? 'Tente outra busca ou limpe o filtro.' : 'Esta oficina ainda não compartilhou veículos com você.'}</p>
        </CardContent></Card>
      )}
      {!carregando && !erro && pagina && pagina.items.length > 0 && (
        <>
          <div className="portal-vehicle-list" aria-label={`${pagina.total} veículos`}>
            {pagina.items.map((veiculo) => (
              <Card key={veiculo.id} className="portal-vehicle-card">
                <CardContent>
                  <span className="portal-icon-tile"><CarFront size={20} /></span>
                  <div className="portal-vehicle-copy">
                    <h2>{[veiculo.marca, veiculo.modelo, veiculo.versao].filter(Boolean).join(' ') || 'Veículo'}</h2>
                    <p>{veiculo.placa ?? 'Placa indisponível'}{veiculo.anoModelo ? ` · ${veiculo.anoModelo}` : ''}</p>
                    {(veiculo.proximaRevisaoKm !== null || veiculo.proximaRevisaoData !== null) && (
                      <p className="portal-vehicle-maintenance">
                        Próxima manutenção informada pela oficina:{' '}
                        {[veiculo.proximaRevisaoKm !== null ? `${veiculo.proximaRevisaoKm.toLocaleString('pt-BR')} km` : null,
                          veiculo.proximaRevisaoData !== null
                            ? dataBr.format(new Date(`${veiculo.proximaRevisaoData}T00:00:00Z`)) : null]
                          .filter(Boolean).join(' · ')}
                      </p>
                    )}
                  </div>
                  {veiculo.quilometragem !== null && <span className="portal-vehicle-km">{veiculo.quilometragem.toLocaleString('pt-BR')} km</span>}
                  <Link className="portal-card-link" href={`/veiculos/${veiculo.id}`} aria-label={`Ver recepções de ${veiculo.placa ?? 'veículo'}`}>
                    Recepções <ArrowRight size={16} aria-hidden="true" />
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
          <div className="portal-pagination" aria-label="Paginação de veículos">
            <Button variant="secondary" disabled={pagina.page === 0 || carregando}
              onClick={() => setPaginaAtual((value) => Math.max(0, value - 1))}>Anterior</Button>
            <span>Página {pagina.page + 1} de {Math.max(1, Math.ceil(pagina.total / pagina.size))}</span>
            <Button variant="secondary" disabled={(pagina.page + 1) * pagina.size >= pagina.total || carregando}
              onClick={() => setPaginaAtual((value) => value + 1)}>Próxima</Button>
          </div>
        </>
      )}
    </div>
  );
}
