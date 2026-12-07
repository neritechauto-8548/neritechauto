import { NextRequest } from 'next/server';
import { clearPortalSession,json,portalCredential,requestBackend,safePortalError,sameOrigin } from '@/lib/server';
export async function POST(req:NextRequest){
  if (!sameOrigin(req)) return json({message:'Requisição não autorizada.'},403);
  const credential=await portalCredential();
  if (!credential) return clearPortalSession(json({ok:true}));
  const r=await requestBackend('/v1/portal/auth/logout',{method:'POST',token:credential});
  if (r.status===204 || r.status===200) return clearPortalSession(json({ok:true}));
  return clearPortalSession(json({message:safePortalError(r.status)},r.status));
}
