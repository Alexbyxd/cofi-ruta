'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, UserPlus, X } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { resolvePanelAccess } from '@/lib/panel/admin-access';
import { fetchPanelAccess } from '@/lib/panel/panel-access';
import {
  usersErrorMessage,
  usersService,
} from '@/services/users.service';
import type {
  CreateUserPayload,
  ListUsersQuery,
  UpdateUserPayload,
  UserRole,
  UserRow,
} from '@/types/users';
import { SuperadminSidebar } from '../layout/SuperadminSidebar';
import { SuperadminHeader } from '../layout/SuperadminHeader';
import { UsersSearchBox } from './UsersSearchBox';
import { UserFilterChips } from './UserFilterChips';
import { UsersTable } from './UsersTable';
import { UsersPagination } from './UsersPagination';
import { UserFormModal } from './UserFormModal';
import { DeactivateUserModal } from './DeactivateUserModal';

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api/v1'
).replace(/\/+$/, '');

const PAGE_LIMIT = 20;
const SEARCH_DEBOUNCE_MS = 300;

const USERS_STYLES = `
  .brutal-border-2 { border: 2px solid #1A0F0A; }
  .brutal-btn { transition: all 0.15s ease-out; }
  .brutal-btn:hover { transform: translate(-2px, -2px); box-shadow: 6px 6px 0px 0px #1A0F0A; }
  .brutal-btn:active { transform: translate(2px, 2px); box-shadow: 0px 0px 0px 0px #1A0F0A !important; }
  .brutal-card { transition: transform 0.15s ease, box-shadow 0.15s ease; }
  .brutal-card:hover { transform: translate(-2px, -2px); box-shadow: 6px 6px 0px 0px #1A0F0A; }
  .shadow-brutal-sm { box-shadow: 2px 2px 0px 0px #1A0F0A; }
  .shadow-brutal { box-shadow: 4px 4px 0px 0px #1A0F0A; }
  .shadow-brutal-lg { box-shadow: 8px 8px 0px 0px #1A0F0A; }
  .font-display { font-family: var(--font-space-grotesk), "Space Grotesk", sans-serif; }
  .font-body { font-family: var(--font-dm-sans), "DM Sans", sans-serif; }
`;

/**
 * Pantalla `/admin/users` (S1, S2, S3, S7, S8).
 *
 * Mismo gate que `app/admin/page.tsx`: `useAuth` para la sesión, `panel-access`
 * para resolver la pertenencia y `resolvePanelAccess` para decidir. Sin sesión
 * va a `/login`; sin acceso al panel va a `/home`.
 */
export function AdminUsersScreen() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [merchantRole, setMerchantRole] = useState<string | null>(null);
  const [accessResolved, setAccessResolved] = useState(false);

  const access = resolvePanelAccess({ role: user?.role, merchantRole });
  const canAccess = access.canAccess;

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<UserRole | null>(null);
  const [activeFilter, setActiveFilter] = useState<boolean | null>(null);
  const [page, setPage] = useState(1);

  const [users, setUsers] = useState<UserRow[]>([]);
  const [total, setTotal] = useState(0);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRow | null>(null);
  const [deactivatingId, setDeactivatingId] = useState<string | null>(null);
  const [deactivateTarget, setDeactivateTarget] = useState<UserRow | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;

    void (async () => {
      try {
        const payload = await fetchPanelAccess(API_BASE);
        if (!cancelled) setMerchantRole(payload?.merchantRole ?? null);
      } catch {
        // `fetchPanelAccess` devuelve null en 403, timeout o red caída. El
        // guard igual se resuelve para no dejar el spinner colgado.
      } finally {
        if (!cancelled) setAccessResolved(true);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  useEffect(() => {
    if (isLoading) return;
    if (!isAuthenticated) {
      router.replace('/login');
      return;
    }
    if (accessResolved && !canAccess) {
      router.replace('/home');
    }
  }, [isLoading, isAuthenticated, accessResolved, canAccess, router]);

  useEffect(() => {
    if (searchInput === debouncedSearch) return;

    const timer = setTimeout(() => {
      setListError(null);
      setListLoading(true);
      setDebouncedSearch(searchInput);
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [searchInput, debouncedSearch]);

  useEffect(() => {
    if (!isAuthenticated || !accessResolved || !canAccess) return;

    let cancelled = false;

    void (async () => {
      const query: ListUsersQuery = { page, limit: PAGE_LIMIT };
      const search = debouncedSearch.trim();
      if (search) query.search = search;
      if (roleFilter) query.role = roleFilter;
      if (activeFilter !== null) query.isActive = activeFilter;

      try {
        const response = await usersService.listUsers(query);
        if (cancelled) return;
        setUsers(response.data);
        setTotal(response.total);
      } catch (error) {
        if (cancelled) return;
        setUsers([]);
        setTotal(0);
        setListError(usersErrorMessage(error));
      } finally {
        if (!cancelled) setListLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    isAuthenticated,
    accessResolved,
    canAccess,
    page,
    debouncedSearch,
    roleFilter,
    activeFilter,
    reloadKey,
  ]);

  if (isLoading || (isAuthenticated && !accessResolved)) {
    return (
      <div className="min-h-screen bg-cream-bg flex items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-crema-gold border-t-transparent" />
          <p className="font-display text-sm font-bold uppercase text-espresso-ink">
            Cargando usuarios…
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated || !user || !canAccess) {
    return null;
  }

  const userName = user.fullName || user.name || 'Operador';
  const userEmail = user.email || '';
  const avatarUrl = user.avatarUrl ?? user.image ?? undefined;
  const hasFilters =
    debouncedSearch.trim() !== '' || roleFilter !== null || activeFilter !== null;

  const openCreateModal = () => {
    setEditingUser(null);
    setModalOpen(true);
  };

  const openEditModal = (target: UserRow) => {
    setEditingUser(target);
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingUser(null);
  };

  const handleRoleChange = (nextRole: UserRole | null) => {
    if (nextRole === roleFilter) return;
    setListError(null);
    setListLoading(true);
    setRoleFilter(nextRole);
    setPage(1);
  };

  const handleActiveChange = (nextActive: boolean | null) => {
    if (nextActive === activeFilter) return;
    setListError(null);
    setListLoading(true);
    setActiveFilter(nextActive);
    setPage(1);
  };

  const clearFilters = () => {
    setListError(null);
    setListLoading(true);
    setSearchInput('');
    setDebouncedSearch('');
    setRoleFilter(null);
    setActiveFilter(null);
    setPage(1);
  };

  const handlePageChange = (nextPage: number) => {
    if (nextPage === page) return;
    setListError(null);
    setListLoading(true);
    setPage(nextPage);
  };

  const handleRetry = () => {
    setListError(null);
    setListLoading(true);
    setReloadKey((value) => value + 1);
  };

  const handleCreate = async (payload: CreateUserPayload) => {
    await usersService.createUser(payload);
    setListError(null);
    setListLoading(true);
    setPage(1);
    setReloadKey((value) => value + 1);
  };

  const handleUpdate = async (id: string, payload: UpdateUserPayload) => {
    await usersService.updateUser(id, payload);
    setListError(null);
    setListLoading(true);
    setReloadKey((value) => value + 1);
  };

  const handleDeactivate = async (target: UserRow) => {
    if (deactivatingId) return;
    // La baja se confirma en el modal, no con el diálogo nativo del navegador.
    setActionError(null);
    setDeactivateTarget(target);
  };

  const confirmDeactivate = async () => {
    if (!deactivateTarget || deactivatingId) return;
    const target = deactivateTarget;

    setDeactivatingId(target.id);
    try {
      await usersService.updateUser(target.id, { isActive: false });
      setListError(null);
      setListLoading(true);
      setReloadKey((value) => value + 1);
      setDeactivateTarget(null);
    } finally {
      setDeactivatingId(null);
    }
  };

  return (
    <div className="min-h-screen bg-cream-bg flex">
      <style jsx global>{USERS_STYLES}</style>

      <div className="hidden lg:block">
        <SuperadminSidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((value) => !value)}
        />
      </div>

      <div className="lg:hidden">
        <SuperadminSidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />
      </div>

      <div className="flex-1 flex flex-col min-w-0">
        <SuperadminHeader
          user={{
            name: userName,
            email: userEmail,
            avatarUrl,
            role: access.role,
          }}
          sidebarCollapsed={sidebarCollapsed}
          onMenuClick={() => setSidebarOpen(true)}
          onToggleCollapse={() => setSidebarCollapsed((value) => !value)}
        />

        <main
          className="flex-1 w-full max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-28 lg:pb-10 flex flex-col gap-5"
          style={{
            backgroundImage:
              'radial-gradient(#1A0F0A 0.85px, transparent 0.85px)',
            backgroundSize: '18px 18px',
          }}
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-display text-[11px] font-bold uppercase tracking-widest text-deep-mocha">
                Oruro Operations HQ · Administración
              </p>
              <h1 className="mt-1 font-display text-2xl font-black uppercase leading-none text-espresso-ink sm:text-3xl">
                Gestión de usuarios
              </h1>
              <p className="mt-2 max-w-2xl font-[family-name:var(--font-dm-sans)] text-sm font-medium text-espresso-ink/70">
                Altas, rol de cuenta y estado de acceso. Desactivar conserva la
                cuenta y le quita el acceso; no hay borrado físico.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-espresso-ink px-3 py-1.5 font-display text-[10px] font-bold uppercase tracking-widest text-cream-bg">
                {access.role} · CONSOLA ACTIVA
              </span>
              <button
                type="button"
                onClick={openCreateModal}
                className="flex items-center gap-2 rounded-lg brutal-border bg-crema-gold px-4 py-2.5 font-display text-xs font-bold uppercase text-espresso-ink shadow-brutal-sm brutal-btn"
              >
                <UserPlus size={16} strokeWidth={2.5} aria-hidden="true" />
                Nuevo usuario
              </button>
            </div>
          </div>

          <section className="flex flex-col gap-4 rounded-lg brutal-border bg-white p-4 shadow-brutal sm:p-5">
            <UsersSearchBox value={searchInput} onChange={setSearchInput} />
            <UserFilterChips
              role={roleFilter}
              isActive={activeFilter}
              onRoleChange={handleRoleChange}
              onActiveChange={handleActiveChange}
            />
          </section>

          {actionError && (
            <div
              role="alert"
              className="flex items-start justify-between gap-3 rounded-lg brutal-border bg-[#FFDAD6] p-3 shadow-brutal-sm"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle
                  size={18}
                  strokeWidth={2.5}
                  className="mt-0.5 shrink-0 text-[#93000A]"
                  aria-hidden="true"
                />
                <p className="font-[family-name:var(--font-dm-sans)] text-sm font-semibold text-[#93000A]">
                  {actionError}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActionError(null)}
                aria-label="Cerrar error"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-2 border-espresso-ink bg-white text-espresso-ink"
              >
                <X size={14} strokeWidth={2.5} aria-hidden="true" />
              </button>
            </div>
          )}

          <UsersTable
            users={users}
            isLoading={listLoading}
            error={listError}
            onRetry={handleRetry}
            onCreate={openCreateModal}
            onEdit={openEditModal}
            onDeactivate={handleDeactivate}
            deactivatingId={deactivatingId}
            emptyActionLabel={hasFilters ? 'Limpiar filtros' : 'Crear usuario'}
            onEmptyAction={hasFilters ? clearFilters : openCreateModal}
          />

          {!listLoading && !listError && total > 0 && (
            <UsersPagination
              page={page}
              limit={PAGE_LIMIT}
              total={total}
              onPageChange={handlePageChange}
            />
          )}
        </main>
      </div>

      {modalOpen && (
        <UserFormModal
          key={editingUser?.id ?? 'new-user'}
          isOpen={modalOpen}
          user={editingUser}
          onClose={closeModal}
          onCreate={handleCreate}
          onUpdate={handleUpdate}
        />
      )}

      <DeactivateUserModal
        key={deactivateTarget?.id ?? 'no-deactivate-target'}
        isOpen={deactivateTarget !== null}
        user={deactivateTarget}
        onClose={() => {
          if (!deactivatingId) setDeactivateTarget(null);
        }}
        onConfirm={confirmDeactivate}
      />
    </div>
  );
}
