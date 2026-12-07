import { validId } from '@/lib/server';

export type PortalOficina = {
  vinculoId: string;
  nome: string;
  telefoneWhatsApp: string | null;
  estado: 'ATIVO' | 'SUSPENSO';
};

export type PortalSessao = {
  conta: {
    id: string;
    nome: string;
    email: string;
    telefone: string | null;
    estado: 'ATIVA' | 'BLOQUEADA' | 'ENCERRADA';
    versao: number;
  };
  expiraEm: string;
  oficinas: PortalOficina[];
};

export type PortalVeiculo = {
  id: string;
  marca: string | null;
  modelo: string | null;
  versao: string | null;
  placa: string | null;
  anoFabricacao: number | null;
  anoModelo: number | null;
  imagemDocumentoId: string | null;
  quilometragem: number | null;
  quilometragemRegistradaEm: string | null;
};

export type PortalVeiculosPagina = { items: PortalVeiculo[]; page: number; size: number; total: number };

export type PortalOrcamentoStatus =
  | 'AGUARDANDO' | 'APROVADO' | 'PARCIALMENTE_APROVADO' | 'RECUSADO'
  | 'EXPIRADO' | 'CANCELADO' | 'CONVERTIDO_OS' | 'EM_REVISAO';

export type PortalOrcamento = {
  id: string;
  numero: string;
  numeroRevisao: number;
  oficina: string;
  placa: string | null;
  veiculo: string;
  problemaRelatado: string | null;
  condicoesPagamento: string | null;
  status: PortalOrcamentoStatus;
  totalServicos: number;
  totalPecas: number;
  totalDesconto: number;
  valorTotal: number;
  emitidoEm: string | null;
  validoAte: string | null;
  ordemServicoId: string | null;
};

export type PortalOrcamentoItem = {
  id: string;
  itemPaiId: string | null;
  tipo: 'SERVICO' | 'PECA';
  descricao: string;
  quantidade: number;
  valorUnitario: number;
  descontoPercentual: number;
  descontoValor: number;
  valorTotal: number;
  tempoPrevistoMinutos: number | null;
  resposta: 'PENDENTE' | 'APROVADO' | 'REJEITADO';
  motivoRecusa: string | null;
};

export type PortalOrcamentosPagina = { items: PortalOrcamento[]; page: number; size: number; total: number };
export type PortalOrcamentoDetalhe = { orcamento: PortalOrcamento; itens: PortalOrcamentoItem[] };

function object(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function nullableText(value: unknown, maxLength: number): string | null | undefined {
  if (value === null) return null;
  return typeof value === 'string' && value.length <= maxLength ? value : undefined;
}

function nullableInteger(value: unknown): number | null | undefined {
  if (value === null) return null;
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

function nullableAmount(value: unknown): number | null | undefined {
  if (value === null) return null;
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : undefined;
}

function nullableDate(value: unknown): string | null | undefined {
  if (value === null) return null;
  return typeof value === 'string' && Number.isFinite(Date.parse(value)) ? value : undefined;
}

const quoteStatuses: PortalOrcamentoStatus[] = [
  'AGUARDANDO', 'APROVADO', 'PARCIALMENTE_APROVADO', 'RECUSADO',
  'EXPIRADO', 'CANCELADO', 'CONVERTIDO_OS', 'EM_REVISAO',
];

function normalizePortalQuote(value: unknown): PortalOrcamento | null {
  const item = object(value);
  if (!item) return null;
  const id = nullableText(item.id, 19);
  const numero = nullableText(item.numero, 30);
  const numeroRevisao = nullableInteger(item.numeroRevisao);
  const oficina = nullableText(item.oficina, 255);
  const placa = nullableText(item.placa, 12);
  const veiculo = nullableText(item.veiculo, 255);
  const problemaRelatado = nullableText(item.problemaRelatado, 4000);
  const condicoesPagamento = nullableText(item.condicoesPagamento, 1000);
  const status = item.status;
  const totalServicos = nullableAmount(item.totalServicos);
  const totalPecas = nullableAmount(item.totalPecas);
  const totalDesconto = nullableAmount(item.totalDesconto);
  const valorTotal = nullableAmount(item.valorTotal);
  const emitidoEm = nullableDate(item.emitidoEm);
  const validoAte = nullableDate(item.validoAte);
  const ordemServicoId = nullableText(item.ordemServicoId, 19);
  if (!id || !validId(id) || !numero || numeroRevisao === null || numeroRevisao === undefined || numeroRevisao < 1 ||
      !oficina || placa === undefined || !veiculo || problemaRelatado === undefined || condicoesPagamento === undefined ||
      !quoteStatuses.includes(status as PortalOrcamentoStatus) ||
      totalServicos === null || totalServicos === undefined || totalPecas === null || totalPecas === undefined ||
      totalDesconto === null || totalDesconto === undefined || valorTotal === null || valorTotal === undefined ||
      emitidoEm === undefined || validoAte === undefined || ordemServicoId === undefined ||
      (ordemServicoId !== null && !validId(ordemServicoId))) return null;
  return { id, numero, numeroRevisao, oficina, placa, veiculo, problemaRelatado, condicoesPagamento,
    status: status as PortalOrcamentoStatus, totalServicos, totalPecas, totalDesconto, valorTotal,
    emitidoEm, validoAte, ordemServicoId };
}

export function normalizePortalQuotesPage(value: unknown): PortalOrcamentosPagina | null {
  const source = object(value);
  if (!source || !Array.isArray(source.items) ||
      typeof source.page !== 'number' || !Number.isSafeInteger(source.page) || source.page < 0 ||
      typeof source.size !== 'number' || !Number.isSafeInteger(source.size) || source.size < 1 || source.size > 50 ||
      typeof source.total !== 'number' || !Number.isSafeInteger(source.total) || source.total < 0) return null;
  const items: PortalOrcamento[] = [];
  for (const raw of source.items) {
    const quote = normalizePortalQuote(raw);
    if (!quote) return null;
    items.push(quote);
  }
  return { items, page: source.page, size: source.size, total: source.total };
}

export function normalizePortalQuoteDetail(value: unknown): PortalOrcamentoDetalhe | null {
  const source = object(value);
  const orcamento = normalizePortalQuote(source?.orcamento);
  if (!source || !orcamento || !Array.isArray(source.itens)) return null;
  const itens: PortalOrcamentoItem[] = [];
  for (const raw of source.itens) {
    const item = object(raw);
    if (!item) return null;
    const id = nullableText(item.id, 19);
    const itemPaiId = nullableText(item.itemPaiId, 19);
    const tipo = item.tipo;
    const descricao = nullableText(item.descricao, 500);
    const quantidade = nullableAmount(item.quantidade);
    const valorUnitario = nullableAmount(item.valorUnitario);
    const descontoPercentual = nullableAmount(item.descontoPercentual);
    const descontoValor = nullableAmount(item.descontoValor);
    const valorTotal = nullableAmount(item.valorTotal);
    const tempoPrevistoMinutos = nullableInteger(item.tempoPrevistoMinutos);
    const resposta = item.resposta;
    const motivoRecusa = nullableText(item.motivoRecusa, 1000);
    if (!id || !validId(id) || itemPaiId === undefined || (itemPaiId !== null && !validId(itemPaiId)) ||
        !['SERVICO', 'PECA'].includes(String(tipo)) || !descricao || quantidade === null || quantidade === undefined ||
        valorUnitario === null || valorUnitario === undefined || descontoPercentual === null || descontoPercentual === undefined ||
        descontoValor === null || descontoValor === undefined || valorTotal === null || valorTotal === undefined ||
        tempoPrevistoMinutos === undefined || !['PENDENTE', 'APROVADO', 'REJEITADO'].includes(String(resposta)) ||
        motivoRecusa === undefined) return null;
    itens.push({ id, itemPaiId, tipo: tipo as PortalOrcamentoItem['tipo'], descricao, quantidade, valorUnitario,
      descontoPercentual, descontoValor, valorTotal, tempoPrevistoMinutos,
      resposta: resposta as PortalOrcamentoItem['resposta'], motivoRecusa });
  }
  return { orcamento, itens };
}

function normalizePortalOffice(value: unknown): PortalOficina | null {
  const office = object(value);
  if (!office) return null;
  const vinculoId = nullableText(office.vinculoId, 19);
  const nome = nullableText(office.nome, 255);
  const telefoneWhatsApp = nullableText(office.telefoneWhatsApp, 40);
  const estado = office.estado;
  if (!vinculoId || !validId(vinculoId) || !nome || telefoneWhatsApp === undefined ||
      !['ATIVO', 'SUSPENSO'].includes(String(estado))) return null;
  return { vinculoId, nome, telefoneWhatsApp, estado: estado as PortalOficina['estado'] };
}

export function normalizePortalSession(value: unknown): PortalSessao | null {
  const source = object(value);
  const conta = object(source?.conta);
  if (!source || !conta || !Array.isArray(source.oficinas)) return null;

  const id = nullableText(conta.id, 19);
  const nome = nullableText(conta.nome, 255);
  const email = nullableText(conta.email, 254);
  const telefone = nullableText(conta.telefone, 40);
  const estado = conta.estado;
  const versao = conta.versao;
  const expiraEm = nullableText(source.expiraEm, 40);
  const expiraMs = expiraEm === null || expiraEm === undefined ? NaN : Date.parse(expiraEm);
  if (!id || !validId(id) || !nome || !email || telefone === undefined ||
      !['ATIVA', 'BLOQUEADA', 'ENCERRADA'].includes(String(estado)) ||
      typeof versao !== 'number' || !Number.isSafeInteger(versao) || versao < 0 ||
      !expiraEm || !Number.isFinite(expiraMs)) return null;

  const oficinas: PortalOficina[] = [];
  for (const raw of source.oficinas) {
    const office = normalizePortalOffice(raw);
    if (!office) return null;
    oficinas.push(office);
  }

  return {
    conta: {
      id,
      nome,
      email,
      telefone,
      estado: estado as PortalSessao['conta']['estado'],
      versao,
    },
    expiraEm,
    oficinas,
  };
}

export function normalizePortalOffices(value: unknown): PortalOficina[] | null {
  if (!Array.isArray(value)) return null;
  const offices: PortalOficina[] = [];
  for (const raw of value) {
    const office = normalizePortalOffice(raw);
    if (!office) return null;
    offices.push(office);
  }
  return offices;
}

export function normalizePortalVehicles(value: unknown): PortalVeiculosPagina | null {
  const source = object(value);
  if (!source || !Array.isArray(source.items) ||
      typeof source.page !== 'number' || !Number.isSafeInteger(source.page) || source.page < 0 ||
      typeof source.size !== 'number' || !Number.isSafeInteger(source.size) || source.size < 1 || source.size > 100 ||
      typeof source.total !== 'number' || !Number.isSafeInteger(source.total) || source.total < 0) return null;

  const items: PortalVeiculo[] = [];
  for (const raw of source.items) {
    const item = object(raw);
    if (!item) return null;
    const id = nullableText(item.id, 19);
    const marca = nullableText(item.marca, 255);
    const modelo = nullableText(item.modelo, 255);
    const versao = nullableText(item.versao, 255);
    const placa = nullableText(item.placa, 12);
    const anoFabricacao = nullableInteger(item.anoFabricacao);
    const anoModelo = nullableInteger(item.anoModelo);
    const imagemDocumentoId = nullableText(item.imagemDocumentoId, 19);
    const quilometragem = nullableInteger(item.quilometragem);
    const quilometragemRegistradaEm = nullableText(item.quilometragemRegistradaEm, 40);
    if (!id || !validId(id) || marca === undefined || modelo === undefined || versao === undefined ||
        placa === undefined || anoFabricacao === undefined || anoModelo === undefined ||
        imagemDocumentoId === undefined || (imagemDocumentoId !== null && !validId(imagemDocumentoId)) ||
        quilometragem === undefined || quilometragemRegistradaEm === undefined) return null;

    items.push({
      id, marca, modelo, versao, placa, anoFabricacao, anoModelo, imagemDocumentoId,
      quilometragem, quilometragemRegistradaEm,
    });
  }
  return { items, page: source.page, size: source.size, total: source.total };
}
