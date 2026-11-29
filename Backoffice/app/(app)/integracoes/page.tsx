'use client';

import { useQuery } from '@tanstack/react-query';
import { IconPlugConnected } from '@tabler/icons-react';
import { api, type BackofficeIntegration } from '@/lib/api';

export default function IntegracoesPage() {
  const integracoes = useQuery({ queryKey: ['backoffice', 'integracoes'], queryFn: () => api<BackofficeIntegration[]>('/v1/backoffice/integracoes') });
  return <>
    <div className="page-heading"><div><span className="eyebrow">OPERAÇÕES</span><h1>Integrações</h1><p>Configuração registrada e evidência disponível, sem expor chaves ou segredos.</p></div></div>
    {integracoes.isError && <div className="alert error" role="alert">{integracoes.error.message}<button onClick={() => integracoes.refetch()}>Tentar novamente</button></div>}
    {integracoes.isPending ? <div className="loading-table"><span className="spinner" />Consultando integrações…</div> : <div className="integration-grid">{integracoes.data?.map(item => <article className="panel integration-card" key={item.codigo}><div className="integration-card-top"><span className="integration-icon"><IconPlugConnected size={18} /></span><span className={`status-badge ${integrationClass(item.estado)}`}>{integrationLabel(item.estado)}</span></div><span className="eyebrow">{categoryLabel(item.categoria)}</span><h2>{item.nome}</h2><p>{item.evidencias}</p>{item.validadoEm && <small>Licença validada em {formatDateTime(item.validadoEm)}</small>}</article>)}</div>}
    <p className="integration-footnote">“Configurado” não confirma conectividade; verificações externas precisam ser executadas separadamente e com credenciais válidas.</p>
  </>;
}

function integrationLabel(value: string) { return ({ CONFIGURADO_SEM_VERIFICACAO_REDE: 'Configurado · sem verificação', LICENCA_VALIDADA_SEM_VERIFICACAO_REDE: 'Licença validada · sem verificação', PENDENTE_CONFIGURACAO: 'Configuração pendente', PENDENTE_LICENCA: 'Licença pendente', LICENCA_RECUSADA: 'Licença recusada', NAO_IMPLEMENTADO: 'Não implementado' } as Record<string, string>)[value] ?? value; }
function integrationClass(value: string) { return value === 'LICENCA_VALIDADA_SEM_VERIFICACAO_REDE' ? 'active' : value.includes('PENDENTE') ? 'warning' : 'inactive'; }
function categoryLabel(value: string) { return ({ PAGAMENTOS: 'PAGAMENTOS', CATALOGO: 'CATÁLOGO', COMUNICACAO: 'COMUNICAÇÃO', ARQUIVOS: 'ARQUIVOS' } as Record<string, string>)[value] ?? value; }
function formatDateTime(value: string) { return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value)); }
