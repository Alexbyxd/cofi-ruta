import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { AdminUsersScreen } from '@/components/admin/users/AdminUsersScreen';

export const instant = false;

/**
 * `/admin/users` — módulo de usuarios del panel (S1).
 *
 * La sesión se valida en el cliente con el mismo gate que `/admin`
 * (`useAuth` + `panel-access` + `resolvePanelAccess`). El chequeo de cookie en
 * el servidor sólo corta el primer render sin sesión con un redirect real a
 * `/login`, evitando mandar el shell del panel a un visitante anónimo.
 */
export default async function AdminUsersPage() {
  const cookieStore = await cookies();
  const hasSessionCookie = cookieStore
    .getAll()
    .some(({ name }) => name.includes('better-auth.session_token'));

  if (!hasSessionCookie) {
    redirect('/login');
  }

  return <AdminUsersScreen />;
}
