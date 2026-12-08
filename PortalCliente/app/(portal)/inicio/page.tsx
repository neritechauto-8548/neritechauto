'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {IconArrowRight as ArrowRight, IconCar as CarFront, IconShieldCheck as ShieldCheck} from '@tabler/icons-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { usePortalContext } from '@/components/portal-shell';

export default function InicioPage() {
  const router = useRouter();
  const { sessao, oficina } = usePortalContext();
  const [totalVeiculos, setTotalVeiculos] = useState<number | null>(null);
  const [carregandoVeiculos, setCarregandoVeiculos] = useState(true);
  const [erroVeiculos, setErroVeiculos] = useState(false);

  const carregarResumo = useCallback(async (signal: AbortSignal) => {
    if (!oficina) return;
    setCarregandoVeiculos(true);
    setErroVeiculos(false);
    try {
      const response = await fetch('/api/portal/veiculos?page=0&size=1', {
        cache: 'no-store',
        signal,
        headers: { 'X-Portal-Vinculo': oficina.vinculoId },
      });
      if (response.status === 401) {
        router.replace('/login?next=/inicio');
        return;
      }
      if (!response.ok) {
        setErroVeiculos(true);
        return;
      }
      const body = await response.json().catch(() => null);
      if (typeof body?.total !== 'number' || !Number.isSafeInteger(body.total) || body.total < 0) {
        setErroVeiculos(true);
        return;
      }
      setTotalVeiculos(body.total);
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) setErroVeiculos(true);
    } finally {
      if (!signal.aborted) setCarregandoVeiculos(false);
    }
  }, [oficina, router]);

  useEffect(() => {
    const controller = new AbortController();
    void carregarResumo(controller.signal);
    return () => controller.abort();
  }, [carregarResumo]);

  return (
    <div className="portal-page">
      <div className="portal-page-heading">
        <p className="eyebrow">Portal do cliente</p>
        <h1>Olá, {sessao?.conta.nome.split(' ')[0]}</h1>
        <p className="portal-page-intro">Acompanhe as informações que {oficina?.nome} compartilha com você.</p>
      </div>
      <div className="portal-card-grid">
        <Card className="portal-summary-card">
          <CardHeader>
            <span className="portal-icon-tile"><CarFront size={20} /></span>
            <CardTitle>Meus veículos</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="portal-metric-value" aria-live="polite">
              {carregandoVeiculos ? '…' : erroVeiculos ? 'Indisponível' : totalVeiculos?.toLocaleString('pt-BR')}
            </p>
            <p>{erroVeiculos ? 'Não foi possível atualizar a quantidade agora.' : 'Veículos compartilhados com você nesta oficina.'}</p>
            <p>Consulte os veículos vinculados ao seu atendimento nesta oficina.</p>
            <Link href="/veiculos" className="portal-card-link">Acessar veículos <ArrowRight size={16} /></Link>
          </CardContent>
        </Card>
        <Card className="portal-summary-card portal-privacy-card">
          <CardHeader>
            <span className="portal-icon-tile"><ShieldCheck size={20} /></span>
            <CardTitle>Acesso protegido</CardTitle>
          </CardHeader>
          <CardContent>
            <p>As informações exibidas dependem do vínculo ativo com a oficina selecionada.</p>
          </CardContent>
        </Card>
      </div>
      <p className="portal-context-note">Contexto atual: <strong>{oficina?.nome}</strong></p>
      <Button variant="secondary" className="portal-reload" onClick={() => window.location.reload()}>
        Atualizar informações
      </Button>
    </div>
  );
}
