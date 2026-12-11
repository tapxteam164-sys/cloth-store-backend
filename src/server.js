import app from "./app.js";
import { env } from "./config/env.js";
import { startOrderExpiryJob } from "./jobs/expireOrders.js";

app.listen(env.PORT, () => {
  console.log(`Server running on http://localhost:${env.PORT}`);
  startOrderExpiryJob();
});