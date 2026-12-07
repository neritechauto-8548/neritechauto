import { cookies } from 'next/headers';
import { NextRequest, NextResponse } from 'next/server';

export const COOKIE_NAME = 'nt_portal_session';
const LEGACY_COOKIE_NAME = 'nt_customer_access';
const noStore = { 'Cache-Control':'no-store, private', 'X-Content-Type-Options':'nosniff' };

export function json(data: unknown, status=200) {
  return NextResponse.json(data,{status, headers:noStore});
}
export function safeError(status: number): string {
  switch(status) {
    case 400: case 422: return 'Verifique os dados informados e tente novamente.';
    case 401: return 'Sua sessão expirou. Entre novamente.';
    case 403: return 'Você não possui autorização para esta informação.';
    case 404: return 'Não encontramos uma ordem com os dados informados.';
    case 409: return 'A solicitação foi alterada. Atualize a página e tente novamente.';
    case 429: return 'Muitas tentativas. Aguarde antes de tentar novamente.';
    default: return 'Serviço temporariamente indisponível. Tente novamente.';
  }
}
export function safePortalError(status: number): string {
  switch (status) {
    case 400: case 422: return 'Confira os dados informados e tente novamente.';
    case 401: return 'Sua sessão expirou. Entre novamente.';
    case 403: return 'Você não tem acesso a esse vínculo ou recurso.';
    case 404: return 'Não encontramos a informação autorizada solicitada.';
    case 410: return 'O prazo para responder a este orçamento terminou.';
    case 409: return 'Os dados foram alterados. Atualize a página e tente novamente.';
    case 429: return 'Muitas tentativas. Aguarde antes de tentar novamente.';
    default: return 'Serviço temporariamente indisponível. Tente novamente.';
  }
}
export function safeLoginError(status: number): string {
  if (status === 401) return 'E-mail ou senha inválidos.';
  return safePortalError(status);
}
export function safeInviteError(status: number): string {
  if (status === 400 || status === 410) return 'Este convite é inválido ou expirou. Solicite um novo link à oficina.';
  if (status === 403) return 'A conta informada não corresponde ao convite.';
  if (status === 409) return 'Este convite já foi utilizado ou não está mais disponível.';
  if (status === 422) return 'Confira os dados e tente novamente.';
  if (status === 429) return 'Muitas tentativas. Aguarde antes de tentar novamente.';
  return 'Não foi possível concluir o convite agora. Tente novamente.';
}
export function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  const requestUrl = new URL(req.url);
  const requestHost = req.headers.get('host') ?? req.nextUrl.host;
  const expectedOrigin = `${requestUrl.protocol}//${requestHost}`;
  if (origin) {
    try { return new URL(origin).origin === expectedOrigin; }
    catch { return false; }
  }
  const referer = req.headers.get('referer');
  if (referer) {
    try { return new URL(referer).origin === expectedOrigin; }
    catch { return false; }
  }
  const fetchSite = req.headers.get('sec-fetch-site');
  if (fetchSite) return fetchSite === 'same-origin';
  // Cross-origin browser fetches with JSON require a CORS preflight, which this BFF does not grant.
  return req.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() === 'application/json';
}
export function validId(id: string): boolean {
  return /^[1-9]\d{0,18}$/.test(id);
}
export function endpoint(envName: string, id?: string): string | null {
  const path=process.env[envName];
  if (!path || !path.startsWith('/') || path.startsWith('//')) return null;
  if (id) {
    if (!validId(id)) return null;
    return path.includes('{id}') ? path.replace('{id}',id) : path.replace(/\/$/,'')+'/'+id;
  }
  return path;
}
export function tokenEndpoint(envName: string, token: string): string | null {
  const path = process.env[envName];
  if (!path || !path.startsWith('/') || path.startsWith('//') || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(token)) return null;
  return path.includes('{token}') ? path.replace('{token}', encodeURIComponent(token)) : path.replace(/\/$/, '') + '/' + encodeURIComponent(token);
}
export async function requestBackend(
  endpointPath:string, options:{method?:'GET'|'POST'|'PATCH';body?:unknown;token?:string;vinculoId?:string;idempotencyKey?:string}
):Promise<{status:number;data:unknown}> {
  const root=process.env.PORTAL_BACKEND_URL;
  if (!root) return {status:503,data:null};
  try {
    const rootUrl=new URL(root);
    const local=['localhost','127.0.0.1'].includes(rootUrl.hostname);
    const localHttpAllowed = process.env.NODE_ENV !== 'production' || process.env.PORTAL_E2E_LOCAL_HTTP === 'true';
    if (rootUrl.protocol !== 'https:' && !(localHttpAllowed && local && rootUrl.protocol === 'http:')) {
      return {status:503,data:null};
    }
    if (rootUrl.username || rootUrl.password || rootUrl.search || rootUrl.hash) return {status:503,data:null};
    if (!endpointPath.startsWith('/') || endpointPath.startsWith('//')) return {status:503,data:null};
    if (options.vinculoId && !validId(options.vinculoId)) return {status:400,data:null};
    const basePath=rootUrl.pathname.replace(/\/$/,'');
    const url=new URL(basePath+endpointPath,rootUrl.origin);
    if (url.origin !== rootUrl.origin) return {status:503,data:null};
    const response=await fetch(url,{
      method:options.method ?? 'GET',
      cache:'no-store',
      signal:AbortSignal.timeout(12000),
      headers:{
        'Accept':'application/json',
        ...(options.body !== undefined ? {'Content-Type':'application/json'} : {}),
        ...(options.token ? {Authorization:'Bearer '+options.token} : {}),
        ...(options.vinculoId ? {'X-Portal-Vinculo':options.vinculoId} : {}),
        ...(options.idempotencyKey ? {'Idempotency-Key':options.idempotencyKey} : {}),
      },
      body:options.body !== undefined?JSON.stringify(options.body):undefined,
      redirect:'manual',
    });
    if (response.status>=300 && response.status<400) return {status:502,data:null};
    if (!response.ok) return {status:response.status,data:null};
    const data=await response.json().catch(()=>null);
    return {status:response.status,data};
  } catch { return {status:503,data:null}; }
}

export async function requestBackendPdf(
  endpointPath: string, options: { token: string; vinculoId: string }
): Promise<{ status: number; data: Uint8Array | null }> {
  const root = process.env.PORTAL_BACKEND_URL;
  if (!root) return { status: 503, data: null };
  try {
    const rootUrl = new URL(root);
    const local = ['localhost', '127.0.0.1'].includes(rootUrl.hostname);
    const localHttpAllowed = process.env.NODE_ENV !== 'production' || process.env.PORTAL_E2E_LOCAL_HTTP === 'true';
    if (rootUrl.protocol !== 'https:' && !(localHttpAllowed && local && rootUrl.protocol === 'http:')) return { status: 503, data: null };
    if (rootUrl.username || rootUrl.password || rootUrl.search || rootUrl.hash ||
        !endpointPath.startsWith('/') || endpointPath.startsWith('//') || !validId(options.vinculoId)) {
      return { status: 503, data: null };
    }
    const basePath = rootUrl.pathname.replace(/\/$/, '');
    const url = new URL(basePath + endpointPath, rootUrl.origin);
    if (url.origin !== rootUrl.origin) return { status: 503, data: null };
    const response = await fetch(url, {
      method: 'GET', cache: 'no-store', signal: AbortSignal.timeout(20000), redirect: 'manual',
      headers: { Accept: 'application/pdf', Authorization: `Bearer ${options.token}`, 'X-Portal-Vinculo': options.vinculoId },
    });
    if (response.status >= 300 && response.status < 400) return { status: 502, data: null };
    if (!response.ok) return { status: response.status, data: null };
    if (response.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/pdf') {
      return { status: 502, data: null };
    }
    const length = Number(response.headers.get('content-length'));
    if (Number.isFinite(length) && length > 12 * 1024 * 1024) return { status: 502, data: null };
    const data = new Uint8Array(await response.arrayBuffer());
    if (data.byteLength < 5 || data.byteLength > 12 * 1024 * 1024 ||
        new TextDecoder('ascii').decode(data.subarray(0, 5)) !== '%PDF-') return { status: 502, data: null };
    return { status: response.status, data };
  } catch {
    return { status: 503, data: null };
  }
}

export async function requestBackendMedia(
  endpointPath: string, options: { token: string; vinculoId: string }
): Promise<{ status: number; data: Uint8Array | null; mime: string | null }> {
  const root = process.env.PORTAL_BACKEND_URL;
  if (!root) return { status: 503, data: null, mime: null };
  try {
    const rootUrl = new URL(root);
    const local = ['localhost', '127.0.0.1'].includes(rootUrl.hostname);
    const localHttpAllowed = process.env.NODE_ENV !== 'production' || process.env.PORTAL_E2E_LOCAL_HTTP === 'true';
    if (rootUrl.protocol !== 'https:' && !(localHttpAllowed && local && rootUrl.protocol === 'http:')) {
      return { status: 503, data: null, mime: null };
    }
    if (rootUrl.username || rootUrl.password || rootUrl.search || rootUrl.hash ||
        !endpointPath.startsWith('/') || endpointPath.startsWith('//') || !validId(options.vinculoId)) {
      return { status: 503, data: null, mime: null };
    }
    const basePath = rootUrl.pathname.replace(/\/$/, '');
    const url = new URL(basePath + endpointPath, rootUrl.origin);
    if (url.origin !== rootUrl.origin) return { status: 503, data: null, mime: null };
    const response = await fetch(url, {
      method: 'GET', cache: 'no-store', signal: AbortSignal.timeout(20000), redirect: 'manual',
      headers: { Accept: 'image/png,image/jpeg,image/webp,video/mp4', Authorization: `Bearer ${options.token}`,
        'X-Portal-Vinculo': options.vinculoId },
    });
    if (response.status >= 300 && response.status < 400) return { status: 502, data: null, mime: null };
    if (!response.ok) return { status: response.status, data: null, mime: null };
    const mime = response.headers.get('content-type')?.split(';', 1)[0].trim().toLowerCase() ?? '';
    const allowed = new Set(['image/png', 'image/jpeg', 'image/webp', 'video/mp4']);
    if (!allowed.has(mime)) return { status: 502, data: null, mime: null };
    const length = Number(response.headers.get('content-length'));
    if (Number.isFinite(length) && (length < 1 || length > 30 * 1024 * 1024)) {
      return { status: 502, data: null, mime: null };
    }
    if (!response.body) return { status: 502, data: null, mime: null };
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > 30 * 1024 * 1024) {
          await reader.cancel();
          return { status: 502, data: null, mime: null };
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    if (total < 1) return { status: 502, data: null, mime: null };
    const data = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      data.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return { status: response.status, data, mime };
  } catch {
    return { status: 503, data: null, mime: null };
  }
}

export async function portalCredential():Promise<string|null>{
  const cookieStore=await cookies();
  return cookieStore.get(COOKIE_NAME)?.value ?? null;
}
export async function accessToken():Promise<string|null>{
  const cookieStore=await cookies();
  return cookieStore.get(LEGACY_COOKIE_NAME)?.value ?? null;
}
export function sessionAge(expiresAt: string): number {
  const expiry = Date.parse(expiresAt);
  if (!Number.isFinite(expiry)) return 0;
  const remaining = Math.floor((expiry - Date.now()) / 1000);
  if (remaining <= 0) return 0;
  const configured = Number(process.env.PORTAL_SESSION_MAX_AGE_SECONDS ?? '3600');
  const maximum = Number.isFinite(configured) ? Math.min(3600, Math.max(300, Math.floor(configured))) : 3600;
  return Math.min(remaining, maximum);
}
export function clearSession(response:NextResponse):NextResponse{
  response.cookies.set(LEGACY_COOKIE_NAME,'',{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:0});
  return response;
}
export function clearPortalSession(response:NextResponse):NextResponse{
  response.cookies.set(COOKIE_NAME,'',{httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:0});
  return response;
}
