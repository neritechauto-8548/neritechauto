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
  proximaRevisaoKm: number | null;
  proximaRevisaoData: string | null;
};

export type PortalVeiculosPagina = { items: PortalVeiculo[]; page: number; size: number; total: number };
export type PortalDocumentoTipo = 'ORCAMENTO_PUBLICADO' | 'COMPROVANTE_APROVACAO' | 'COMPROVANTE_ENTRADA' | 'COMPROVANTE_ENTREGA' | 'COMPROVANTE_PAGAMENTO';
export type PortalDocumento = {
  id: string;
  tipo: PortalDocumentoTipo;
  nome: string;
  numero: string | null;
  veiculoId: string | null;
  veiculo: string | null;
  placa: string | null;
  disponibilizadoEm: string;
  formato: 'PDF';
};
export type PortalDocumentosPagina = { items: PortalDocumento[]; page: number; size: number; total: number };
export type PortalPedidoAgendamento = {
  id: string;
  veiculoId: string;
  dataPreferida: string;
  periodoPreferido: 'MANHA' | 'TARDE' | 'NOITE' | 'QUALQUER';
  servicoDesejado: string;
  observacoes: string | null;
  status: 'AGUARDANDO' | 'NOTIFICADO' | 'CONTRAPROPOSTO' | 'AGENDADO' | 'CONCLUIDO' | 'NAO_COMPARECEU' | 'CANCELADO' | 'RECUSADO' | 'EXPIRADO';
  solicitadaEm: string;
  repetida: boolean;
  dataAgendamento: string | null;
  horaInicio: string | null;
  horaFim: string | null;
  dataContraproposta: string | null;
  horaInicioContraproposta: string | null;
  horaFimContraproposta: string | null;
  expiraEm: string | null;
  versao: number;
};

export type PortalAgendamentoCompromisso = {
  id: string;
  numeroAgendamento: string;
  veiculoId: string;
  placa: string;
  dataAgendamento: string;
  horaInicio: string;
  horaFim: string;
  status: 'AGENDADO' | 'CONFIRMADO';
  servicosSolicitados: string | null;
  reagendamentoEmAberto: boolean;
};

export type PortalAgendamentoHistorico = {
  id: string;
  numeroAgendamento: string;
  veiculoId: string;
  placa: string;
  dataAgendamento: string;
  horaInicio: string;
  horaFim: string;
  status: 'CONCLUIDO' | 'NAO_COMPARECEU';
  servicosSolicitados: string | null;
};

export type PortalReagendamento = {
  id: string;
  agendamentoOriginalId: string;
  veiculoId: string;
  status: 'SOLICITADO' | 'CONTRAPROPOSTO' | 'AGENDADO' | 'RECUSADO';
  dataOriginal: string;
  horaOriginal: string;
  horaFimOriginal: string;
  dataPreferida: string;
  horaPreferida: string;
  motivo: string;
  observacoes: string | null;
  dataContraproposta: string | null;
  horaInicioContraproposta: string | null;
  horaFimContraproposta: string | null;
  expiraEm: string | null;
  agendamentoNovoId: string | null;
  solicitadaEm: string;
  versao: number;
};
export type PortalCancelamento = {
  id: string;
  agendamentoId: string;
  veiculoId: string;
  numeroAgendamento: string;
  placa: string;
  servicosSolicitados: string | null;
  status: 'SOLICITADO' | 'CANCELADO' | 'RECUSADO';
  dataAgendamento: string;
  horaInicio: string;
  horaFim: string;
  observacao: string | null;
  solicitadoEm: string;
  resolvidoEm: string | null;
  versao: number;
};
export type PortalHistoricoRecepcoes = {
  placa: string | null;
  marca: string | null;
  modelo: string | null;
  recepcoes: Array<{ id: string; recebidaEm: string }>;
};
export type PortalHistoricoEntregas = {
  placa: string | null;
  marca: string | null;
  modelo: string | null;
  entregas: Array<{ id: string; entregueEm: string }>;
};
export type PortalVeiculoMidia = {
  id: string;
  nomeArquivo: string;
  tipoMime: 'image/png' | 'image/jpeg' | 'image/webp' | 'video/mp4';
  compartilhadaEm: string;
};

export type PortalDiagnostico = {
  id: string;
  ordemServico: string;
  placa: string | null;
  veiculo: string | null;
  sistema: string | null;
  componente: string | null;
  problema: string;
  orientacao: string | null;
  urgencia: string | null;
  impactoSeguranca: boolean | null;
  impactoDirigibilidade: boolean | null;
  diagnosticadoEm: string | null;
  publicadoEm: string;
};

export type PortalServicoAndamento = {
  ordemServico: string;
  placa: string | null;
  veiculo: string | null;
  etapa: 'AGUARDANDO_APROVACAO' | 'AGUARDANDO_PECAS' | 'EM_EXECUCAO' | 'PRONTO_RETIRADA';
  execucaoIniciadaEm: string | null;
  prontoRetiradaEm: string | null;
  previsaoEntrega: string | null;
};

export type PortalUltimoServico = {
  placa: string | null;
  veiculo: string | null;
  realizadoEm: string;
};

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

export type PortalComprovanteOrcamento = {
  recibo: string;
  numero: string;
  numeroRevisao: number;
  oficina: string;
  veiculo: string;
  placa: string | null;
  problemaRelatado: string | null;
  totalServicos: number;
  totalPecas: number;
  totalDesconto: number;
  valorTotal: number;
  resultado: 'APROVADO' | 'PARCIALMENTE_APROVADO' | 'RECUSADO';
  decididoEm: string;
  autorNome: string;
  autorEmail: string;
  snapshotSha256: string;
  payloadSha256: string;
  itens: Array<{
    id: string;
    tipo: 'SERVICO' | 'PECA';
    descricao: string;
    quantidade: number;
    valorUnitario: number;
    valorTotal: number;
    decisao: 'APROVADO' | 'RECUSADO';
    motivoRecusa: string | null;
  }>;
};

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

export function normalizePortalQuoteReceipt(value: unknown): PortalComprovanteOrcamento | null {
  const source = object(value);
  if (!source) return null;
  const recibo = nullableText(source.recibo, 36);
  const numero = nullableText(source.numero, 30);
  const numeroRevisao = nullableInteger(source.numeroRevisao);
  const oficina = nullableText(source.oficina, 255);
  const veiculo = nullableText(source.veiculo, 255);
  const placa = nullableText(source.placa, 12);
  const problemaRelatado = nullableText(source.problemaRelatado, 4000);
  const totalServicos = nullableAmount(source.totalServicos);
  const totalPecas = nullableAmount(source.totalPecas);
  const totalDesconto = nullableAmount(source.totalDesconto);
  const valorTotal = nullableAmount(source.valorTotal);
  const resultado = source.resultado;
  const decididoEm = nullableDate(source.decididoEm);
  const autorNome = nullableText(source.autorNome, 255);
  const autorEmail = nullableText(source.autorEmail, 254);
  const snapshotSha256 = nullableText(source.snapshotSha256, 64);
  const payloadSha256 = nullableText(source.payloadSha256, 64);
  if (!recibo || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(recibo) ||
      !numero || numeroRevisao === null || numeroRevisao === undefined || numeroRevisao < 1 || !oficina ||
      !veiculo || placa === undefined || problemaRelatado === undefined || totalServicos === null || totalServicos === undefined ||
      totalPecas === null || totalPecas === undefined || totalDesconto === null || totalDesconto === undefined ||
      valorTotal === null || valorTotal === undefined || !['APROVADO', 'PARCIALMENTE_APROVADO', 'RECUSADO'].includes(String(resultado)) ||
      !decididoEm || !autorNome || !autorEmail || !snapshotSha256 || !/^[0-9a-f]{64}$/.test(snapshotSha256) ||
      !payloadSha256 || !/^[0-9a-f]{64}$/.test(payloadSha256) || !Array.isArray(source.itens) || source.itens.length === 0) return null;

  const itens: PortalComprovanteOrcamento['itens'] = [];
  for (const raw of source.itens) {
    const item = object(raw);
    if (!item) return null;
    const id = nullableText(item.id, 19);
    const tipo = item.tipo;
    const descricao = nullableText(item.descricao, 500);
    const quantidade = nullableAmount(item.quantidade);
    const valorUnitario = nullableAmount(item.valorUnitario);
    const valorTotalItem = nullableAmount(item.valorTotal);
    const decisao = item.decisao;
    const motivoRecusa = nullableText(item.motivoRecusa, 1000);
    if (!id || !validId(id) || !['SERVICO', 'PECA'].includes(String(tipo)) || !descricao ||
        quantidade === null || quantidade === undefined || valorUnitario === null || valorUnitario === undefined ||
        valorTotalItem === null || valorTotalItem === undefined || !['APROVADO', 'RECUSADO'].includes(String(decisao)) ||
        motivoRecusa === undefined) return null;
    itens.push({ id, tipo: tipo as 'SERVICO' | 'PECA', descricao, quantidade, valorUnitario,
      valorTotal: valorTotalItem, decisao: decisao as 'APROVADO' | 'RECUSADO', motivoRecusa });
  }
  return { recibo, numero, numeroRevisao, oficina, veiculo, placa, problemaRelatado, totalServicos,
    totalPecas, totalDesconto, valorTotal, resultado: resultado as PortalComprovanteOrcamento['resultado'],
    decididoEm, autorNome, autorEmail, snapshotSha256, payloadSha256, itens };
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
    const proximaRevisaoKm = nullableInteger(item.proximaRevisaoKm);
    const proximaRevisaoData = nullableText(item.proximaRevisaoData, 10);
    if (!id || !validId(id) || marca === undefined || modelo === undefined || versao === undefined ||
        placa === undefined || anoFabricacao === undefined || anoModelo === undefined ||
        imagemDocumentoId === undefined || (imagemDocumentoId !== null && !validId(imagemDocumentoId)) ||
        quilometragem === undefined || quilometragemRegistradaEm === undefined ||
        proximaRevisaoKm === undefined || proximaRevisaoData === undefined ||
        (proximaRevisaoData !== null && !dataIsoValida(proximaRevisaoData))) return null;

    items.push({
      id, marca, modelo, versao, placa, anoFabricacao, anoModelo, imagemDocumentoId,
      quilometragem, quilometragemRegistradaEm, proximaRevisaoKm, proximaRevisaoData,
    });
  }
  return { items, page: source.page, size: source.size, total: source.total };
}

export function normalizePortalPedidoAgendamento(value: unknown): PortalPedidoAgendamento | null {
  const item = object(value);
  if (!item) return null;
  const id = nullableText(item.id, 19);
  const veiculoId = nullableText(item.veiculoId, 19);
  const dataPreferida = nullableText(item.dataPreferida, 10);
  const periodoPreferido = item.periodoPreferido;
  const servicoDesejado = nullableText(item.servicoDesejado, 500);
  const observacoes = nullableText(item.observacoes, 2000);
  const status = item.status;
  const solicitadaEm = nullableText(item.solicitadaEm, 40);
  const repetida = item.repetida;
  const dataAgendamento = nullableText(item.dataAgendamento, 10);
  const horaInicio = nullableText(item.horaInicio, 8);
  const horaFim = nullableText(item.horaFim, 8);
  const dataContraproposta = nullableText(item.dataContraproposta, 10);
  const horaInicioContraproposta = nullableText(item.horaInicioContraproposta, 8);
  const horaFimContraproposta = nullableText(item.horaFimContraproposta, 8);
  const expiraEm = nullableText(item.expiraEm, 40);
  const versao = item.versao;
  const temAgendamento = dataAgendamento !== null && horaInicio !== null && horaFim !== null;
  const temContraproposta = dataContraproposta !== null && horaInicioContraproposta !== null && horaFimContraproposta !== null;
  if (!id || !validId(id) || !veiculoId || !validId(veiculoId) || !dataPreferida ||
      !/^\d{4}-\d{2}-\d{2}$/.test(dataPreferida) ||
      !['MANHA', 'TARDE', 'NOITE', 'QUALQUER'].includes(String(periodoPreferido)) ||
      !servicoDesejado || !servicoDesejado.trim() || observacoes === undefined ||
      !['AGUARDANDO', 'NOTIFICADO', 'CONTRAPROPOSTO', 'AGENDADO', 'CONCLUIDO', 'NAO_COMPARECEU', 'CANCELADO', 'RECUSADO', 'EXPIRADO'].includes(String(status)) ||
      !solicitadaEm || !Number.isFinite(Date.parse(solicitadaEm)) || typeof repetida !== 'boolean' ||
      !Number.isSafeInteger(versao) || (versao as number) < 0 ||
      dataAgendamento === undefined || horaInicio === undefined || horaFim === undefined ||
      (temAgendamento && (!/^\d{4}-\d{2}-\d{2}$/.test(dataAgendamento) ||
        !/^\d{2}:\d{2}(:\d{2})?$/.test(horaInicio) || !/^\d{2}:\d{2}(:\d{2})?$/.test(horaFim))) ||
      ((!temAgendamento) && (dataAgendamento !== null || horaInicio !== null || horaFim !== null)) ||
      dataContraproposta === undefined || horaInicioContraproposta === undefined || horaFimContraproposta === undefined ||
      expiraEm === undefined || (expiraEm !== null && !Number.isFinite(Date.parse(expiraEm))) ||
      (temContraproposta && (!/^\d{4}-\d{2}-\d{2}$/.test(dataContraproposta) ||
        !/^\d{2}:\d{2}(:\d{2})?$/.test(horaInicioContraproposta) || !/^\d{2}:\d{2}(:\d{2})?$/.test(horaFimContraproposta))) ||
      (!temContraproposta && (dataContraproposta !== null || horaInicioContraproposta !== null || horaFimContraproposta !== null)) ||
      (status === 'CONTRAPROPOSTO' && !temContraproposta)) return null;
  return { id, veiculoId, dataPreferida, periodoPreferido: periodoPreferido as PortalPedidoAgendamento['periodoPreferido'],
    servicoDesejado, observacoes, status: status as PortalPedidoAgendamento['status'], solicitadaEm, repetida,
    dataAgendamento, horaInicio, horaFim, dataContraproposta, horaInicioContraproposta,
    horaFimContraproposta, expiraEm, versao: versao as number };
}

export function normalizePortalPedidosAgendamento(value: unknown): PortalPedidoAgendamento[] | null {
  if (!Array.isArray(value) || value.length > 100) return null;
  const pedidos: PortalPedidoAgendamento[] = [];
  for (const item of value) {
    const pedido = normalizePortalPedidoAgendamento(item);
    if (!pedido) return null;
    pedidos.push(pedido);
  }
  return pedidos;
}

function dataIsoValida(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function horaValida(value: unknown): value is string {
  return typeof value === 'string' && /^\d{2}:\d{2}(:\d{2})?$/.test(value) &&
    Number(value.slice(0, 2)) < 24 && Number(value.slice(3, 5)) < 60 &&
    (value.length < 8 || Number(value.slice(6, 8)) < 60);
}

function normalizarCompromissoPortal(value: unknown): PortalAgendamentoCompromisso | null {
  const item = object(value);
  if (!item) return null;
  const id = nullableText(item.id, 19);
  const numeroAgendamento = nullableText(item.numeroAgendamento, 30);
  const veiculoId = nullableText(item.veiculoId, 19);
  const placa = nullableText(item.placa, 12);
  const dataAgendamento = item.dataAgendamento;
  const horaInicio = item.horaInicio;
  const horaFim = item.horaFim;
  const status = item.status;
  const servicosSolicitados = nullableText(item.servicosSolicitados, 4000);
  if (!id || !validId(id) || !numeroAgendamento || !veiculoId || !validId(veiculoId) ||
      !placa || !dataIsoValida(dataAgendamento) || !horaValida(horaInicio) || !horaValida(horaFim) ||
      !['AGENDADO', 'CONFIRMADO'].includes(String(status)) || servicosSolicitados === undefined ||
      typeof item.reagendamentoEmAberto !== 'boolean') return null;
  return { id, numeroAgendamento, veiculoId, placa, dataAgendamento, horaInicio, horaFim,
    status: status as PortalAgendamentoCompromisso['status'], servicosSolicitados,
    reagendamentoEmAberto: item.reagendamentoEmAberto };
}

export function normalizePortalCompromissos(value: unknown): PortalAgendamentoCompromisso[] | null {
  if (!Array.isArray(value) || value.length > 100) return null;
  const items: PortalAgendamentoCompromisso[] = [];
  for (const raw of value) {
    const compromisso = normalizarCompromissoPortal(raw);
    if (!compromisso) return null;
    items.push(compromisso);
  }
  return items;
}

function normalizarAgendamentoHistoricoPortal(value: unknown): PortalAgendamentoHistorico | null {
  const item = object(value);
  if (!item) return null;
  const id = nullableText(item.id, 19);
  const numeroAgendamento = nullableText(item.numeroAgendamento, 30);
  const veiculoId = nullableText(item.veiculoId, 19);
  const placa = nullableText(item.placa, 12);
  const dataAgendamento = item.dataAgendamento;
  const horaInicio = item.horaInicio;
  const horaFim = item.horaFim;
  const status = item.status;
  const servicosSolicitados = nullableText(item.servicosSolicitados, 4000);
  if (!id || !validId(id) || !numeroAgendamento || !veiculoId || !validId(veiculoId) || !placa ||
      !dataIsoValida(dataAgendamento) || !horaValida(horaInicio) || !horaValida(horaFim) ||
      !['CONCLUIDO', 'NAO_COMPARECEU'].includes(String(status)) || servicosSolicitados === undefined) return null;
  return { id, numeroAgendamento, veiculoId, placa, dataAgendamento, horaInicio, horaFim,
    status: status as PortalAgendamentoHistorico['status'], servicosSolicitados };
}

export function normalizePortalHistoricoAgendamentos(value: unknown): PortalAgendamentoHistorico[] | null {
  if (!Array.isArray(value) || value.length > 100) return null;
  const items: PortalAgendamentoHistorico[] = [];
  for (const raw of value) {
    const agendamento = normalizarAgendamentoHistoricoPortal(raw);
    if (!agendamento) return null;
    items.push(agendamento);
  }
  return items;
}

function normalizarReagendamentoPortal(value: unknown): PortalReagendamento | null {
  const item = object(value);
  if (!item) return null;
  const id = nullableText(item.id, 19);
  const agendamentoOriginalId = nullableText(item.agendamentoOriginalId, 19);
  const veiculoId = nullableText(item.veiculoId, 19);
  const status = item.status;
  const dataOriginal = item.dataOriginal;
  const horaOriginal = item.horaOriginal;
  const horaFimOriginal = item.horaFimOriginal;
  const dataPreferida = item.dataPreferida;
  const horaPreferida = item.horaPreferida;
  const motivo = nullableText(item.motivo, 1000);
  const observacoes = nullableText(item.observacoes, 2000);
  const dataContraproposta = item.dataContraproposta === null ? null : item.dataContraproposta;
  const horaInicioContraproposta = item.horaInicioContraproposta === null ? null : item.horaInicioContraproposta;
  const horaFimContraproposta = item.horaFimContraproposta === null ? null : item.horaFimContraproposta;
  const expiraEm = nullableText(item.expiraEm, 40);
  const agendamentoNovoId = nullableText(item.agendamentoNovoId, 19);
  const solicitadaEm = nullableText(item.solicitadaEm, 40);
  const versao = item.versao;
  const temContraproposta = dataContraproposta !== null && horaInicioContraproposta !== null && horaFimContraproposta !== null;
  if (!id || !validId(id) || !agendamentoOriginalId || !validId(agendamentoOriginalId) ||
      !veiculoId || !validId(veiculoId) || !['SOLICITADO', 'CONTRAPROPOSTO', 'AGENDADO', 'RECUSADO'].includes(String(status)) ||
      !dataIsoValida(dataOriginal) || !horaValida(horaOriginal) || !horaValida(horaFimOriginal) ||
      !dataIsoValida(dataPreferida) || !horaValida(horaPreferida) || !motivo || observacoes === undefined ||
      (dataContraproposta !== null && !dataIsoValida(dataContraproposta)) ||
      (horaInicioContraproposta !== null && !horaValida(horaInicioContraproposta)) ||
      (horaFimContraproposta !== null && !horaValida(horaFimContraproposta)) ||
      (!temContraproposta && (dataContraproposta !== null || horaInicioContraproposta !== null || horaFimContraproposta !== null)) ||
      (status === 'CONTRAPROPOSTO' && (!temContraproposta || !expiraEm || !Number.isFinite(Date.parse(expiraEm))) ) ||
      expiraEm === undefined || agendamentoNovoId === undefined ||
      (expiraEm !== null && !Number.isFinite(Date.parse(expiraEm))) ||
      (agendamentoNovoId !== null && !validId(agendamentoNovoId)) ||
      (status === 'AGENDADO' && !agendamentoNovoId) ||
      !solicitadaEm || !Number.isFinite(Date.parse(solicitadaEm)) ||
      !Number.isSafeInteger(versao) || (versao as number) < 0) return null;
  return { id, agendamentoOriginalId, veiculoId, status: status as PortalReagendamento['status'],
    dataOriginal, horaOriginal, horaFimOriginal, dataPreferida, horaPreferida, motivo, observacoes,
    dataContraproposta: dataContraproposta as string | null,
    horaInicioContraproposta: horaInicioContraproposta as string | null,
    horaFimContraproposta: horaFimContraproposta as string | null,
    expiraEm, agendamentoNovoId, solicitadaEm, versao: versao as number };
}

export function normalizePortalReagendamentos(value: unknown): PortalReagendamento[] | null {
  if (!Array.isArray(value) || value.length > 100) return null;
  const items: PortalReagendamento[] = [];
  for (const raw of value) {
    const item = normalizarReagendamentoPortal(raw);
    if (!item) return null;
    items.push(item);
  }
  return items;
}

function normalizarCancelamentoPortal(value: unknown): PortalCancelamento | null {
  const item = object(value);
  if (!item) return null;
  const id = nullableText(item.id, 19);
  const agendamentoId = nullableText(item.agendamentoId, 19);
  const veiculoId = nullableText(item.veiculoId, 19);
  const numeroAgendamento = nullableText(item.numeroAgendamento, 30);
  const placa = nullableText(item.placa, 12);
  const servicosSolicitados = nullableText(item.servicosSolicitados, 4000);
  const observacao = nullableText(item.observacao, 1000);
  const status = item.status;
  const solicitadoEm = nullableText(item.solicitadoEm, 40);
  const resolvidoEm = nullableText(item.resolvidoEm, 40);
  const versao = item.versao;
  if (!id || !validId(id) || !agendamentoId || !validId(agendamentoId) || !veiculoId || !validId(veiculoId) ||
      !numeroAgendamento || !placa || servicosSolicitados === undefined || observacao === undefined ||
      !['SOLICITADO', 'CANCELADO', 'RECUSADO'].includes(String(status)) ||
      !dataIsoValida(item.dataAgendamento) || !horaValida(item.horaInicio) || !horaValida(item.horaFim) ||
      !solicitadoEm || !Number.isFinite(Date.parse(solicitadoEm)) || resolvidoEm === undefined ||
      (resolvidoEm !== null && !Number.isFinite(Date.parse(resolvidoEm))) ||
      (status === 'SOLICITADO' && resolvidoEm !== null) ||
      (status !== 'SOLICITADO' && !resolvidoEm) || !Number.isSafeInteger(versao) || (versao as number) < 0) return null;
  return { id, agendamentoId, veiculoId, numeroAgendamento, placa, servicosSolicitados,
    status: status as PortalCancelamento['status'], dataAgendamento: item.dataAgendamento,
    horaInicio: item.horaInicio, horaFim: item.horaFim, observacao, solicitadoEm, resolvidoEm,
    versao: versao as number };
}

export function normalizePortalCancelamentos(value: unknown): PortalCancelamento[] | null {
  if (!Array.isArray(value) || value.length > 100) return null;
  const items: PortalCancelamento[] = [];
  for (const raw of value) {
    const item = normalizarCancelamentoPortal(raw);
    if (!item) return null;
    items.push(item);
  }
  return items;
}

export function normalizePortalRecepcoes(value: unknown): PortalHistoricoRecepcoes | null {
  const source = object(value);
  if (!source || !Array.isArray(source.recepcoes) || source.recepcoes.length > 100) return null;
  const placa = nullableText(source.placa, 12);
  const marca = nullableText(source.marca, 255);
  const modelo = nullableText(source.modelo, 255);
  if (placa === undefined || marca === undefined || modelo === undefined) return null;
  const recepcoes: Array<{ id: string; recebidaEm: string }> = [];
  for (const raw of source.recepcoes) {
    const item = object(raw);
    const id = item ? nullableText(item.id, 19) : undefined;
    const recebidaEm = item ? nullableText(item.recebidaEm, 40) : undefined;
    if (!id || !validId(id) || typeof recebidaEm !== 'string' || recebidaEm.trim() === '' ||
        !Number.isFinite(Date.parse(recebidaEm))) return null;
    recepcoes.push({ id, recebidaEm });
  }
  return { placa, marca, modelo, recepcoes };
}

export function normalizePortalEntregas(value: unknown): PortalHistoricoEntregas | null {
  const source = object(value);
  if (!source || !Array.isArray(source.entregas) || source.entregas.length > 100) return null;
  const placa = nullableText(source.placa, 12);
  const marca = nullableText(source.marca, 255);
  const modelo = nullableText(source.modelo, 255);
  if (placa === undefined || marca === undefined || modelo === undefined) return null;
  const entregas: Array<{ id: string; entregueEm: string }> = [];
  for (const raw of source.entregas) {
    const item = object(raw);
    const id = item ? nullableText(item.id, 19) : undefined;
    const entregueEm = item ? nullableText(item.entregueEm, 40) : undefined;
    if (!id || !validId(id) || typeof entregueEm !== 'string' || entregueEm.trim() === '' ||
        !Number.isFinite(Date.parse(entregueEm))) return null;
    entregas.push({ id, entregueEm });
  }
  return { placa, marca, modelo, entregas };
}

export function normalizePortalMidias(value: unknown): PortalVeiculoMidia[] | null {
  if (!Array.isArray(value) || value.length > 100) return null;
  const permitidos = new Set(['image/png', 'image/jpeg', 'image/webp', 'video/mp4']);
  const midias: PortalVeiculoMidia[] = [];
  for (const raw of value) {
    const item = object(raw);
    const id = item ? nullableText(item.id, 19) : undefined;
    const nomeArquivo = item ? nullableText(item.nomeArquivo, 255) : undefined;
    const tipoMime = item ? nullableText(item.tipoMime, 40) : undefined;
    const compartilhadaEm = item ? nullableText(item.compartilhadaEm, 40) : undefined;
    if (!id || !validId(id) || !nomeArquivo || !tipoMime || !permitidos.has(tipoMime) ||
        !compartilhadaEm || !Number.isFinite(Date.parse(compartilhadaEm))) return null;
    midias.push({ id, nomeArquivo, tipoMime: tipoMime as PortalVeiculoMidia['tipoMime'], compartilhadaEm });
  }
  return midias;
}

export function normalizePortalDiagnosticos(value: unknown): PortalDiagnostico[] | null {
  if (!Array.isArray(value) || value.length > 100) return null;
  const diagnosticos: PortalDiagnostico[] = [];
  for (const raw of value) {
    const item = object(raw);
    if (!item) return null;
    const id = nullableText(item.id, 19);
    const ordemServico = nullableText(item.ordemServico, 30);
    const placa = nullableText(item.placa, 12);
    const veiculo = nullableText(item.veiculo, 255);
    const sistema = nullableText(item.sistema, 30);
    const componente = nullableText(item.componente, 255);
    const problema = nullableText(item.problema, 4000);
    const orientacao = nullableText(item.orientacao, 4000);
    const urgencia = nullableText(item.urgencia, 20);
    const diagnosticadoEm = nullableDate(item.diagnosticadoEm);
    const publicadoEm = nullableDate(item.publicadoEm);
    const impactoSeguranca = item.impactoSeguranca;
    const impactoDirigibilidade = item.impactoDirigibilidade;
    if (!id || !validId(id) || !ordemServico || !problema || !publicadoEm ||
        placa === undefined || veiculo === undefined || sistema === undefined || componente === undefined ||
        orientacao === undefined || urgencia === undefined || diagnosticadoEm === undefined ||
        (impactoSeguranca !== null && typeof impactoSeguranca !== 'boolean') ||
        (impactoDirigibilidade !== null && typeof impactoDirigibilidade !== 'boolean')) return null;
    diagnosticos.push({ id, ordemServico, placa, veiculo, sistema, componente, problema, orientacao, urgencia,
      impactoSeguranca: impactoSeguranca as boolean | null,
      impactoDirigibilidade: impactoDirigibilidade as boolean | null, diagnosticadoEm, publicadoEm });
  }
  return diagnosticos;
}

export function normalizePortalServicosAndamentos(value: unknown): PortalServicoAndamento[] | null {
  if (!Array.isArray(value) || value.length > 100) return null;
  const andamentos: PortalServicoAndamento[] = [];
  for (const raw of value) {
    const item = object(raw);
    if (!item) return null;
    const ordemServico = nullableText(item.ordemServico, 30);
    const placa = nullableText(item.placa, 12);
    const veiculo = nullableText(item.veiculo, 255);
    const etapa = item.etapa;
    const execucaoIniciadaEm = nullableText(item.execucaoIniciadaEm, 40);
    const prontoRetiradaEm = nullableText(item.prontoRetiradaEm, 40);
    const previsaoEntrega = nullableText(item.previsaoEntrega, 40);
    const dataLocalValida = (data: string | null) => data === null ||
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(data);
    if (!ordemServico || placa === undefined || veiculo === undefined ||
        execucaoIniciadaEm === undefined || prontoRetiradaEm === undefined || previsaoEntrega === undefined ||
        (previsaoEntrega !== null && !dataLocalValida(previsaoEntrega)) ||
        !['AGUARDANDO_APROVACAO', 'AGUARDANDO_PECAS', 'EM_EXECUCAO', 'PRONTO_RETIRADA'].includes(String(etapa)) ||
        (etapa === 'EM_EXECUCAO' && (!execucaoIniciadaEm ||
          !dataLocalValida(execucaoIniciadaEm))) ||
        (etapa !== 'EM_EXECUCAO' && execucaoIniciadaEm !== null) ||
        (etapa === 'PRONTO_RETIRADA' && (!prontoRetiradaEm || !dataLocalValida(prontoRetiradaEm))) ||
        (etapa !== 'PRONTO_RETIRADA' && prontoRetiradaEm !== null)) return null;
    andamentos.push({ ordemServico, placa, veiculo,
      etapa: etapa as PortalServicoAndamento['etapa'], execucaoIniciadaEm, prontoRetiradaEm, previsaoEntrega });
  }
  return andamentos;
}

export function normalizePortalUltimoServico(value: unknown): PortalUltimoServico | null | undefined {
  if (value === null) return null;
  const item = object(value);
  if (!item) return undefined;
  const placa = nullableText(item.placa, 12);
  const veiculo = nullableText(item.veiculo, 255);
  const realizadoEm = nullableText(item.realizadoEm, 40);
  if (placa === undefined || veiculo === undefined || !realizadoEm ||
      !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/.test(realizadoEm) ||
      !Number.isFinite(Date.parse(realizadoEm))) return undefined;
  return { placa, veiculo, realizadoEm };
}

export function normalizePortalDocumentosPage(value: unknown): PortalDocumentosPagina | null {
  const source = object(value);
  if (!source || !Array.isArray(source.items) || source.items.length > 50 ||
      !Number.isSafeInteger(source.page) || (source.page as number) < 0 ||
      !Number.isSafeInteger(source.size) || (source.size as number) < 1 || (source.size as number) > 50 ||
      !Number.isSafeInteger(source.total) || (source.total as number) < 0) return null;
  const tipos = new Set<PortalDocumentoTipo>([
    'ORCAMENTO_PUBLICADO', 'COMPROVANTE_APROVACAO', 'COMPROVANTE_ENTRADA', 'COMPROVANTE_ENTREGA',
    'COMPROVANTE_PAGAMENTO',
  ]);
  const items: PortalDocumento[] = [];
  for (const raw of source.items) {
    const item = object(raw);
    if (!item) return null;
    const id = nullableText(item.id, 80);
    const tipo = item.tipo;
    const nome = nullableText(item.nome, 120);
    const numero = nullableText(item.numero, 80);
    const veiculoId = nullableText(item.veiculoId, 19);
    const veiculo = nullableText(item.veiculo, 255);
    const placa = nullableText(item.placa, 12);
    const disponibilizadoEm = nullableText(item.disponibilizadoEm, 40);
    const formato = item.formato;
    const recursoValido = typeof id === 'string' && (
      /^A-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id) ||
      /^V-[1-9]\d{0,18}$/.test(id) ||
      /^P-[1-9]\d{0,18}$/.test(id) ||
      /^[RE]-[1-9]\d{0,18}-[1-9]\d{0,18}$/.test(id));
    const payment = typeof id === 'string' && /^P-[1-9]\d{0,18}$/.test(id);
    const vehicleValid = payment
      ? veiculoId !== undefined && (veiculoId === null || validId(veiculoId))
      : typeof veiculoId === 'string' && validId(veiculoId);
    if (!recursoValido || typeof tipo !== 'string' || !tipos.has(tipo as PortalDocumentoTipo) ||
        !nome || numero === undefined || !vehicleValid ||
        veiculo === undefined || placa === undefined || !disponibilizadoEm ||
        (payment !== (tipo === 'COMPROVANTE_PAGAMENTO')) ||
        !Number.isFinite(Date.parse(disponibilizadoEm)) || formato !== 'PDF') return null;
    items.push({ id, tipo: tipo as PortalDocumentoTipo, nome, numero, veiculoId: veiculoId as string | null, veiculo,
      placa, disponibilizadoEm, formato: 'PDF' });
  }
  return { items, page: source.page as number, size: source.size as number, total: source.total as number };
}
