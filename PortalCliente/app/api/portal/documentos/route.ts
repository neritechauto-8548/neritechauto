import { NextRequest } from 'next/server';
import { clearPortalSession, json, portalCredential, requestBackend, safePortalError, validId } from '@/lib/server';
import { normalizePortalDocumentosPage, type PortalDocumentoTipo } from '@/lib/portal-contract';

const tipos: PortalDocumentoTipo[] = [
  'ORCAMENTO_PUBLICADO', 'COMPROVANTE_APROVACAO', 'COMPROVANTE_ENTRADA', 'COMPROVANTE_ENTREGA',
  'COMPROVANTE_PAGAMENTO',
];

function integerParam(value: string | null, fallback: number, minimum: number, maximum: number): number | null {
  if (value === null) return fallback;
  if (!/^\d{1,10}$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= minimum && parsed <= maximum ? parsed : null;
}

function validDate(value: string | null): value is string | null {
  if (value === null || value === '') return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export async function GET(req: NextRequest) {
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para consultar seus documentos.' }, 401);

  const vinculoId = req.headers.get('X-Portal-Vinculo');
  if (!vinculoId) return json({ message: 'Selecione uma oficina para consultar seus documentos.' }, 400);
  if (!validId(vinculoId)) return json({ message: 'Vínculo inválido.' }, 400);

  const params = req.nextUrl.searchParams;
  const page = integerParam(params.get('page'), 0, 0, 2_147_483_647);
  const size = integerParam(params.get('size'), 20, 1, 50);
  const veiculoId = params.get('veiculoId')?.trim() ?? '';
  const tipo = params.get('tipo')?.trim().toUpperCase() ?? '';
  const dataDe = params.get('dataDe')?.trim() ?? '';
  const dataAte = params.get('dataAte')?.trim() ?? '';
  const q = params.get('q')?.trim() ?? '';
  if (page === null || size === null || (veiculoId && !validId(veiculoId)) ||
      (tipo && !tipos.includes(tipo as PortalDocumentoTipo)) ||
      !validDate(dataDe || null) || !validDate(dataAte || null) ||
      (dataDe && dataAte && dataDe > dataAte) || q.length > 100) {
    return json({ message: 'Confira os filtros informados.' }, 400);
  }

  const query = new URLSearchParams({ page: String(page), size: String(size) });
  if (veiculoId) query.set('veiculoId', veiculoId);
  if (tipo) query.set('tipo', tipo);
  if (dataDe) query.set('dataDe', dataDe);
  if (dataAte) query.set('dataAte', dataAte);
  if (q) query.set('q', q);
  const response = await requestBackend(`/v1/portal/documentos?${query.toString()}`, { token: credential, vinculoId });
  if (response.status !== 200) {
    const result = json({ message: safePortalError(response.status) }, response.status);
    return response.status === 401 ? clearPortalSession(result) : result;
  }
  const documents = normalizePortalDocumentosPage(response.data);
  if (!documents) return json({ message: 'A API retornou uma lista de documentos inválida.' }, 502);
  return json(documents);
}
