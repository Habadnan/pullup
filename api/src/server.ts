import { buildApp } from "./app.js";
import { firebaseIdentity } from "./auth.js";
import { pool } from "./db.js";

const app = await buildApp(pool, firebaseIdentity());
await app.listen({ port: Number(process.env.PORT ?? 8080), host: "0.0.0.0" });
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, async () => {
    await app.close();
    await pool.end();
    process.exit(0);
  });
}
