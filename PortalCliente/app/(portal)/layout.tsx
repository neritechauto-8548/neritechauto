import { PortalShell } from '@/components/portal-shell';

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const ambiente = process.env.APP_ENV === 'hml' ? 'HML' : process.env.APP_ENV === 'dev' ? 'DEV' : undefined;
  return <PortalShell ambiente={ambiente}>{children}</PortalShell>;
}
