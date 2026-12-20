'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AlertTriangle, ArrowLeft, Ban } from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { resolvePanelAccess } from '../../../lib/panel/admin-access';
import { fetchPanelAccess } from '../../../lib/panel/panel-access';
import {
  coffeeShopsErrorMessage,
  coffeeShopsService,
} from '../../../services/coffee-shops.service';
import type {
  CategoryRow,
  CoffeeShopDetail,
  CreateMenuItemPayload,
  CreateStaffPayload,
  OpeningHoursPayload,
  StaffMemberRow,
  UpdateCoffeeShopPayload,
  UpdateMenuItemPayload,
  UpdateStaffPayload,
} from '../../../types/coffee-shops';
import { SuperadminSidebar } from '../layout/SuperadminSidebar';
import { SuperadminHeader } from '../layout/SuperadminHeader';
import { CoffeeShopStatusChip } from './CoffeeShopStatusChip';
import { CoffeeShopBaseForm } from './CoffeeShopBaseForm';
import { CoffeeShopOpeningHoursSection } from './CoffeeShopOpeningHoursSection';
import { CoffeeShopMenuSection } from './CoffeeShopMenuSection';
import { CoffeeShopStaffSection } from './CoffeeShopStaffSection';
import { SuspendCoffeeShopModal } from './SuspendCoffeeShopModal';
import { COFFEE_SHOPS_STYLES } from './coffee-shops.styles';

const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api/v1'
).replace(/\/+$/, '');

function SectionCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-lg brutal-border bg-white shadow-brutal">
      <div className="border-b-[3px] border-espresso-ink bg-crema-gold px-4 py-3">
        <h2 className="font-display text-xs font-bold uppercase tracking-[0.02em] text-espresso-ink">
          {title}
        </h2>
        {description && (
          <p className="mt-1 font-[family-name:var(--font-dm-sans)] text-xs font-medium text-espresso-ink/70">
            {description}
          </p>
        )}
      </div>
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}

export interface AdminCoffeeShopDetailScreenProps {
  coffeeShopId: string;
}

/**
 * Pantalla `/admin/coffee-shops/[id]` (S2, S3, S5, S6, S7): la ficha de una
 * cafetería con sus cuatro secciones —datos base, horarios, menú y staff— más
 * la suspensión, que sólo se ofrece a SUPERADMIN.
 *
 * Mismo gate que `app/admin/page.tsx`. El backend es quien decide si el
 * usuario puede ver esta cafetería: un OWNER pidiendo una ajena recibe
 * `403 COFFEE_SHOP_FORBIDDEN` y la pantalla muestra el error en vez de la ficha.
 */
export function AdminCoffeeShopDetailScreen({
  coffeeShopId,
}: AdminCoffeeShopDetailScreenProps) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [merchantRole, setMerchantRole] = useState<string | null>(null);
  const [accessResolved, setAccessResolved] = useState(false);

  const access = resolvePanelAccess({ role: user?.role, merchantRole });
  const canAccess = access.canAccess;
  const isSuperadmin = access.role === 'SUPERADMIN';

  const [shop, setShop] = useState<CoffeeShopDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);

  const [staff, setStaff] = useState<StaffMemberRow[]>([]);
  const [staffLoading, setStaffLoading] = useState(true);
  const [staffError, setStaffError] = useState<string | null>(null);
  const [staffReloadKey, setStaffReloadKey] = useState(0);

  const [suspendOpen, setSuspendOpen] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;

    void (async () => {
      try {
        const payload = await fetchPanelAccess(API_BASE);
        if (!cancelled) setMerchantRole(payload?.merchantRole ?? null);
      } catch {
        // `fetchPanelAccess` no lanza: devuelve null en 403, timeout o red caída.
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
    if (!isAuthenticated || !accessResolved || !canAccess) return;
    let cancelled = false;

    void (async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const detail = await coffeeShopsService.getCoffeeShop(coffeeShopId);
        if (cancelled) return;
        setShop(detail);
      } catch (error) {
        if (cancelled) return;
        setShop(null);
        setLoadError(coffeeShopsErrorMessage(error));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    // Las categorías son globales y tienen su propio estado: que fallen no
    // puede esconder la ficha ya cargada.
    void (async () => {
      try {
        const list = await coffeeShopsService.listCategories();
        if (cancelled) return;
        setCategories(list);
        setCategoriesError(null);
      } catch (error) {
        if (cancelled) return;
        setCategories([]);
        setCategoriesError(coffeeShopsErrorMessage(error));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, accessResolved, canAccess, coffeeShopId, reloadKey]);

  useEffect(() => {
    if (!isAuthenticated || !accessResolved || !canAccess) return;
    let cancelled = false;

    void (async () => {
      setStaffLoading(true);
      setStaffError(null);
      try {
        const list = await coffeeShopsService.listStaff(coffeeShopId);
        if (cancelled) return;
        setStaff(list);
      } catch (error) {
        if (cancelled) return;
        setStaff([]);
        setStaffError(coffeeShopsErrorMessage(error));
      } finally {
        if (!cancelled) setStaffLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    isAuthenticated,
    accessResolved,
    canAccess,
    coffeeShopId,
    staffReloadKey,
  ]);

  if (isLoading || (isAuthenticated && !accessResolved)) {
    return (
      <div className="min-h-screen bg-cream-bg flex items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-crema-gold border-t-transparent" />
          <p className="font-display text-sm font-bold uppercase text-espresso-ink">
            Cargando cafetería…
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

  const handleSaveBase = async (payload: UpdateCoffeeShopPayload) => {
    const updated = await coffeeShopsService.updateCoffeeShop(
      coffeeShopId,
      payload,
    );
    setShop(updated);
  };

  const handleSaveHours = async (payload: OpeningHoursPayload) => {
    const updated = await coffeeShopsService.replaceOpeningHours(
      coffeeShopId,
      payload,
    );
    setShop(updated);
  };

  const handleCreateMenuItem = async (payload: CreateMenuItemPayload) => {
    const item = await coffeeShopsService.createMenuItem(
      coffeeShopId,
      payload,
    );
    setShop((current) =>
      current ? { ...current, menu: [...current.menu, item] } : current,
    );
  };

  const handleUpdateMenuItem = async (
    itemId: string,
    payload: UpdateMenuItemPayload,
  ) => {
    const item = await coffeeShopsService.updateMenuItem(
      coffeeShopId,
      itemId,
      payload,
    );
    setShop((current) =>
      current
        ? {
            ...current,
            menu: current.menu.map((entry) =>
              entry.id === itemId ? item : entry,
            ),
          }
        : current,
    );
  };

  const handleArchiveMenuItem = async (itemId: string) => {
    const item = await coffeeShopsService.archiveMenuItem(
      coffeeShopId,
      itemId,
    );
    setShop((current) =>
      current
        ? {
            ...current,
            menu: current.menu.map((entry) =>
              entry.id === itemId ? item : entry,
            ),
          }
        : current,
    );
  };

  const handleAddStaff = async (payload: CreateStaffPayload) => {
    const member = await coffeeShopsService.addStaff(coffeeShopId, payload);
    setStaff((current) => [...current, member]);
  };

  const handleChangeStaffRole = async (
    userId: string,
    payload: UpdateStaffPayload,
  ) => {
    const member = await coffeeShopsService.updateStaffRole(
      coffeeShopId,
      userId,
      payload,
    );
    setStaff((current) =>
      current.map((entry) => (entry.userId === userId ? member : entry)),
    );
  };

  const handleRemoveStaff = async (userId: string) => {
    await coffeeShopsService.removeStaff(coffeeShopId, userId);
    setStaff((current) => current.filter((entry) => entry.userId !== userId));
  };

  const handleSuspendConfirm = async () => {
    // Un 403 STATUS_REQUIRES_SUPERADMIN burbujea al modal, que muestra el
    // motivo y queda abierto: el estado de la ficha no cambió.
    const updated = await coffeeShopsService.updateCoffeeShop(coffeeShopId, {
      status: 'SUSPENDED',
    });
    setShop(updated);
    setSuspendOpen(false);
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
          className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-28 lg:pb-10 flex flex-col gap-5"
          style={{
            backgroundImage:
              'radial-gradient(#1A0F0A 0.85px, transparent 0.85px)',
            backgroundSize: '18px 18px',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => router.push('/admin/coffee-shops')}
              className="inline-flex items-center gap-2 rounded-lg brutal-border bg-white px-3 py-2 font-display text-xs font-bold uppercase text-espresso-ink shadow-brutal-sm transition-all hover:bg-cream-bg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
            >
              <ArrowLeft size={14} strokeWidth={2.5} aria-hidden="true" />
              Volver al listado
            </button>
            <span className="rounded-full bg-espresso-ink px-3 py-1.5 font-display text-[10px] font-bold uppercase tracking-widest text-cream-bg">
              {access.role} · CONSOLA ACTIVA
            </span>
          </div>

          {loading ? (
            <section
              aria-label="Ficha de cafetería"
              aria-busy="true"
              className="rounded-lg brutal-border bg-white p-5 shadow-brutal"
            >
              <p className="font-display text-xs font-bold uppercase tracking-widest text-espresso-ink/70">
                Cargando ficha de la cafetería…
              </p>
              <div className="mt-4 space-y-3">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div
                    key={index}
                    data-skeleton-row="true"
                    className="h-12 animate-pulse rounded-lg border-2 border-espresso-ink/20 bg-[#F3EDE5]"
                  />
                ))}
              </div>
            </section>
          ) : loadError || !shop ? (
            <section className="rounded-lg brutal-border bg-white p-5 shadow-brutal">
              <div className="flex flex-col items-center justify-center px-2 py-8 text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-lg border-2 border-espresso-ink bg-[#FFDAD6] shadow-brutal-sm">
                  <AlertTriangle
                    size={24}
                    strokeWidth={2.5}
                    className="text-espresso-ink"
                    aria-hidden="true"
                  />
                </div>
                <h1 className="font-display text-lg font-black uppercase tracking-tight text-espresso-ink">
                  No se pudo cargar la cafetería
                </h1>
                <p className="mt-1 max-w-md font-[family-name:var(--font-dm-sans)] text-sm text-espresso-ink/70">
                  {loadError ?? 'La cafetería no está disponible.'}
                </p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setReloadKey((value) => value + 1)}
                    className="rounded-lg brutal-border bg-white px-4 py-2 font-display text-xs font-bold uppercase text-espresso-ink shadow-brutal-sm transition-all hover:bg-cream-bg active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                  >
                    Reintentar
                  </button>
                  <button
                    type="button"
                    onClick={() => router.push('/admin/coffee-shops')}
                    className="rounded-lg brutal-border bg-crema-gold px-4 py-2 font-display text-xs font-bold uppercase text-espresso-ink shadow-brutal-sm transition-all hover:bg-gold-light active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                  >
                    Volver al listado
                  </button>
                </div>
              </div>
            </section>
          ) : (
            <>
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="font-display text-[11px] font-bold uppercase tracking-widest text-deep-mocha">
                    Ficha de cafetería
                  </p>
                  <h1 className="mt-1 font-display text-2xl font-black uppercase leading-none text-espresso-ink sm:text-3xl">
                    {shop.name}
                  </h1>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <CoffeeShopStatusChip status={shop.status} />
                    <span className="font-[family-name:var(--font-dm-sans)] text-xs font-medium text-espresso-ink/70">
                      /{shop.slug} · {shop.address}
                    </span>
                  </div>
                </div>
                {isSuperadmin && shop.status !== 'SUSPENDED' && (
                  <button
                    type="button"
                    onClick={() => setSuspendOpen(true)}
                    className="inline-flex items-center gap-2 rounded-lg brutal-border bg-terracotta px-4 py-2.5 font-display text-xs font-bold uppercase text-white shadow-brutal-sm transition-all active:translate-x-[2px] active:translate-y-[2px] active:shadow-none"
                  >
                    <Ban size={15} strokeWidth={2.5} aria-hidden="true" />
                    Suspender
                  </button>
                )}
              </div>

              <SectionCard
                title="Datos base"
                description="Nombre, slug, ubicación y contacto de la cafetería."
              >
                <CoffeeShopBaseForm
                  key={`${shop.id}:${reloadKey}`}
                  shop={shop}
                  onSave={handleSaveBase}
                />
              </SectionCard>

              <SectionCard
                title="Horarios"
                description="Lunes a domingo (1 = lunes, 7 = domingo). Se guardan como set completo."
              >
                <CoffeeShopOpeningHoursSection
                  key={`${shop.id}:${reloadKey}:${JSON.stringify(shop.openingHours)}`}
                  openingHours={shop.openingHours}
                  onSave={handleSaveHours}
                />
              </SectionCard>

              <CoffeeShopMenuSection
                menu={shop.menu}
                categories={categories}
                categoriesError={categoriesError}
                onCreate={handleCreateMenuItem}
                onUpdate={handleUpdateMenuItem}
                onArchive={handleArchiveMenuItem}
              />

              <CoffeeShopStaffSection
                staff={staff}
                isLoading={staffLoading}
                error={staffError}
                onRetry={() => setStaffReloadKey((value) => value + 1)}
                onAdd={handleAddStaff}
                onChangeRole={handleChangeStaffRole}
                onRemove={handleRemoveStaff}
              />
            </>
          )}
        </main>
      </div>

      <SuspendCoffeeShopModal
        key={shop?.id ?? 'no-suspend-target'}
        isOpen={suspendOpen}
        coffeeShop={shop}
        onClose={() => setSuspendOpen(false)}
        onConfirm={handleSuspendConfirm}
      />
    </div>
  );
}
