import { join } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import * as bcrypt from 'bcrypt';
import * as dotenv from 'dotenv';
import { Pool } from 'pg';

type DevAccountRole = 'USER' | 'SUPERADMIN';
type DevMerchantRole = 'OWNER' | 'MANAGER' | 'STAFF';

export interface DevUserSpec {
  email: string;
  fullName: string;
  role: DevAccountRole;
  merchantRole: DevMerchantRole | null;
}

export interface DevUserResult extends DevUserSpec {
  coffeeShopSlug: string | null;
  created: boolean;
}

export interface DevUsersSummary {
  coffeeShopSlug: string | null;
  users: DevUserResult[];
}

// Better Auth is configured with bcrypt cost 12 (see src/auth/better-auth/config.ts).
const BCRYPT_ROUNDS = 12;

/**
 * Una identidad de prueba por rol del schema:
 * - `Role.USER` / `Role.SUPERADMIN` viven en `User.role`.
 * - `MerchantRole.OWNER | MANAGER | STAFF` viven en `MerchantStaff.role` y
 *   necesitan una cafetería existente.
 */
export const DEV_USER_SPECS: readonly DevUserSpec[] = [
  {
    email: 'test-user@cofirutas.local',
    fullName: 'Usuario de Prueba CofiRutas',
    role: 'USER',
    merchantRole: null,
  },
  {
    email: 'test-superadmin@cofirutas.local',
    fullName: 'Superadmin de Prueba CofiRutas',
    role: 'SUPERADMIN',
    merchantRole: null,
  },
  {
    email: 'test-owner@cofirutas.local',
    fullName: 'Dueño de Prueba CofiRutas',
    role: 'USER',
    merchantRole: 'OWNER',
  },
  {
    email: 'test-manager@cofirutas.local',
    fullName: 'Manager de Prueba CofiRutas',
    role: 'USER',
    merchantRole: 'MANAGER',
  },
  {
    email: 'test-staff@cofirutas.local',
    fullName: 'Staff de Prueba CofiRutas',
    role: 'USER',
    merchantRole: 'STAFF',
  },
];

function readTestUserPassword(): string | null {
  const password = process.env.TEST_USER_PASSWORD;
  // Un TEST_USER_PASSWORD vacío cuenta como ausente. No hay contraseña por
  // defecto en el código: sería una credencial conocida para cualquiera.
  return password === undefined || password === '' ? null : password;
}

/**
 * Resuelve la cafetería para las identidades de mostrador igual que el seed:
 * `OWNER_CAFE_SLUG` si está configurado, si no la primera cafetería existente.
 */
async function resolveCoffeeShop(
  prisma: PrismaClient,
): Promise<{ id: string; slug: string } | null> {
  const configuredSlug = process.env.OWNER_CAFE_SLUG?.trim();
  if (configuredSlug) {
    const shop = await prisma.coffeeShop.findUnique({
      where: { slug: configuredSlug },
      select: { id: true, slug: true },
    });
    if (!shop) {
      console.warn(
        `seedDevUsers: la cafetería "${configuredSlug}" (OWNER_CAFE_SLUG) no existe; se omiten OWNER, MANAGER y STAFF.`,
      );
    }
    return shop;
  }

  const shop = await prisma.coffeeShop.findFirst({
    orderBy: [{ createdAt: 'asc' }, { slug: 'asc' }],
    select: { id: true, slug: true },
  });
  if (!shop) {
    console.warn(
      'seedDevUsers: no hay cafeterías existentes; se omiten OWNER, MANAGER y STAFF. Sembrá el catálogo primero.',
    );
  }
  return shop;
}

/**
 * Crea (o reafirma) las cinco identidades de prueba. Es idempotente: reejecutar
 * no duplica usuarios ni membresías de `MerchantStaff`.
 */
export async function seedDevUsers(
  prisma: PrismaClient,
  password: string | null = readTestUserPassword(),
): Promise<DevUsersSummary | null> {
  if (!password) {
    console.warn(
      'seedDevUsers: omitido. Definí TEST_USER_PASSWORD para crear los usuarios de prueba.',
    );
    return null;
  }

  const shop = await resolveCoffeeShop(prisma);
  const users: DevUserResult[] = [];

  for (const spec of DEV_USER_SPECS) {
    if (spec.merchantRole && !shop) {
      users.push({
        ...spec,
        coffeeShopSlug: null,
        created: false,
      });
      continue;
    }

    // El rol de cuenta se reafirma para que cada identidad conserve el rol que
    // le toca; las identidades de mostrador son `Role.USER` en `User.role`.
    const user = await prisma.user.upsert({
      where: { email: spec.email },
      update: {
        fullName: spec.fullName,
        role: spec.role,
        isActive: true,
      },
      create: {
        email: spec.email,
        fullName: spec.fullName,
        role: spec.role,
        isActive: true,
      },
      select: { id: true, email: true },
    });

    // Better Auth stores credential passwords on Account, not on User. Todos
    // usan la misma contraseña de entorno; reejecutar la afirma.
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    await prisma.account.upsert({
      where: {
        providerId_accountId: { providerId: 'credential', accountId: user.id },
      },
      update: { password: passwordHash },
      create: {
        userId: user.id,
        providerId: 'credential',
        accountId: user.id,
        password: passwordHash,
      },
    });

    if (spec.merchantRole && shop) {
      await prisma.merchantStaff.upsert({
        where: {
          userId_coffeeShopId: { userId: user.id, coffeeShopId: shop.id },
        },
        update: { role: spec.merchantRole },
        create: {
          userId: user.id,
          coffeeShopId: shop.id,
          role: spec.merchantRole,
        },
      });
    }

    users.push({
      ...spec,
      email: user.email,
      coffeeShopSlug: spec.merchantRole ? (shop?.slug ?? null) : null,
      created: true,
    });
  }

  return {
    coffeeShopSlug: shop?.slug ?? null,
    users,
  };
}

function printSummary(summary: DevUsersSummary): void {
  const headers = ['Email', 'Role', 'MerchantRole', 'Cafetería', 'Estado'];
  const rows = summary.users.map((user) => [
    user.email,
    user.role,
    user.merchantRole ?? '—',
    user.coffeeShopSlug ?? '—',
    user.created ? 'creado' : 'omitido (sin cafetería)',
  ]);

  const widths = headers.map((header, index) =>
    Math.max(header.length, ...rows.map((row) => row[index].length)),
  );
  const formatRow = (row: string[]): string =>
    row.map((cell, index) => cell.padEnd(widths[index])).join(' | ');

  console.log('Usuarios de prueba por rol:');
  console.log(formatRow(headers));
  console.log(widths.map((width) => '-'.repeat(width)).join('-|-'));
  for (const row of rows) {
    console.log(formatRow(row));
  }
  const skipped = summary.users.filter((user) => !user.created);
  if (skipped.length > 0) {
    console.warn(
      `seedDevUsers: omitidos por falta de cafetería: ${skipped
        .map((user) => `${user.email} (${user.merchantRole})`)
        .join(', ')}`,
    );
  }
}

function createClient(): { prisma: PrismaClient; pool: Pool } {
  const url = process.env.DATABASE_URL;

  if (!url) {
    throw new Error('DATABASE_URL is required to run the dev-users seed.');
  }

  const pool = new Pool({ connectionString: url });
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

  return { prisma, pool };
}

async function main(): Promise<void> {
  dotenv.config({ path: join(__dirname, '..', '..', '.env'), quiet: true });
  dotenv.config({ path: join(__dirname, '..', '.env'), quiet: true });

  if (!readTestUserPassword()) {
    console.warn(
      'seedDevUsers: omitido. Definí TEST_USER_PASSWORD para crear los usuarios de prueba.',
    );
    return;
  }

  const { prisma, pool } = createClient();

  try {
    const summary = await seedDevUsers(prisma);
    if (summary) {
      printSummary(summary);
    }
  } finally {
    await prisma.$disconnect();
    await pool.end();
  }
}

if (require.main === module) {
  void main().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  });
}
