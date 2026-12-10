import "dotenv/config";
import readline from "node:readline/promises";
import bcrypt from "bcryptjs";
import { prisma } from "../config/prisma.js";

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

try {
  const name = (await rl.question("Admin name: ")).trim();
  const email = (await rl.question("Admin email: ")).trim().toLowerCase();
  const password = await rl.question("Admin password (min 8 chars, letters + numbers): ");

  if (!name || !email.includes("@") || password.length < 8) {
    throw new Error("Invalid input. Name, a valid email, and an 8+ character password are required.");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  // If the email already exists, promote it to admin; otherwise create it
  const admin = await prisma.user.upsert({
    where: { email },
    update: { role: "ADMIN", isVerified: true, passwordHash, name },
    create: { name, email, passwordHash, role: "ADMIN", isVerified: true },
  });

  console.log(`\n✅ Admin ready: ${admin.email}`);
} catch (err) {
  console.error("\n❌", err.message);
} finally {
  rl.close();
  await prisma.$disconnect();
}