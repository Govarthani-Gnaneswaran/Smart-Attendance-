import { defineConfig } from 'drizzle-kit';
import * as dotenv from 'dotenv';

dotenv.config();

const sqlHost = process.env['SQL_HOST'];
const sqlDbName = process.env['SQL_DB_NAME'];
const isUnixSocket = Boolean(sqlHost && sqlHost.startsWith('/'));
const isLocalHost = sqlHost === 'localhost' || sqlHost === '127.0.0.1';
const sslEnv = (process.env['SQL_SSL'] ?? '').trim().toLowerCase();

const user = process.env['SQL_ADMIN_USER'] ?? (isUnixSocket ? undefined : process.env['SQL_USER']);
const password =
  process.env['SQL_ADMIN_PASSWORD'] ?? (isUnixSocket ? undefined : process.env['SQL_PASSWORD']);

if (!sqlHost) throw new Error('SQL_HOST must be set in environment variables.');
if (!sqlDbName) throw new Error('SQL_DB_NAME must be set in environment variables.');
if (!user) throw new Error('SQL_ADMIN_USER (or SQL_USER for remote hosts) must be set.');
if (!password) throw new Error('SQL_ADMIN_PASSWORD (or SQL_PASSWORD for remote hosts) must be set.');

const ssl =
  isUnixSocket || sslEnv === 'false'
    ? false
    : sslEnv === 'true' || !isLocalHost
      ? { rejectUnauthorized: false }
      : false;

export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  schemaFilter: ['public'],
  dbCredentials: {
    host: sqlHost,
    port: isUnixSocket ? undefined : Number(process.env['SQL_PORT'] || 5432),
    user,
    password,
    database: sqlDbName,
    ssl,
  },
  verbose: true,
});
