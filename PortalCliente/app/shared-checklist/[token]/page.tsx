import { notFound } from 'next/navigation';
import { tokenEndpoint } from '@/lib/server';
import SharedChecklistView from '@/components/shared-checklist-view';

export const dynamic = 'force-dynamic';

export default async function SharedChecklistPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!tokenEndpoint('PORTAL_SHARED_CHECKLIST_ENDPOINT', token)) notFound();
  return <SharedChecklistView token={token} />;
}
