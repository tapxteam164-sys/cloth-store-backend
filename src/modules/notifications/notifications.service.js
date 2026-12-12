import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";

const bell = (userId) => ({ userId, channel: "IN_APP" });

export async function listNotifications(userId, q) {
  const where = { ...bell(userId), ...(q.unread && { isRead: false }) };

  const [total, unreadCount, notifications] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { ...bell(userId), isRead: false } }),
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      select: { id: true, type: true, title: true, message: true, isRead: true, createdAt: true },
    }),
  ]);

  return {
    notifications,
    unreadCount,
    pagination: { page: q.page, limit: q.limit, total, totalPages: Math.ceil(total / q.limit) },
  };
}

export async function getUnreadCount(userId) {
  const unreadCount = await prisma.notification.count({ where: { ...bell(userId), isRead: false } });
  return { unreadCount };
}

export async function markRead(userId, id) {
  const result = await prisma.notification.updateMany({
    where: { id, ...bell(userId) },
    data: { isRead: true },
  });
  if (result.count === 0) throw new AppError("Notification not found", 404);
  return { message: "Marked as read" };
}

export async function markAllRead(userId) {
  await prisma.notification.updateMany({
    where: { ...bell(userId), isRead: false },
    data: { isRead: true },
  });
  return { message: "All notifications marked as read" };
}