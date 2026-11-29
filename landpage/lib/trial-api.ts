export const apiBase = (process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_BACKEND_API_URL || 'https://api.neritechauto.com.br/api').replace(/\/$/, '');
export type PublicPlan = { id:number; nome:string; descricao?:string; precoMensal?:number|null; precoAnual?:number|null; moeda?:string; codigo?:string; limiteUnidades?:number; maxUsuarios?:number|null; maxClientes?:number|null; maxVeiculos?:number|null; maxOsMes?:number|null; maxProdutos?:number|null; maxFornecedores?:number|null; storageGb?:number|null; possuiAppMobile?:boolean; possuiApi?:boolean; possuiIntegracaoNfe?:boolean; possuiBackupAutomatico?:boolean; suporteTecnico?:string|null; periodoTesteDias?:number|null };
export type TrialStatus = { available:boolean; legalVersion?:string|null; termsUrl?:string|null; privacyUrl?:string|null; trialDays?:number|null };

export function unwrapTrialResponse(body: unknown): unknown {
  if (body && typeof body === 'object' && 'timestamp' in body && 'data' in body && body.data != null) {
    return body.data;
  }
  return body;
}

export async function getPublicPlans(): Promise<PublicPlan[] | null> {
  try {
    const response = await fetch(`${apiBase}/public/trial/plans`, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!response.ok) return null;
    const data = unwrapTrialResponse(await response.json());
    return Array.isArray(data)
      ? data.filter((plan): plan is PublicPlan => typeof plan?.id === 'number' && typeof plan?.nome === 'string')
      : null;
  } catch {
    return null;
  }
}

export async function getTrialStatus(): Promise<TrialStatus> {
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
