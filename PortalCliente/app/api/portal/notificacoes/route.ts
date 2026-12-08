import { NextRequest } from 'next/server';
import { clearPortalSession, json, portalCredential, requestBackend, safePortalError, validId } from '@/lib/server';
import { normalizePortalNotificationsPage } from '@/lib/portal-notification-contract';

function integerParam(value: string | null, fallback: number, minimum: number, maximum: number): number | null {
  if (value === null) return fallback;
  if (!/^\d{1,10}$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= minimum && parsed <= maximum ? parsed : null;
}

function statusSeguro(status: number) {
  return [400, 401, 403, 404, 409, 422, 429].includes(status) ? status : 503;
}

export async function GET(req: NextRequest) {
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para consultar suas notificações.' }, 401);

  const vinculoId = req.headers.get('X-Portal-Vinculo');
  if (!vinculoId) return json({ message: 'Selecione uma oficina para consultar suas notificações.' }, 400);
  if (!validId(vinculoId)) return json({ message: 'Vínculo inválido.' }, 400);

  const page = integerParam(req.nextUrl.searchParams.get('page'), 0, 0, 2_147_483_647);
  const size = integerParam(req.nextUrl.searchParams.get('size'), 20, 1, 50);
  const lidaParam = req.nextUrl.searchParams.get('lida');
  if (page === null || size === null || (lidaParam !== null && lidaParam !== 'true' && lidaParam !== 'false')) {
    return json({ message: 'Confira os filtros informados.' }, 400);
  }

  const query = new URLSearchParams({ page: String(page), size: String(size) });
  if (lidaParam !== null) query.set('lida', lidaParam);
  const response = await requestBackend(`/v1/portal/notificacoes?${query.toString()}`, {
    token: credential, vinculoId,
  });
  if (response.status !== 200) {
    const status = statusSeguro(response.status);
    const result = json({ message: safePortalError(status) }, status);
    return response.status === 401 ? clearPortalSession(result) : result;
  }
  const pagina = normalizePortalNotificationsPage(response.data);
  if (!pagina) return json({ message: 'A API retornou uma lista de notificações inválida.' }, 502);
  return json(pagina);
}
