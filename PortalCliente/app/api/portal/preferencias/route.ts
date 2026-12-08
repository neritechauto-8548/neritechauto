import { NextRequest } from 'next/server';
import { json, portalCredential, requestBackend, safePortalError, sameOrigin } from '@/lib/server';

function statusSeguro(status: number) {
  return [400, 401, 403, 404, 409, 422, 429].includes(status) ? status : 503;
}

export async function GET() {
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre novamente para consultar suas preferências.' }, 401);

  const response = await requestBackend('/v1/portal/preferencias', { token: credential });
  if (response.status !== 200) {
    const status = statusSeguro(response.status);
    return json({ message: safePortalError(status) }, status);
  }
  return json(response.data);
}

export async function PATCH(req: NextRequest) {
  if (!sameOrigin(req)) return json({ message: 'Requisição não autorizada.' }, 403);
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre novamente para alterar suas preferências.' }, 401);

  const body = await req.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return json({ message: 'Confira as preferências informadas.' }, 422);
  }
  const response = await requestBackend('/v1/portal/preferencias', {
    method: 'PATCH', token: credential, body,
  });
  if (response.status !== 200) {
    const status = statusSeguro(response.status);
    return json({ message: safePortalError(status) }, status);
  }
  return json(response.data);
}
