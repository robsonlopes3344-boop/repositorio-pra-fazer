// Run with PGlite installed separately: this test never contacts production.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
const db = new PGlite();
try {
  await db.exec(`
    CREATE SCHEMA collins_private;
    CREATE TABLE collins_private.licenses (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, key_hash text UNIQUE NOT NULL,
      key_ciphertext text, label text NOT NULL DEFAULT '', created_at timestamptz DEFAULT now(),
      expires_at timestamptz, revoked_at timestamptz, product text NOT NULL DEFAULT 'roblox',
      CONSTRAINT licenses_product_check CHECK(product IN ('roblox','fivem'))
    );
    CREATE TABLE collins_private.accounts (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, username text UNIQUE NOT NULL,
      password_hash text NOT NULL, device_hash text, license_id bigint UNIQUE NOT NULL REFERENCES collins_private.licenses(id),
      device_specs jsonb, last_login timestamptz
    );
    CREATE TABLE collins_private.device_reset_requests (
      id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, license_id bigint REFERENCES collins_private.licenses(id),
      account_id bigint REFERENCES collins_private.accounts(id), status text DEFAULT 'pending', resolved_at timestamptz
    );
    INSERT INTO collins_private.licenses(key_hash,label,product) VALUES ('old-five','existing','fivem'),('old-roblox','existing','roblox');
  `);
  await db.exec(await readFile(new URL('../supabase/migrations/20261130182938_freefire_product.sql', import.meta.url), 'utf8'));
  await db.exec(`INSERT INTO collins_private.licenses(key_hash,label,expires_at,product) VALUES ('new-free','test',now()+interval '30 days','freefire')`);
  const reg = await db.query(`INSERT INTO collins_private.accounts(username,password_hash,device_hash,license_id)
    SELECT $1,$2,$3,id FROM collins_private.licenses WHERE key_hash=$4 AND product=$5 AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at>now()) RETURNING id`,
    ['tester','hash','a'.repeat(64),'new-free','freefire']);
  assert.equal(reg.rows.length, 1);
  const wrong = await db.query(`SELECT a.id FROM collins_private.accounts a JOIN collins_private.licenses l ON l.id=a.license_id WHERE a.username=$1 AND l.product=$2`, ['tester','fivem']);
  assert.equal(wrong.rows.length, 0);
  const before = await db.query(`SELECT id FROM collins_private.licenses WHERE product IN ('roblox','fivem')`);
  assert.equal(before.rows.length, 2);
  const id = (await db.query(`SELECT id FROM collins_private.licenses WHERE key_hash='new-free'`)).rows[0].id;
  await db.query(`UPDATE collins_private.accounts SET device_hash=$1,last_login=NULL WHERE license_id=$2`, ['b'.repeat(64),id]);
  assert.equal((await db.query(`SELECT device_hash FROM collins_private.accounts WHERE username='tester'`)).rows[0].device_hash, 'b'.repeat(64));
  await db.query(`UPDATE collins_private.licenses SET expires_at=$1::timestamptz WHERE id=$2`, ['2028-01-01T00:00:00.000Z',id]);
  assert.equal((await db.query(`SELECT expires_at IS NOT NULL AS ok FROM collins_private.licenses WHERE id=$1`, [id])).rows[0].ok, true);
  await db.transaction(async tx => {
    await tx.query(`DELETE FROM collins_private.device_reset_requests WHERE license_id IN (SELECT id FROM collins_private.licenses WHERE product=$1)`, ['freefire']);
    await tx.query(`DELETE FROM collins_private.accounts WHERE license_id IN (SELECT id FROM collins_private.licenses WHERE product=$1)`, ['freefire']);
    const deleted = await tx.query(`DELETE FROM collins_private.licenses WHERE product=$1 RETURNING id`, ['freefire']);
    assert.equal(deleted.rows.length, 1);
  });
  assert.equal((await db.query(`SELECT count(*)::int AS n FROM collins_private.licenses WHERE product IN ('roblox','fivem')`)).rows[0].n, 2);
  await db.transaction(async tx => {
    await tx.query(`DELETE FROM collins_private.device_reset_requests`);
    await tx.query(`DELETE FROM collins_private.accounts`);
    assert.equal((await tx.query(`DELETE FROM collins_private.licenses RETURNING id`)).rows.length, 2);
  });
  console.log('PostgreSQL local isolado: migração, preservação das keys antigas, produto, cadastro, HWID e validade passaram.');
} finally { await db.close(); }


