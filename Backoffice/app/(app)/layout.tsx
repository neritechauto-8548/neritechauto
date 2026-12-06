import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { ProtectedShell, type BackofficeEnvironment } from '@/components/protected-shell';

export default async function BackofficeLayout({ children }: { children: ReactNode }) {
  await connection();
  const configured = process.env.APP_ENV?.trim().toLowerCase();
  let environment: BackofficeEnvironment = 'unknown';
  if (configured === 'dev' || configured === 'hml' || configured === 'prd') {
    environment = configured;
  } else if (!configured && process.env.NODE_ENV === 'development') {
    environment = 'dev';
  }
  return <ProtectedShell environment={environment}>{children}</ProtectedShell>;
}
