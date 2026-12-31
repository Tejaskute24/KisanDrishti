import pg from "pg";
import { hashPassword } from "../dist/lib/auth.js";

const { DATABASE_URL, ORG_USER_EMAIL, ORG_USER_PASSWORD, ORG_JOIN_CODE } =
  process.env;

const missing = [
  ["DATABASE_URL", DATABASE_URL],
  ["ORG_USER_EMAIL", ORG_USER_EMAIL],
  ["ORG_USER_PASSWORD", ORG_USER_PASSWORD],
  ["ORG_JOIN_CODE", ORG_JOIN_CODE],
]
  .filter(([, value]) => !value || !value.trim())
  .map(([name]) => name);

if (missing.length > 0) {
  console.error(`Missing required environment variable(s): ${missing.join(", ")}`);
  process.exit(1);
}

const pool = new pg.Pool({ connectionString: DATABASE_URL });
const client = await pool.connect();

try {
  await client.query("BEGIN");

  const orgRes = await client.query(
    "select id, name, kind from organisation where join_code = $1",
    [ORG_JOIN_CODE.trim()]
  );
  const org = orgRes.rows[0];
  if (!org) {
    await client.query("ROLLBACK");
    console.error(`Unknown join code: ${ORG_JOIN_CODE}`);
    process.exitCode = 1;
  } else {
    const email = ORG_USER_EMAIL.trim().toLowerCase();
    const existingRes = await client.query(
      "select id from app_user where lower(email) = $1",
      [email]
    );
    if (existingRes.rows[0]) {
      await client.query("ROLLBACK");
      console.error(`Email already exists: ${email}`);
      process.exitCode = 1;
    } else {
      const passwordHash = hashPassword(ORG_USER_PASSWORD);
      const userRes = await client.query(
        `insert into app_user (role, email, password_hash)
         values ($1, $2, $3)
         returning id, role, email`,
        [org.kind, email, passwordHash]
      );
      const user = userRes.rows[0];
      await client.query(
        "insert into org_member (org_id, user_id) values ($1, $2)",
        [org.id, user.id]
      );
      await client.query("COMMIT");
      console.log(
        `Created ${user.role} user ${user.email} (${user.id}) in organisation "${org.name}".`
      );
    }
  }
} catch (err) {
  await client.query("ROLLBACK");
  console.error("Failed to create org user:", err instanceof Error ? err.message : err);
  process.exitCode = 1;
} finally {
  client.release();
  await pool.end();
}
