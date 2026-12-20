import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { AdminCoffeeShopDetailScreen } from '@/components/admin/coffee-shops/AdminCoffeeShopDetailScreen';

export const instant = false;

/**
 * `/admin/coffee-shops/[id]` — ficha de una cafetería (S2, S3, S5).
 *
 * Mismo corte de sesión que el listado: sin cookie de sesión se redirige a
 * `/login` en el servidor. La pertenencia (SUPERADMIN u OWNER de esa cafetería)
 * la decide la API; un `403 COFFEE_SHOP_FORBIDDEN` se muestra como error de la
 * ficha, nunca como datos a medias.
 */
export default async function AdminCoffeeShopDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const cookieStore = await cookies();
  const hasSessionCookie = cookieStore
    .getAll()
    .some(({ name }) => name.includes('better-auth.session_token'));

  if (!hasSessionCookie) {
    redirect('/login');
  }

  const { id } = await params;

  return <AdminCoffeeShopDetailScreen coffeeShopId={id} />;
}
