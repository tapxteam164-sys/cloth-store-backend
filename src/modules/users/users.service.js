import bcrypt from "bcryptjs";
import { prisma } from "../../config/prisma.js";
import { AppError } from "../../utils/AppError.js";

const userSelect = { id: true, name: true, email: true, phone: true, role: true, isVerified: true };

// ── Profile ──
export async function updateProfile(userId, data) {
  const user = await prisma.user.update({ where: { id: userId }, data, select: userSelect });
  return { user };
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) throw new AppError("Current password is incorrect", 400);

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await prisma.user.update({ where: { id: userId }, data: { passwordHash } });
  return { message: "Password changed successfully" };
}

// ── Addresses ──
// Always look up by BOTH id and userId, so users can only touch their own addresses
async function getOwnedAddress(userId, id) {
  const address = await prisma.address.findFirst({ where: { id, userId } });
  if (!address) throw new AppError("Address not found", 404);
  return address;
}

export async function listAddresses(userId) {
  const addresses = await prisma.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
  });
  return { addresses };
}

export async function createAddress(userId, data) {
  const count = await prisma.address.count({ where: { userId } });
  const makeDefault = data.isDefault || count === 0; // first address is the default

  const address = await prisma.$transaction(async (tx) => {
    if (makeDefault) {
      await tx.address.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
    }
    return tx.address.create({ data: { ...data, userId, isDefault: makeDefault } });
  });
  return { address };
}

export async function updateAddress(userId, id, data) {
  await getOwnedAddress(userId, id);

  const address = await prisma.$transaction(async (tx) => {
    if (data.isDefault) {
      await tx.address.updateMany({ where: { userId, isDefault: true }, data: { isDefault: false } });
    }
    return tx.address.update({ where: { id }, data });
  });
  return { address };
}

export async function deleteAddress(userId, id) {
  const address = await getOwnedAddress(userId, id);
  await prisma.address.delete({ where: { id } });

  // If we deleted the default, promote the newest remaining address
  if (address.isDefault) {
    const next = await prisma.address.findFirst({ where: { userId }, orderBy: { createdAt: "desc" } });
    if (next) await prisma.address.update({ where: { id: next.id }, data: { isDefault: true } });
  }
  return { message: "Address deleted" };
}