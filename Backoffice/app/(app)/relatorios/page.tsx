'use client';

import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { IconDownload, IconFileAnalytics } from '@tabler/icons-react';
import { api, type BackofficeReports } from '@/lib/api';

type Secao = 'empresas' | 'assinaturas' | 'receita' | 'catalogo';
const secoes: { id: Secao; titulo: string }[] = [
  { id: 'empresas', titulo: 'Empresas' },
  { id: 'assinaturas', titulo: 'Assinaturas' },
  { id: 'receita', titulo: 'Receita' },
  { id: 'catalogo', titulo: 'Catálogo' },
];

export default function RelatoriosPage() {
  const [secao, setSecao] = useState<Secao>('empresas');
  const relatorio = useQuery({ queryKey: ['backoffice', 'relatorios'], queryFn: () => api<BackofficeReports>('/v1/backoffice/relatorios/resumo') });
  const registrarExportacao = useMutation({
    mutationFn: () => api<void>('/v1/backoffice/relatorios/exportacoes', {
      method: 'POST', body: JSON.stringify({ secao: secao.toUpperCase() }),
    }),
  });

  const linhas: (string | number)[][] = relatorio.data ? {
    empresas: [['Situação operacional', 'Empresas'], ...relatorio.data.empresas.map(item => [label(item.situacao), item.quantidade])],
    assinaturas: [['Plano', 'Situação da assinatura', 'Empresas'], ...relatorio.data.assinaturas.map(item => [item.plano, label(item.situacao), item.quantidade])],
    receita: [['Competência', 'Moeda', 'Pagamentos confirmados', 'Recebido'], ...relatorio.data.receitaMensal.map(item => [new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${item.competencia}T00:00:00Z`)), item.moeda, item.pagamentos, item.recebido])],
    catalogo: [['Tipo de veículo', 'Marcas', 'Modelos', 'Versões', 'Anos-modelo', 'Imagens aprovadas'], ...relatorio.data.catalogo.map(item => [item.tipoVeiculo, item.marcas, item.modelos, item.versoes, item.anosModelo, item.imagensAprovadas])],
  }[secao] : [];

  async function exportar() {
    if (!relatorio.data || linhas.length <= 1) return;
    try {
      await registrarExportacao.mutateAsync();
    } catch {
      return;
    }
    const conteudo = linhas.map(row => row.map(value => {
      let texto = String(value);
      if (typeof value === 'string' && /^[\u0000-\u0020]*[=+\-@]/.test(texto)) texto = `'${texto}`;
      return `"${texto.replaceAll('"', '""')}"`;
    }).join(';')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff', conteudo], { type: 'text/csv;charset=utf-8' }));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `neritech-relatorio-${secao}.csv`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  }

  return <>
    <div className="page-heading"><div><span className="eyebrow">OPERAÇÕES · DADOS AGREGADOS</span><h1>Relatórios</h1><p>Consultas consolidadas do banco da plataforma. Os valores refletem os dados disponíveis no momento da consulta.</p></div><button className="button-secondary" onClick={exportar} disabled={!relatorio.data || linhas.length <= 1 || registrarExportacao.isPending}>{registrarExportacao.isPending ? 'Registrando…' : <><IconDownload size={17} /> Exportar CSV</>}</button></div>
    {registrarExportacao.isError && <div className="alert error" role="alert">{registrarExportacao.error.message}</div>}
    {!relatorio.data?.telemetriaUtilizacaoDisponivel && <div className="alert info" role="status">Indicadores de utilização por módulo indisponíveis: ainda não há telemetria confiável para esse relatório.</div>}
    {relatorio.isError && <div className="alert error" role="alert">{relatorio.error.message}<button onClick={() => relatorio.refetch()}>Tentar novamente</button></div>}
    <section className="panel report-panel" aria-label="Relatórios administrativos">
      <div className="report-tabs" role="tablist" aria-label="Tipo de relatório">{secoes.map(item => <button key={item.id} role="tab" aria-selected={secao === item.id} className={secao === item.id ? 'selected' : ''} onClick={() => setSecao(item.id)}>{item.titulo}</button>)}</div>
      {relatorio.isPending ? <div className="loading-table"><span className="spinner" />Consultando dados…</div> : <div className="report-content">
        <div className="report-title"><span><IconFileAnalytics size={19} /></span><div><h2>{secoes.find(item => item.id === secao)?.titulo}</h2><p>{linhas.length > 1 ? `${(linhas.length - 1).toLocaleString('pt-BR')} linhas agregadas` : 'Nenhum registro para exibir'}</p></div></div>
        {linhas.length > 1 ? <div className="table-scroll"><table className="data-table"><thead><tr>{linhas[0].map((col, index) => <th key={index}>{col}</th>)}</tr></thead><tbody>{linhas.slice(1).map((row, index) => <tr key={index}>{row.map((value, col) => <td key={col}>{secao === 'receita' && col === 3 ? formatMoney(Number(value), String(row[1])) : typeof value === 'number' ? value.toLocaleString('pt-BR') : value}</td>)}</tr>)}</tbody></table></div> : <div className="empty-state"><span><IconFileAnalytics size={22} /></span><h2>Nenhum dado encontrado</h2><p>Não há registros disponíveis para este relatório.</p></div>}
      </div>}
      <footer className="report-footnote">Relatórios agregados não exibem dados pessoais de clientes das oficinas. Receita considera somente pagamentos com situação confirmada e competência dentro dos últimos 12 meses.</footer>
    </section>
  </>;
}

function label(value: string) { return value.toLocaleLowerCase('pt-BR').replaceAll('_', ' ').replace(/(^|\s)\S/g, match => match.toLocaleUpperCase('pt-BR')); }
function formatMoney(value: number, currency: string) { return new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(value); }
