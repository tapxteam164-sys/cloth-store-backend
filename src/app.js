import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { env } from "./config/env.js";
import { notFound } from "./middleware/notFound.js";
import { errorHandler } from "./middleware/errorHandler.js";

import authRoutes from "./modules/auth/auth.routes.js";
import usersRoutes from "./modules/users/users.routes.js";
import { requireAuth, requireAdmin } from "./middleware/auth.js";
import { publicRouter as categoriesPublic, adminRouter as categoriesAdmin } from "./modules/categories/categories.routes.js";
import { publicRouter as productsPublic, adminRouter as productsAdmin } from "./modules/products/products.routes.js";
import cartRoutes from "./modules/cart/cart.routes.js";
import wishlistRoutes from "./modules/wishlist/wishlist.routes.js";
import { customerRouter as ordersCustomer, adminRouter as ordersAdmin } from "./modules/orders/orders.routes.js";
import paymentsRoutes from "./modules/payments/payments.routes.js";
import notificationsRoutes from "./modules/notifications/notifications.routes.js";
import { customerRouter as requestsCustomer, adminRouter as requestsAdmin } from "./modules/requests/requests.routes.js";
import { productReviewsRouter, myReviewsRouter, adminRouter as reviewsAdmin } from "./modules/reviews/reviews.routes.js";
import { auditAdminActions } from "./middleware/auditLog.js";
import adminRoutes from "./modules/admin/admin.routes.js";

const app = express();

app.use(helmet());
app.use(cors({ origin: env.CLIENT_URL, credentials: true }));
app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf; // saved for the Paystack webhook signature check
    },
  })
);
app.use(morgan("dev"));

app.use("/api/auth", authRoutes);
app.use("/api/users", usersRoutes);
app.use("/api/categories", categoriesPublic);
app.use("/api/products", productsPublic);

// Everything under /api/admin needs a logged-in admin
app.use("/api/admin", requireAuth, requireAdmin);
app.use("/api/admin/categories", categoriesAdmin);
app.use("/api/admin/products", productsAdmin);
app.use("/api/admin/orders", ordersAdmin);
app.use("/api/admin/requests", requestsAdmin);
app.use("/api/admin/reviews", reviewsAdmin);
app.use("/api/admin", requireAuth, requireAdmin, auditAdminActions);
app.use("/api/admin", adminRoutes);

app.use("/api/cart", cartRoutes);
app.use("/api/wishlist", wishlistRoutes);
app.use("/api/orders", ordersCustomer);
app.use("/api/payments", paymentsRoutes);
app.use("/api/notifications", notificationsRoutes);
app.use("/api/requests", requestsCustomer);
app.use("/api/products", productReviewsRouter);
app.use("/api/reviews", myReviewsRouter);


app.get("/api/health", (req, res) => {
  res.json({ success: true, message: "Server is running" });
});

// Our routes (auth, products, cart, orders...) will be added here later

app.use(notFound);
app.use(errorHandler);

export default app;