import { NextRequest, NextResponse } from 'next/server';
import { clearPortalSession, json, portalCredential, requestBackendMedia, safePortalError, validId } from '@/lib/server';

const extensions: Record<string, string> = {
  'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'video/mp4': 'mp4',
};

export async function GET(req: NextRequest, context: { params: Promise<{ id: string; midiaId: string }> }) {
  const credential = await portalCredential();
  if (!credential) return json({ message: 'Entre na sua conta para consultar esta mídia.' }, 401);
  const vinculoId = req.nextUrl.searchParams.get('vinculo');
  if (!vinculoId || !validId(vinculoId)) return json({ message: 'Selecione uma oficina válida.' }, 400);
  const { id, midiaId } = await context.params;
  if (!validId(id) || !validId(midiaId)) return json({ message: 'Mídia inválida.' }, 400);

  const response = await requestBackendMedia(
    `/v1/portal/veiculos/${id}/midias/${midiaId}/arquivo`, { token: credential, vinculoId },
  );
  if (response.status !== 200 || !response.data || !response.mime) {
    const result = json({ message: safePortalError(response.status) }, response.status);
    return response.status === 401 ? clearPortalSession(result) : result;
  }
  return new NextResponse(Buffer.from(response.data), {
    status: 200,
    headers: {
      'Cache-Control': 'no-store, private',
      'X-Content-Type-Options': 'nosniff',
      'Content-Type': response.mime,
      'Content-Disposition': `inline; filename="midia-${midiaId}.${extensions[response.mime]}"`,
    },
  });
}
