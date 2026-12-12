import { Prisma } from "@prisma/client";
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";

// Orders that count as real sales (not unpaid, not cancelled)
const REVENUE_STATUSES = ["PAID", "PROCESSING", "READY", "COMPLETED"];
const ALL_STATUSES = ["PENDING", "PAID", "PROCESSING", "READY", "COMPLETED", "CANCELLED"];

const dayFormat = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }); // gives 2026-12-12

// The last N days as "YYYY-MM-DD" in Lagos time, oldest first
const lastDays = (n) =>
  Array.from({ length: n }, (_, i) => dayFormat.format(new Date(Date.now() - (n - 1 - i) * 86400000)));

// Midnight (Lagos time) at the start of the first day of the period
const periodStart = (n) => new Date(`${lastDays(n)[0]}T00:00:00+01:00`);

// ── DASHBOARD ──
export async function getSummary(days) {
  const since = periodStart(days);
  const sales = { status: { in: REVENUE_STATUSES } };

  const [period, allTime, byStatus, totalCustomers, newCustomers, lowStock, pendingRequests] =
    await Promise.all([
      prisma.order.aggregate({ where: { ...sales, createdAt: { gte: since } }, _sum: { total: true }, _count: true }),
      prisma.order.aggregate({ where: sales, _sum: { total: true }, _count: true }),
      prisma.order.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.user.count({ where: { role: "USER", isVerified: true } }),
      prisma.user.count({ where: { role: "USER", isVerified: true, createdAt: { gte: since } } }),
      prisma.productVariant.count({ where: { stock: { lte: 5 }, product: { isActive: true } } }),
      prisma.productRequest.count({ where: { status: "PENDING" } }),
    ]);

  const ordersByStatus = Object.fromEntries(ALL_STATUSES.map((s) => [s, 0]));
  for (const row of byStatus) ordersByStatus[row.status] = row._count._all;

  return {
    summary: {
      period: { days, revenue: Number(period._sum.total ?? 0), orders: period._count },
      allTime: { revenue: Number(allTime._sum.total ?? 0), orders: allTime._count },
      ordersByStatus,
      ordersToFulfil: ordersByStatus.PAID + ordersByStatus.PROCESSING,
      customers: { total: totalCustomers, new: newCustomers },
      lowStockVariants: lowStock,
      pendingRequests,
    },
  };
}

export async function getSales(days) {
  const since = periodStart(days);

  // Group orders by Lagos calendar day
  const rows = await prisma.$queryRaw`
    SELECT to_char((("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Lagos')::date, 'YYYY-MM-DD') AS day,
           COUNT(*)::int AS orders,
           COALESCE(SUM("total"), 0)::float AS revenue
    FROM "Order"
    WHERE "createdAt" >= ${since}
      AND "status"::text IN (${Prisma.join(REVENUE_STATUSES)})
    GROUP BY 1
    ORDER BY 1`;

  // Days with no sales still appear, as zeros, so charts have no gaps
  const byDay = new Map(rows.map((r) => [r.day, r]));
  const series = lastDays(days).map((date) => ({
    date,
    orders: byDay.get(date)?.orders ?? 0,
    revenue: byDay.get(date)?.revenue ?? 0,
  }));
  return { series };
}

export async function getTopProducts(days, limit) {
  const since = periodStart(days);

  const products = await prisma.$queryRaw`
    SELECT oi."productName" AS name,
           SUM(oi."quantity")::int AS units,
           SUM(oi."quantity" * oi."unitPrice")::float AS revenue
    FROM "OrderItem" oi
    JOIN "Order" o ON o."id" = oi."orderId"
    WHERE o."createdAt" >= ${since}
      AND o."status"::text IN (${Prisma.join(REVENUE_STATUSES)})
    GROUP BY oi."productName"
    ORDER BY units DESC
    LIMIT ${limit}`;
  return { products };
}

export async function getLowStock(threshold) {
  const variants = await prisma.productVariant.findMany({
    where: { stock: { lte: threshold }, product: { isActive: true } },
    orderBy: { stock: "asc" },
    take: 100,
    select: {
      id: true, size: true, color: true, sku: true, stock: true,
      product: { select: { id: true, name: true, slug: true } },
    },
  });
  return { variants };
}

// ── USERS ──
const userListSelect = {
  id: true, name: true, email: true, phone: true,
  role: true, isVerified: true, isBlocked: true, createdAt: true,
  _count: { select: { orders: true } },
};

export async function listUsers(q) {
  const where = {
    ...(q.role && { role: q.role }),
    ...(q.blocked !== undefined && { isBlocked: q.blocked }),
    ...(q.search && {
      OR: [
        { name: { contains: q.search, mode: "insensitive" } },
        { email: { contains: q.search, mode: "insensitive" } },
        { phone: { contains: q.search } },
      ],
    }),
  };

  const [total, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      select: userListSelect, // never includes passwordHash
    }),
  ]);

  return {
    users,
    pagination: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
  };
}

export async function getUser(id) {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      ...userListSelect,
      _count: { select: { orders: true, reviews: true, productRequests: true } },
      orders: {
        orderBy: { createdAt: "desc" },
        take: 5,
        select: { id: true, orderNumber: true, status: true, total: true, createdAt: true },
      },
    },
  });
  if (!user) throw new AppError("User not found", 404);

  const spent = await prisma.order.aggregate({
    where: { userId: id, status: { in: REVENUE_STATUSES } },
    _sum: { total: true },
  });
  return { user: { ...user, totalSpent: Number(spent._sum.total ?? 0) } };
}

export async function setBlocked(adminId, id, blocked) {
  if (id === adminId) throw new AppError("You cannot block your own account", 400);

  const target = await prisma.user.findUnique({ where: { id }, select: { role: true } });
  if (!target) throw new AppError("User not found", 404);
  if (target.role === "ADMIN") throw new AppError("Admin accounts cannot be blocked here", 403);

  const user = await prisma.user.update({
    where: { id },
    data: { isBlocked: blocked },
    select: { id: true, name: true, email: true, isBlocked: true },
  });
  return { user };
}

// ── ACTIVITY LOG ──
export async function listActivity(q) {
  const where = { ...(q.adminId && { adminId: q.adminId }), ...(q.entity && { entity: q.entity }) };

  const [total, logs] = await Promise.all([
    prisma.adminActivityLog.count({ where }),
    prisma.adminActivityLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      include: { admin: { select: { id: true, name: true, email: true } } },
    }),
  ]);

  return {
    logs,
    pagination: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
  };
}