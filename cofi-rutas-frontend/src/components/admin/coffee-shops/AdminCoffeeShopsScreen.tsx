'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, Coffee, Plus, X } from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { resolvePanelAccess } from '../../../lib/panel/admin-access';
import { fetchPanelAccess } from '../../../lib/panel/panel-access';
import {
  coffeeShopsErrorMessage,
  coffeeShopsService,
} from '../../../services/coffee-shops.service';
import type {
  CoffeeShopCounts,
  CoffeeShopDetail,
  CoffeeShopRow,
  CoffeeShopStatus,
  CoffeeShopsListQuery,
  CreateCoffeeShopPayload,
  UpdateCoffeeShopPayload,
} from '../../../types/coffee-shops';
import { AdminTopBar } from '../layout/AdminTopBar';
import { CoffeeShopDetailModal } from './CoffeeShopDetailModal';
import { CoffeeShopSearchBox } from './CoffeeShopSearchBox';
import { CoffeeShopStats } from './CoffeeShopStats';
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
const ZERO_COUNTS: CoffeeShopCounts = {
  total: 0,
  active: 0,
  draft: 0,
  suspended: 0,
  staff: 0,
  menuItems: 0,
};

/**
 * Pantalla `/admin/coffee-shops` (S1-S6).
 *
 * Mismo gate que `app/admin/page.tsx`: `useAuth` para la sesión, `panel-access`
 * para resolver la pertenencia y `resolvePanelAccess` para decidir. Sin sesión
 * va a `/login`; sin acceso al panel va a `/home`. El backend ya acota lo que
 * un OWNER puede ver (sólo sus cafeterías); la UI no manda ningún filtro de
 * pertenencia.
 */
export function AdminCoffeeShopsScreen() {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const router = useRouter();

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
  const [counts, setCounts] = useState<CoffeeShopCounts | null>(null);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [createOpen, setCreateOpen] = useState(false);
  const [suspendTarget, setSuspendTarget] = useState<CoffeeShopRow | null>(
    null,
  );

  const [selectedShop, setSelectedShop] = useState<CoffeeShopRow | null>(null);
  const [shopDetail, setShopDetail] = useState<CoffeeShopDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const detailRequestRef = useRef(0);

  const [editOpen, setEditOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<CoffeeShopDetail | null>(null);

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
        setCounts(response.counts);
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
  const hasFilters = debouncedSearch.trim() !== '' || statusFilter !== null;
  const displayCounts = counts ?? ZERO_COUNTS;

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

  const loadDetail = async (shopId: string) => {
    const requestId = detailRequestRef.current + 1;
    detailRequestRef.current = requestId;
    setShopDetail(null);
    setDetailError(null);
    setDetailLoading(true);

    try {
      const detail = await coffeeShopsService.getCoffeeShop(shopId);
      if (detailRequestRef.current !== requestId) return;
      setShopDetail(detail);
    } catch (error) {
      if (detailRequestRef.current !== requestId) return;
      setShopDetail(null);
      setDetailError(coffeeShopsErrorMessage(error));
    } finally {
      if (detailRequestRef.current === requestId) setDetailLoading(false);
    }
  };

  const openFicha = (shop: CoffeeShopRow) => {
    setSelectedShop(shop);
    void loadDetail(shop.id);
  };

  const closeFicha = () => {
    detailRequestRef.current += 1;
    setSelectedShop(null);
    setShopDetail(null);
    setDetailError(null);
    setDetailLoading(false);
  };

  const openEditFromDetail = async () => {
    if (!selectedShop) return;
    let detail = shopDetail;
    if (!detail) {
      setDetailLoading(true);
      setDetailError(null);
      try {
        detail = await coffeeShopsService.getCoffeeShop(selectedShop.id);
        setShopDetail(detail);
      } catch (error) {
        setDetailError(coffeeShopsErrorMessage(error));
        return;
      } finally {
        setDetailLoading(false);
      }
    }
    detailRequestRef.current += 1;
    setSelectedShop(null);
    setShopDetail(null);
    setDetailError(null);
    setDetailLoading(false);
    setEditTarget(detail);
    setEditOpen(true);
  };

  const closeEditModal = () => {
    setEditOpen(false);
    setEditTarget(null);
  };

  const openSuspendFromDetail = () => {
    if (!selectedShop) return;
    const target = selectedShop;
    detailRequestRef.current += 1;
    setSelectedShop(null);
    setShopDetail(null);
    setDetailError(null);
    setDetailLoading(false);
    setSuspendTarget(target);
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

  const handleCreate = async (
    payload: CreateCoffeeShopPayload,
  ): Promise<CoffeeShopDetail> => {
    const created = await coffeeShopsService.createCoffeeShop(payload);
    setListError(null);
    setListLoading(true);
    setPage(1);
    setReloadKey((value) => value + 1);
    return created;
  };

  const handleUpdate = async (payload: UpdateCoffeeShopPayload) => {
    if (!editTarget) return;
    await coffeeShopsService.updateCoffeeShop(editTarget.id, payload);
    setListError(null);
    setListLoading(true);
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
    <div className="min-h-screen bg-cream-bg">
      <style jsx global>{COFFEE_SHOPS_STYLES}</style>

      <div className="w-full px-4 pt-6 sm:px-6 lg:px-8">
        <AdminTopBar
          user={{
            name: userName,
            email: userEmail,
            role: access.role,
          }}
          onSignOut={logout}
        />
      </div>

      <main
        className="w-full px-4 py-6 sm:px-6 lg:px-8 flex flex-col gap-5"
        style={{
          backgroundImage:
            'radial-gradient(#1A0F0A 0.85px, transparent 0.85px)',
          backgroundSize: '18px 18px',
        }}
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="flex items-center gap-1.5 font-display text-[10px] font-bold uppercase tracking-[0.06em] text-deep-mocha">
              <Coffee size={11} strokeWidth={2.5} aria-hidden="true" />
              Operación · {displayCounts.total} registros
            </p>
            <h1 className="mt-1 flex items-center gap-2.5 font-display text-[34px] font-black uppercase leading-none text-espresso-ink">
              <Coffee size={28} strokeWidth={2.5} aria-hidden="true" />
              Cafeterías
            </h1>
          </div>
          {isSuperadmin && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 rounded-lg brutal-border bg-crema-gold px-4 py-2.5 font-display text-xs font-bold uppercase text-espresso-ink shadow-brutal transition-all hover:bg-gold-light active:translate-x-[2px] active:translate-y-[2px] active:shadow-none focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-[3px] focus-visible:outline-crema-gold"
            >
              <Plus size={14} strokeWidth={2.5} aria-hidden="true" />
              Nueva cafetería
            </button>
          )}
        </div>

        <CoffeeShopStats counts={displayCounts} />

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="w-full sm:max-w-[360px] sm:flex-1">
            <CoffeeShopSearchBox
              value={searchInput}
              onChange={setSearchInput}
            />
          </div>
          <CoffeeShopStatusFilterChips
            status={statusFilter}
            onStatusChange={handleStatusChange}
          />
        </div>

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

      <CoffeeShopDetailModal
        isOpen={selectedShop !== null}
        coffeeShop={selectedShop}
        detail={shopDetail}
        isLoading={detailLoading}
        error={detailError}
        onRetry={() => {
          if (selectedShop) void loadDetail(selectedShop.id);
        }}
        canSuspend={isSuperadmin}
        onClose={closeFicha}
        onEdit={() => {
          void openEditFromDetail();
        }}
        onSuspend={openSuspendFromDetail}
      />

      {isSuperadmin && createOpen && (
        <CoffeeShopFormModal
          key="new-coffee-shop"
          isOpen={createOpen}
          onClose={closeCreateModal}
          onCreate={handleCreate}
          onCreated={reloadList}
          canManageStatus={isSuperadmin}
        />
      )}

      {editOpen && editTarget && (
        <CoffeeShopFormModal
          key={`edit-${editTarget.id}`}
          isOpen={editOpen}
          coffeeShop={editTarget}
          onClose={closeEditModal}
          onUpdate={handleUpdate}
          canManageStatus={isSuperadmin}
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
