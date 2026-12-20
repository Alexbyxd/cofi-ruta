'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Plus, X } from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { resolvePanelAccess } from '../../../lib/panel/admin-access';
import { fetchPanelAccess } from '../../../lib/panel/panel-access';
import {
  coffeeShopsErrorMessage,
  coffeeShopsService,
} from '../../../services/coffee-shops.service';
import type {
  CoffeeShopRow,
  CoffeeShopStatus,
  CoffeeShopsListQuery,
  CreateCoffeeShopPayload,
} from '../../../types/coffee-shops';
import { SuperadminSidebar } from '../layout/SuperadminSidebar';
import { SuperadminHeader } from '../layout/SuperadminHeader';
import { CoffeeShopSearchBox } from './CoffeeShopSearchBox';
import { CoffeeShopStatusFilterChips } from './CoffeeShopStatusFilterChips';
import { CoffeeShopsListTable } from './CoffeeShopsListTable';
import { CoffeeShopsPagination } from './CoffeeShopsPagination';
import { CoffeeShopFormModal } from './CoffeeShopFormModal';
import { SuspendCoffeeShopModal } from './SuspendCoffeeShopModal';
import { COFFEE_SHOPS_STYLES } from './coffee-shops.styles';

/**
 * Base del auth en la API. `panel-access` no vive bajo `/auth` porque ese
 * prefijo lo atiende el handler wildcard de Better Auth.
 */
const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api/v1'
).replace(/\/+$/, '');

const PAGE_LIMIT = 20;
const SEARCH_DEBOUNCE_MS = 300;

/**
 * Pantalla `/admin/coffee-shops` (S1, S4, S6, S7).
 *
 * Mismo gate que `app/admin/page.tsx`: `useAuth` para la sesión, `panel-access`
 * para resolver la pertenencia y `resolvePanelAccess` para decidir. Sin sesión
 * va a `/login`; sin acceso al panel va a `/home`. El backend ya acota lo que
 * un OWNER puede ver (sólo sus cafeterías); la UI no manda ningún filtro de
 * pertenencia.
 */
export function AdminCoffeeShopsScreen() {
  const { user, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [merchantRole, setMerchantRole] = useState<string | null>(null);
  const [accessResolved, setAccessResolved] = useState(false);

  const access = resolvePanelAccess({ role: user?.role, merchantRole });
  const canAccess = access.canAccess;
  const isSuperadmin = access.role === 'SUPERADMIN';

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<CoffeeShopStatus | null>(
    null,
  );
  const [page, setPage] = useState(1);

  const [coffeeShops, setCoffeeShops] = useState<CoffeeShopRow[]>([]);
  const [total, setTotal] = useState(0);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [createOpen, setCreateOpen] = useState(false);
  const [suspendTarget, setSuspendTarget] = useState<CoffeeShopRow | null>(
    null,
  );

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
      const query: CoffeeShopsListQuery = { page, limit: PAGE_LIMIT };
      const search = debouncedSearch.trim();
      if (search) query.search = search;
      if (statusFilter) query.status = statusFilter;

      try {
        const response = await coffeeShopsService.listCoffeeShops(query);
        if (cancelled) return;
        setCoffeeShops(response.data);
        setTotal(response.total);
      } catch (error) {
        if (cancelled) return;
        setCoffeeShops([]);
        setTotal(0);
        setListError(coffeeShopsErrorMessage(error));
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
    statusFilter,
    reloadKey,
  ]);

  if (isLoading || (isAuthenticated && !accessResolved)) {
    return (
      <div className="min-h-screen bg-cream-bg flex items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-crema-gold border-t-transparent" />
          <p className="font-display text-sm font-bold uppercase text-espresso-ink">
            Cargando cafeterías…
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
  const hasFilters = debouncedSearch.trim() !== '' || statusFilter !== null;

  const reloadList = () => {
    setListError(null);
    setListLoading(true);
    setReloadKey((value) => value + 1);
  };

  const openCreateModal = () => {
    if (!isSuperadmin) return;
    setCreateOpen(true);
  };

  const closeCreateModal = () => {
    setCreateOpen(false);
  };

  const openFicha = (shop: CoffeeShopRow) => {
    router.push(`/admin/coffee-shops/${shop.id}`);
  };

  const handleStatusChange = (nextStatus: CoffeeShopStatus | null) => {
    if (nextStatus === statusFilter) return;
    setListError(null);
    setListLoading(true);
    setStatusFilter(nextStatus);
    setPage(1);
  };

  const clearFilters = () => {
    setListError(null);
    setListLoading(true);
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter(null);
    setPage(1);
  };

  const handlePageChange = (nextPage: number) => {
    if (nextPage === page) return;
    setListError(null);
    setListLoading(true);
    setPage(nextPage);
  };

  const handleCreate = async (payload: CreateCoffeeShopPayload) => {
    await coffeeShopsService.createCoffeeShop(payload);
    setListError(null);
    setListLoading(true);
    setPage(1);
    setReloadKey((value) => value + 1);
  };

  const confirmSuspend = async () => {
    if (!suspendTarget) return;
    // El error (por ejemplo `403 STATUS_REQUIRES_SUPERADMIN`) se propaga al
    // modal, que lo imprime sin cerrarse: la lista no cambió.
    await coffeeShopsService.updateCoffeeShop(suspendTarget.id, {
      status: 'SUSPENDED',
    });
    setSuspendTarget(null);
    reloadList();
  };

  return (
    <div className="min-h-screen bg-cream-bg flex">
      <style jsx global>{COFFEE_SHOPS_STYLES}</style>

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
                Gestión de cafeterías
              </h1>
              <p className="mt-2 max-w-2xl font-[family-name:var(--font-dm-sans)] text-sm font-medium text-espresso-ink/70">
                Altas, estado y ficha de cada cafetería. La baja es un cambio de
                estado: no hay borrado físico.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-espresso-ink px-3 py-1.5 font-display text-[10px] font-bold uppercase tracking-widest text-cream-bg">
                {access.role} · CONSOLA ACTIVA
              </span>
              {isSuperadmin && (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="flex items-center gap-2 rounded-lg brutal-border bg-crema-gold px-4 py-2.5 font-display text-xs font-bold uppercase text-espresso-ink shadow-brutal-sm brutal-btn"
                >
                  <Plus size={16} strokeWidth={2.5} aria-hidden="true" />
                  Nueva cafetería
                </button>
              )}
            </div>
          </div>

          <section className="flex flex-col gap-4 rounded-lg brutal-border bg-white p-4 shadow-brutal sm:p-5">
            <CoffeeShopSearchBox
              value={searchInput}
              onChange={setSearchInput}
            />
            <CoffeeShopStatusFilterChips
              status={statusFilter}
              onStatusChange={handleStatusChange}
            />
          </section>

          {listError && !listLoading && coffeeShops.length > 0 && (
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
                  {listError}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setListError(null)}
                aria-label="Cerrar error"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-2 border-espresso-ink bg-white text-espresso-ink"
              >
                <X size={14} strokeWidth={2.5} aria-hidden="true" />
              </button>
            </div>
          )}

          <CoffeeShopsListTable
            coffeeShops={coffeeShops}
            isLoading={listLoading}
            error={listLoading ? null : listError}
            onRetry={reloadList}
            onCreate={isSuperadmin ? openCreateModal : undefined}
            onOpen={openFicha}
            onSuspend={isSuperadmin ? setSuspendTarget : undefined}
            canSuspend={isSuperadmin}
            emptyActionLabel={hasFilters ? 'Limpiar filtros' : 'Nueva cafetería'}
            onEmptyAction={
              hasFilters
                ? clearFilters
                : isSuperadmin
                  ? openCreateModal
                  : undefined
            }
          />

          {!listLoading && !listError && total > 0 && (
            <CoffeeShopsPagination
              page={page}
              limit={PAGE_LIMIT}
              total={total}
              onPageChange={handlePageChange}
            />
          )}
        </main>
      </div>

      {isSuperadmin && createOpen && (
        <CoffeeShopFormModal
          key="new-coffee-shop"
          isOpen={createOpen}
          onClose={closeCreateModal}
          onCreate={handleCreate}
        />
      )}

      <SuspendCoffeeShopModal
        key={suspendTarget?.id ?? 'no-suspend-target'}
        isOpen={suspendTarget !== null}
        coffeeShop={suspendTarget}
        onClose={() => setSuspendTarget(null)}
        onConfirm={confirmSuspend}
      />
    </div>
  );
}
