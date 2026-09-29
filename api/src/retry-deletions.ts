// Recovery command for interrupted account deletions. Run with the API's credentials.
import { pool } from "./db.js";
import { firebaseIdentity } from "./auth.js";
const auth = firebaseIdentity();
try {
  const pending = await pool.query("SELECT id FROM users WHERE deleting");
  for (const { id } of pending.rows) {
    await auth.deleteUser(id);
    await pool.query("DELETE FROM users WHERE id=$1 AND deleting", [id]);
  }
  console.log(`Completed ${pending.rowCount} pending deletions.`);
} finally {
  await pool.end();
}
