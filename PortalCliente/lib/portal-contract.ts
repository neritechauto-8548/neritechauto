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
