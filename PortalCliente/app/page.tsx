import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { COOKIE_NAME } from '@/lib/server';

export default async function Page() {
  const cookieStore = await cookies();
  redirect(cookieStore.has(COOKIE_NAME) ? '/inicio' : '/login');
}
