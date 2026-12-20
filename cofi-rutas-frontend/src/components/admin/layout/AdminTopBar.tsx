'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Coffee,
  LayoutDashboard,
  List,
  LogOut,
  Star,
  Users,
} from 'lucide-react';

export interface AdminTopBarUser {
  name?: string | null;
  email?: string | null;
  role?: string | null;
}

export interface AdminTopBarProps {
  user: AdminTopBarUser;
  onSignOut: () => void | Promise<void>;
}

interface NavItem {
  label: string;
  href?: string;
  icon: React.ElementType;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Resumen', href: '/admin', icon: LayoutDashboard },
  { label: 'Usuarios', href: '/admin/users', icon: Users },
  { label: 'Cafeterías', href: '/admin/coffee-shops', icon: Coffee },
  { label: 'Reseñas', icon: Star },
  { label: 'Menú', icon: List },
];

export function adminNavItemIsActive(href: string, pathname: string): boolean {
  if (href === '/admin') return pathname === '/admin';
  return pathname === href || pathname.startsWith(`${href}/`);
}

function initialsOf(name: string | null | undefined): string {
  const trimmed = (name ?? '').trim();
  if (!trimmed) return '?';
  const initials = trimmed
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);
  return initials || '?';
}

const PILL_BASE =
  'inline-flex shrink-0 items-center gap-1.5 rounded-full border-2 px-3 py-2 font-display text-[11px] font-bold uppercase tracking-[0.03em] transition-colors focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-crema-gold';
const PILL_ACTIVE =
  'border-espresso-ink bg-crema-gold text-espresso-ink shadow-brutal-sm';
const PILL_INACTIVE =
  'border-transparent text-espresso-ink hover:border-espresso-ink hover:bg-surface';

export interface AdminTopBarNavProps extends AdminTopBarProps {
  pathname: string;
}

/**
 * Barra superior del panel (S1, S5): marca + pills de secciones + cuenta.
 *
 * Reemplaza al riel lateral en las cuatro pantallas del panel. Las secciones
 * sin ruta todavía (Reseñas, Menú) son items deshabilitados, no enlaces falsos.
 * `AdminTopBarNav` recibe el pathname como prop para poder testear el estado
 * activo sin depender del router de Next.
 */
export function AdminTopBarNav({
  pathname,
  user,
  onSignOut,
}: AdminTopBarNavProps) {
  const displayName = user.name?.trim() || 'Operador';
  const initials = initialsOf(displayName);

  return (
    <header className="flex flex-wrap items-center gap-3 rounded-lg brutal-border bg-white p-3 shadow-brutal sm:gap-4">
      <div className="flex shrink-0 items-center gap-2">
        <span
          className="grid h-9 w-9 place-items-center rounded-lg brutal-border bg-crema-gold shadow-brutal-sm"
          aria-hidden="true"
        >
          <Coffee size={18} strokeWidth={2.5} />
        </span>
        <span className="font-display text-[17px] font-black uppercase leading-none text-espresso-ink">
          CofiRutas
        </span>
        <span className="rounded-full border-2 border-espresso-ink bg-leaf-green px-2 py-0.5 font-display text-[9px] font-bold uppercase tracking-[0.06em] text-white shadow-brutal-sm">
          Panel
        </span>
      </div>

      <nav
        aria-label="Secciones"
        className="order-3 w-full min-w-0 overflow-x-auto pb-1 sm:order-none sm:w-auto sm:flex-1 sm:pb-0"
      >
        <ul className="flex w-max items-center gap-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            if (!item.href) {
              return (
                <li key={item.label}>
                  <span
                    aria-disabled="true"
                    title="Próximamente"
                    className="inline-flex shrink-0 cursor-not-allowed items-center gap-1.5 rounded-full border-2 border-transparent px-3 py-2 font-display text-[11px] font-bold uppercase tracking-[0.03em] text-espresso-ink/40"
                  >
                    <Icon size={13} strokeWidth={2.5} aria-hidden="true" />
                    {item.label}
                  </span>
                </li>
              );
            }

            const active = adminNavItemIsActive(item.href, pathname);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`${PILL_BASE} ${
                    active ? PILL_ACTIVE : PILL_INACTIVE
                  }`}
                >
                  <Icon size={13} strokeWidth={2.5} aria-hidden="true" />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="ml-auto flex shrink-0 items-center gap-2">
        <span
          role="img"
          aria-label={`Cuenta de ${displayName}`}
          title={displayName}
          className="grid h-9 w-9 place-items-center rounded-full brutal-border bg-terracotta-light font-display text-xs font-black uppercase text-espresso-ink shadow-brutal-sm"
        >
          {initials}
        </span>
        <button
          type="button"
          onClick={() => void onSignOut()}
          aria-label="Cerrar sesión"
          title="Cerrar sesión"
          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border-2 border-espresso-ink bg-white px-3 font-display text-[11px] font-bold uppercase tracking-[0.03em] text-espresso-ink shadow-brutal-sm transition-all hover:bg-surface focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-crema-gold active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
        >
          <LogOut size={14} strokeWidth={2.5} aria-hidden="true" />
          <span className="hidden sm:inline">Salir</span>
        </button>
      </div>
    </header>
  );
}

export function AdminTopBar({ user, onSignOut }: AdminTopBarProps) {
  const pathname = usePathname() ?? '';
  return (
    <AdminTopBarNav pathname={pathname} user={user} onSignOut={onSignOut} />
  );
}
