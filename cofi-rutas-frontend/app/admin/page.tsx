'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { AnalyticsCharts } from '@/components/admin/overview/AnalyticsCharts';
import { CoffeeShopsTable } from '@/components/admin/overview/CoffeeShopsTable';
import { KPICards } from '@/components/admin/overview/KPICards';
import { LiveCheckinsFeed } from '@/components/admin/overview/LiveCheckinsFeed';
import { PINGeneratorModal } from '@/components/admin/overview/PINGeneratorModal';
import { AdminTopBar } from '@/components/admin/layout/AdminTopBar';
import { resolvePanelAccess } from '@/lib/panel/admin-access';
import { fetchPanelAccess } from '@/lib/panel/panel-access';

/**
 * Base del auth en la API. `panel-access` no vive bajo `/auth` porque ese
 * prefijo lo atiende el handler wildcard de Better Auth.
 */
const API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api/v1'
).replace(/\/+$/, '');

/**
 * Panel administrativo en `/admin`.
 *
 * Desktop (>=lg): sidebar fijo + header + grilla de módulos.
 * Mobile (<lg): sin sidebar, módulos apilados y navegación inferior, según el
 * screen mobile "Superadmin Dashboard Mobile — CofiRutas".
 */
export default function AdminPage() {
  const { user, isAuthenticated, isLoading, logout } = useAuth();
  const router = useRouter();

  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [merchantRole, setMerchantRole] = useState<string | null>(null);
  const [accessResolved, setAccessResolved] = useState(false);

  const access = resolvePanelAccess({ role: user?.role, merchantRole });
  const isOwner = access.role === 'OWNER';
  const canAccess = access.canAccess;

  useEffect(() => {
    if (!isAuthenticated) return;
    let cancelled = false;

    void (async () => {
      try {
        // Con timeout propio: sin él, una API colgada deja el spinner para
        // siempre, porque `accessResolved` nunca se marcaría.
        const payload = await fetchPanelAccess(API_BASE);
        if (!cancelled) setMerchantRole(payload?.merchantRole ?? null);
      } catch {
        // `fetchPanelAccess` no lanza: devuelve null en 403, timeout o red
        // caída. El guard queda igual para no dejar el spinner colgado ante un
        // fallo inesperado; sin pertenencia, el usuario queda como USER.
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

  if (isLoading || (isAuthenticated && !accessResolved)) {
    return (
      <div className="min-h-screen bg-cream-bg flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-crema-gold border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="font-display font-bold text-sm uppercase text-espresso-ink">
            Cargando consola...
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

  return (
    <div className="min-h-screen bg-cream-bg">
      <style jsx global>{`
        .shadow-brutal-sm { box-shadow: 2px 2px 0px 0px #1A0F0A; }
        .shadow-brutal { box-shadow: 4px 4px 0px 0px #1A0F0A; }
        .shadow-brutal-lg { box-shadow: 8px 8px 0px 0px #1A0F0A; }
      `}</style>

      <div className="mx-auto w-full max-w-[1600px] px-4 pt-6 sm:px-6 lg:px-8">
        <AdminTopBar
          user={{ name: userName, email: userEmail, role: access.role }}
          onSignOut={logout}
        />
      </div>

      <main className="mx-auto w-full max-w-[1600px] px-4 sm:px-6 lg:px-8 py-6 flex flex-col gap-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-display font-bold text-[11px] uppercase tracking-widest text-deep-mocha">
                Oruro Operations HQ
              </p>
              <h1 className="font-display font-black text-2xl sm:text-3xl uppercase text-espresso-ink leading-none mt-1">
                CofiRutas Superadmin Dashboard
              </h1>
            </div>
            <span className="bg-espresso-ink text-cream-bg font-display font-bold text-[10px] uppercase tracking-widest px-3 py-1.5 rounded-full">
              {isOwner ? 'MODO OWNER · CONSOLA ACTIVA' : 'MODO SUPERADMIN · CONSOLA ACTIVA'}
            </span>
          </div>

          <section id="resumen" aria-label="Indicadores">
            <KPICards />
          </section>

          <section id="analitica" aria-label="Analítica">
            <AnalyticsCharts />
          </section>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <section id="cafeterias" aria-label="Cafeterías" className="xl:col-span-2 min-w-0">
              <CoffeeShopsTable />
            </section>
            <section id="checkins" aria-label="Check-ins en vivo" className="min-w-0">
              <LiveCheckinsFeed />
            </section>
          </div>

          <section id="acciones" aria-label="Acciones globales" className="flex flex-col gap-3">
            <h2 className="font-display font-black text-lg uppercase text-espresso-ink">
              Acciones globales
            </h2>
            {isOwner ? (
              <p className="font-[family-name:var(--font-dm-sans)] text-sm font-medium text-espresso-ink/70 bg-white brutal-border rounded-xl p-4">
                Tu rol de dueño no incluye las acciones globales del panel. La
                emisión de PIN diario y el congelamiento de la rotación las
                ejecuta un superadmin.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => setPinModalOpen(true)}
                  className="bg-crema-gold text-espresso-ink font-display font-bold text-xs uppercase px-4 py-3 rounded-lg brutal-border shadow-brutal-sm"
                >
                  Generar PIN diario
                </button>
                <p className="font-[family-name:var(--font-dm-sans)] text-xs font-medium text-espresso-ink/70">
                  El congelamiento de la rotación todavía no tiene endpoint, así
                  que el control no se muestra: un botón que confirma un freeze
                  que no ocurrió es peor que no ofrecerlo.
                </p>
              </div>
            )}
          </section>
      </main>

      {!isOwner && access.canRunGlobalActions && (
        <PINGeneratorModal
          isOpen={pinModalOpen}
          onClose={() => setPinModalOpen(false)}
          onEmit={() => setPinModalOpen(false)}
        />
      )}
    </div>
  );
}
