import { prisma } from "../config/prisma.js";

export function auditAdminActions(req, res, next) {
  if (req.method === "GET") return next();

  // Runs after the response is sent, so it never slows the admin down
  res.on("finish", () => {
    if (res.statusCode >= 400) return; // only log changes that actually happened

    const path = req.originalUrl.split("?")[0].replace(/^\/api\/admin\/?/, "");
    const [entity = "admin", entityId] = path.split("/");
    const hasBody = req.body && Object.keys(req.body).length > 0;

    prisma.adminActivityLog
      .create({
        data: {
          adminId: req.user.id,
          action: `${req.method} /${path}`,
          entity,
          entityId: entityId ?? null,
          details: hasBody ? req.body : undefined,
        },
      })
      .catch((err) => console.error("Activity log failed:", err.message)); // logging must never break the app
  });

  next();
}