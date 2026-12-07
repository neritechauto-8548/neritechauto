import { NextRequest } from 'next/server';
import { COOKIE_NAME,json,requestBackend,safeLoginError,sameOrigin,sessionAge } from '@/lib/server';
import { normalizePortalSession } from '@/lib/portal-contract';

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) return json({message:'Requisição não autorizada.'},403);
  const body=await req.json().catch(()=>null);
  const email=typeof body?.email==='string'?body.email.trim().toLowerCase():'';
  const senha=typeof body?.senha==='string'?body.senha:'';
  if (email.length>254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || senha.length<1 || senha.length>256) {
    return json({message:'Informe e-mail e senha válidos.'},422);
  }
  const r=await requestBackend('/v1/portal/auth/login',{method:'POST',body:{email,senha}});
  if (r.status!==200) return json({message:safeLoginError(r.status)},r.status);
  const d=r.data as Record<string,unknown>|null;
  const token=d?.credencial;
  const sessao=normalizePortalSession(d?.sessao);
  const idade=sessao ? sessionAge(sessao.expiraEm) : 0;
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token) || !sessao || idade<1) {
    return json({message:'O backend não retornou uma sessão válida do Portal.'},502);
  }
  const result=json({sessao});
  result.cookies.set(COOKIE_NAME,token,{
    httpOnly:true,secure:process.env.NODE_ENV==='production',sameSite:'lax',path:'/',maxAge:idade
  });
  return result;
}
