import pg from "pg";

// On Cloud Run, DATABASE_URL points at the Cloud SQL unix socket and is injected from Secret Manager.
export const pool = new pg.Pool({
  connectionString:
    process.env.DATABASE_URL ??
    "postgres://pullup:pullup@localhost:5432/pullup",
  max: 5,
});
