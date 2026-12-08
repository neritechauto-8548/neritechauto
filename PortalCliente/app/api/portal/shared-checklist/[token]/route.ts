import { NextRequest, NextResponse } from 'next/server';
import { json, requestBackend, safeError, sameOrigin, tokenEndpoint } from '@/lib/server';

type RouteContext = { params: Promise<{ token: string }> };

export async function GET(_request: NextRequest, context: RouteContext) {
  const { token } = await context.params;
  const path = tokenEndpoint('PORTAL_SHARED_CHECKLIST_ENDPOINT', token);
  if (!path) return json({ message: 'Link de compartilhamento indisponível.' }, 404);
  const result = await requestBackend(path, { method: 'GET' });
  if (result.status < 200 || result.status >= 300) return json({ message: safeError(result.status) }, result.status || 503);
  const backendBody = result.data;
  const payload = backendBody && typeof backendBody === 'object' && 'data' in backendBody
    ? (backendBody as { data?: unknown }).data
    : backendBody;
  if (!payload || typeof payload !== 'object' || !('inspecao' in payload) || !Array.isArray((payload as { itens?: unknown }).itens)) {
    return json({ message: 'A oficina retornou dados inválidos para este checklist.' }, 502);
  }
  return NextResponse.json(payload, { headers: { 'Cache-Control': 'no-store, private', 'X-Content-Type-Options': 'nosniff' } });
}

export async function POST(request: NextRequest, context: RouteContext) {
  if (!sameOrigin(request)) return json({ message: 'Origem inválida.' }, 403);
  const { token } = await context.params;
  const basePath = tokenEndpoint('PORTAL_SHARED_CHECKLIST_REPLY_ENDPOINT', token);
  if (!basePath) return json({ message: 'Link de compartilhamento indisponível.' }, 404);
  let payload: { resposta?: string; assinatura?: string };
  try { payload = await request.json(); } catch { return json({ message: 'Formato de resposta inválido.' }, 400); }
  const resposta = payload?.resposta;
  const assinatura = payload?.assinatura;
  if (!['APROVADO', 'RECUSADO'].includes(String(resposta)) || (assinatura !== undefined && (typeof assinatura !== 'string' || assinatura.length > 2_000_000))) {
    return json({ message: 'Escolha autorizar ou recusar.' }, 400);
  }
  const result = await requestBackend(basePath, { method: 'POST', body: { resposta, assinatura } });
  if (result.status < 200 || result.status >= 300) return json({ message: safeError(result.status) }, result.status || 503);
  return new NextResponse(null, { status: 204, headers: { 'Cache-Control': 'no-store, private', 'X-Content-Type-Options': 'nosniff' } });
}
