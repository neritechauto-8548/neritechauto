import { NextRequest } from 'next/server';
import { clearPortalSession, json, portalCredential, requestBackend, safePortalError, validId } from '@/lib/server';
import { normalizePortalQuotesPage } from '@/lib/portal-contract';

function integerParam(value: string | null, fallback: number, minimum: number, maximum: number): number | null {
  if (value === null) return fallback;
  if (!/^\d{1,10}$/.test(value)) return null;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= minimum && parsed <= maximum ? parsed : null;
}

export async function GET(req: NextRequest) {
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para consultar seus orçamentos.' }, 401);

  const vinculoId = req.headers.get('X-Portal-Vinculo');
  if (!vinculoId) return json({ message: 'Selecione uma oficina para consultar seus orçamentos.' }, 400);
  if (!validId(vinculoId)) return json({ message: 'Vínculo inválido.' }, 400);

  const page = integerParam(req.nextUrl.searchParams.get('page'), 0, 0, 2_147_483_647);
  const size = integerParam(req.nextUrl.searchParams.get('size'), 20, 1, 50);
  if (page === null || size === null) return json({ message: 'Confira os filtros informados.' }, 400);

  const query = new URLSearchParams({ page: String(page), size: String(size) });
  const response = await requestBackend(`/v1/portal/orcamentos?${query.toString()}`, { token: credential, vinculoId });
  if (response.status !== 200) {
    const result = json({ message: safePortalError(response.status) }, response.status);
    return response.status === 401 ? clearPortalSession(result) : result;
  }
  const quotes = normalizePortalQuotesPage(response.data);
  if (!quotes) return json({ message: 'A API retornou uma lista de orçamentos inválida.' }, 502);
  return json(quotes);
}
