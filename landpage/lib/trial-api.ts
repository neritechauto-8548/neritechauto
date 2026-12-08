const configuredApiBase = process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_BACKEND_API_URL;
const localDev = process.env.APP_ENV === 'dev' || (!process.env.APP_ENV && process.env.NODE_ENV === 'development');
function validApiBase(value: string | undefined) {
  if (!value?.trim()) return undefined;
  try {
    const url = new URL(value.trim());
    const loopback = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(url.hostname.toLowerCase());
    const hml = url.hostname.toLowerCase() === 'api-hml.neritechauto.com.br';
    const prd = url.hostname.toLowerCase() === 'api.neritechauto.com.br';
    if ((localDev && url.protocol === 'http:' && loopback)
      || (process.env.APP_ENV === 'hml' && url.protocol === 'https:' && hml)
      || (process.env.APP_ENV === 'prd' && process.env.NODE_ENV === 'production' && url.protocol === 'https:' && prd)) {
      return url.toString().replace(/\/$/, '');
    }
  } catch {
    return undefined;
  }
  return undefined;
}
export const apiBase = validApiBase(configuredApiBase) || (localDev ? 'http://127.0.0.1:8080/api' : '');
export type PublicPlan = { id:number; nome:string };
export type TrialStatus = { available:boolean; legalVersion?:string|null; termsUrl?:string|null; privacyUrl?:string|null; trialDays?:number|null };

export function unwrapTrialResponse(body: unknown): unknown {
  if (body && typeof body === 'object' && 'timestamp' in body && 'data' in body && body.data != null) {
    return body.data;
  }
  return body;
}

export async function getPublicPlans(): Promise<PublicPlan[] | null> {
  if (!apiBase) return null;
  try {
    const response = await fetch(`${apiBase}/public/trial/plans`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!response.ok) return null;
    const data = unwrapTrialResponse(await response.json());
    return Array.isArray(data)
      ? data.filter((plan): plan is PublicPlan => typeof plan?.id === 'number' && typeof plan?.nome === 'string')
          .map(({id, nome}) => ({id, nome}))
      : null;
  } catch {
    return null;
  }
}

export async function getTrialStatus(): Promise<TrialStatus> {
  if (!apiBase) return { available: false };
  try {
    const response = await fetch(`${apiBase}/public/trial/status`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!response.ok) return { available: false };
    const data = unwrapTrialResponse(await response.json()) as TrialStatus;
    return {
      available: data.available === true,
      legalVersion: data.legalVersion,
      termsUrl: data.termsUrl,
      privacyUrl: data.privacyUrl,
      trialDays: data.trialDays,
    };
  } catch {
    return { available: false };
  }
}
