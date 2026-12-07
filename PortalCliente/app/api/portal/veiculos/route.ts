import { NextRequest } from 'next/server';
import { clearPortalSession, json, portalCredential, requestBackend, safePortalError, validId } from '@/lib/server';
import { normalizePortalVehicles } from '@/lib/portal-contract';

function integerParam(value: string | null, fallback: number, minimum: number, maximum: number): number | null {
  if (value === null) return fallback;
  if (!/^\d{1,10}$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= minimum && parsed <= maximum ? parsed : null;
}

export async function GET(req: NextRequest) {
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para consultar seus veículos.' }, 401);

  const vinculoId = req.headers.get('X-Portal-Vinculo');
  if (!vinculoId) return json({ message: 'Selecione uma oficina para consultar seus veículos.' }, 400);
  if (!validId(vinculoId)) return json({ message: 'Vínculo inválido.' }, 400);

  const page = integerParam(req.nextUrl.searchParams.get('page'), 0, 0, 2_147_483_647);
  const size = integerParam(req.nextUrl.searchParams.get('size'), 20, 1, 100);
  const busca = req.nextUrl.searchParams.get('busca')?.trim() ?? '';
  if (page === null || size === null || busca.length > 100) {
    return json({ message: 'Confira os filtros informados.' }, 400);
  }

  const query = new URLSearchParams({ page: String(page), size: String(size) });
  if (busca) query.set('busca', busca);
  const response = await requestBackend(`/v1/portal/veiculos?${query.toString()}`, {
    token: credential,
    vinculoId,
  });
  if (response.status !== 200) {
    const result = json({ message: safePortalError(response.status) }, response.status);
    return response.status === 401 ? clearPortalSession(result) : result;
  }

  const vehicles = normalizePortalVehicles(response.data);
  if (!vehicles) return json({ message: 'A API retornou uma lista de veículos inválida.' }, 502);
  return json(vehicles);
}
