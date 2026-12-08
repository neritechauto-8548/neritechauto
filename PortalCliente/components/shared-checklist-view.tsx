'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';
import {IconAlertTriangle as AlertTriangle, IconCheck as Check, IconClock as Clock3, IconRotate as RotateCcw, IconShieldCheck as ShieldCheck, IconX as X} from '@tabler/icons-react';
import { AccessibleDialog } from './accessible-dialog';

type Inspecao = {
  inspecao: { id: number; veiculoPlaca: string; veiculoModelo: string; checklist: string; status: string; dataCadastro: string; cliente: string };
  itens: { id: number; descricao: string; prioridade: string; resultado: string; observacao?: string; quantidadeProduto: number; valorProduto: number; quantidadeServico: number; valorServico: number }[];
  exibirValores: boolean;
  empresa: string;
};

export default function SharedChecklistView({ token }: { token: string }) {
  const [data, setData] = useState<Inspecao | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [signature, setSignature] = useState('');
  const [decision, setDecision] = useState<'APROVADO'|'RECUSADO'|null>(null);
  const [sending, setSending] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  useEffect(() => {
    fetch(`/api/portal/shared-checklist/${encodeURIComponent(token)}`, { cache: 'no-store' })
      .then(async response => { const body = await response.json().catch(() => null); if (!response.ok) throw new Error(body?.message || 'O link expirou ou não está disponível.'); return body as Inspecao; })
      .then(setData).catch(err => setError(err.message || 'Não foi possível carregar o checklist.')).finally(() => setLoading(false));
  }, [token]);

  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current; if (!canvas) return;
    const rect = canvas.getBoundingClientRect(); const scaleX = canvas.width / rect.width; const scaleY = canvas.height / rect.height;
    const context = canvas.getContext('2d'); if (!context) return;
    const x = (event.clientX - rect.left) * scaleX; const y = (event.clientY - rect.top) * scaleY;
    if (event.type === 'pointerdown') { drawing.current = true; context.beginPath(); context.moveTo(x, y); canvas.setPointerCapture(event.pointerId); }
    else if (event.type === 'pointermove' && drawing.current) { context.lineWidth = 2.2; context.lineCap = 'round'; context.strokeStyle = '#263d83'; context.lineTo(x, y); context.stroke(); }
    else if (event.type === 'pointerup' || event.type === 'pointercancel') { drawing.current = false; const blank = document.createElement('canvas'); blank.width = canvas.width; blank.height = canvas.height; setSignature(canvas.toDataURL('image/png') === blank.toDataURL('image/png') ? '' : canvas.toDataURL('image/png')); }
  };

  const clearSignature = () => { const canvas = canvasRef.current; const context = canvas?.getContext('2d'); if (canvas && context) context.clearRect(0, 0, canvas.width, canvas.height); setSignature(''); };
  const sendDecision = async () => {
    if (!decision) return;
    setSending(true); setError('');
    try {
      const response = await fetch(`/api/portal/shared-checklist/${encodeURIComponent(token)}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ resposta: decision, assinatura: signature || undefined }) });
      const body = await response.json().catch(() => null);
      if (!response.ok) throw new Error(body?.message || 'Não foi possível registrar sua resposta.');
      setData(current => current ? { ...current, inspecao: { ...current.inspecao, status: decision === 'APROVADO' ? 'EM_REVISAO' : 'RECUSADA' } } : current);
      setDecision(null);
    } catch (err) { setError(err instanceof Error ? err.message : 'Não foi possível registrar sua resposta.'); }
    finally { setSending(false); }
  };

  if (loading) return <main className="share-checklist-page"><div className="share-checklist-container"><p>Carregando checklist…</p></div></main>;
  if (error && !data) return <main className="share-checklist-page"><div className="share-checklist-container share-expired"><AlertTriangle size={32}/><h1>Link indisponível</h1><p>{error}</p></div></main>;
  if (!data) return null;
  const encerrada = ['RECUSADA', 'CONCLUIDA'].includes(data.inspecao.status) || data.inspecao.status === 'EM_REVISAO';
  const money = (value: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);
  return <main className="share-checklist-page">
    <header className="share-checklist-header"><div className="share-brand">UC<span>•</span></div><strong>Checklist express</strong><span>Área do cliente</span></header>
    <div className="share-checklist-container">
      <section className="share-overview">
        <div className="share-section-heading"><div><span className="share-eyebrow">{data.empresa || 'Checklist do veículo'}</span><h1>Dados gerais</h1></div><span className="share-expiry"><Clock3 size={15}/> Disponível por 24h</span></div>
        <div className="share-overview-grid"><div><small>Veículo</small><strong>{data.inspecao.veiculoPlaca} · {data.inspecao.veiculoModelo}</strong></div><div><small>Checklist</small><strong>{data.inspecao.checklist}</strong></div><div><small>Status de acompanhamento</small><strong className="share-status">{data.inspecao.status === 'RECUSADA' ? 'Recusado' : data.inspecao.status === 'EM_REVISAO' ? 'Aguardando revisão da oficina' : data.inspecao.status}</strong></div></div>
        <div className="share-decision"><span><ShieldCheck size={18}/> {data.inspecao.status === 'EM_REVISAO' ? 'Sua autorização foi registrada.' : data.inspecao.status === 'RECUSADA' ? 'Sua recusa foi registrada.' : 'Revise os itens e responda à oficina.'}</span>{!encerrada && <div><button type="button" className="share-refuse" onClick={() => setDecision('RECUSADO')}><X size={16}/>Recusar</button><button type="button" className="share-approve" onClick={() => setDecision('APROVADO')}><Check size={16}/>Autorizar</button></div>}</div>
      </section>
      <section className="share-items"><div className="share-section-heading"><div><span className="share-eyebrow">Inspeção #{data.inspecao.id}</span><h2>Itens verificados</h2></div><span className="share-items-summary"><span><AlertTriangle size={15}/> Itens com atenção {data.itens.filter(item => item.resultado === 'NAO_OK').length}</span><span><Check size={15}/> Itens em dia {data.itens.filter(item => item.resultado === 'OK').length}</span></span></div>
        {data.itens.map(item => <article className="share-item" key={item.id}><div><strong>{item.descricao}</strong><small>Prioridade: {item.prioridade === 'MEDIA' ? 'Média' : item.prioridade === 'BAIXA' ? 'Baixa' : 'Alta'}</small>{item.observacao && <p>{item.observacao}</p>}</div><span className={item.resultado === 'NAO_OK' ? 'share-result share-result-bad' : 'share-result'}>{item.resultado === 'NAO_OK' ? 'Precisa de atenção' : item.resultado === 'OK' ? 'Em dia' : 'Pendente'}</span></article>)}
      </section>
      {data.exibirValores && <section className="share-values"><div><small>Total serviços</small><strong>{money(data.itens.reduce((total,item)=>total+(item.quantidadeServico||0)*(item.valorServico||0),0))}</strong></div><div><small>Total peças</small><strong>{money(data.itens.reduce((total,item)=>total+(item.quantidadeProduto||0)*(item.valorProduto||0),0))}</strong></div><div><small>Valor final</small><strong>{money(data.itens.reduce((total,item)=>total+(item.quantidadeServico||0)*(item.valorServico||0)+(item.quantidadeProduto||0)*(item.valorProduto||0),0))}</strong></div></section>}
    </div>
    {error && <p className="share-page-error" role="alert">{error}</p>}
    {decision && <AccessibleDialog overlayClassName="share-modal-backdrop" className="share-modal"
      titleId="share-decision-title" descriptionId="share-decision-description" busy={sending}
      onClose={() => { if (!sending) setDecision(null); }}>
      <h2 id="share-decision-title">{decision === 'APROVADO' ? 'Autorizar checklist' : 'Recusar checklist'}</h2>
      <p id="share-decision-description">{decision === 'APROVADO' ? 'Confirme a autorização dos itens analisados.' : 'Confirme a recusa do checklist.'} A assinatura é opcional.</p>
      <p className="signature-label" id="signature-note">Assinatura opcional. Você também pode continuar sem desenhar assinatura.</p>
      <canvas className="signature-pad" ref={canvasRef} width={640} height={160}
        onPointerDown={point} onPointerMove={point} onPointerUp={point} onPointerCancel={point}
        role="img" aria-label="Área opcional para desenhar a assinatura" aria-describedby="signature-note" />
      <button className="signature-clear" type="button" disabled={sending} onClick={clearSignature}><RotateCcw size={14}/>Limpar assinatura</button>
      <footer><button className="btn btn-outline" type="button" disabled={sending} onClick={() => setDecision(null)}>Cancelar</button>
        <button className="btn btn-primary" type="button" disabled={sending} onClick={sendDecision}>{sending ? 'Registrando…' : decision === 'APROVADO' ? 'Autorizar checklist' : 'Confirmar recusa'}</button></footer>
    </AccessibleDialog>}
  </main>;
}
