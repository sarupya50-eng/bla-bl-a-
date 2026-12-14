import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { ImapFlow } from 'imapflow';
import { simpleParser } from 'mailparser';
import nodemailer from 'nodemailer';
import QRCode from 'qrcode';

const root = path.dirname(fileURLToPath(import.meta.url));
const localEnvPath = path.join(root, '.env');
if (fs.existsSync(localEnvPath) && typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile(localEnvPath);
  } catch (err) {
    console.warn('Could not load .env file:', err instanceof Error ? err.message : String(err));
  }
}
const isProduction = process.env.NODE_ENV === 'production' || process.argv.includes('--production');
const apiOnly = process.env.API_ONLY === '1';

const argPortIndex = process.argv.indexOf('--port');
const cliPort = argPortIndex !== -1 ? Number(process.argv[argPortIndex + 1]) : NaN;
const envPort = Number(process.env.PORT);
const port = Number.isFinite(cliPort)
  ? cliPort
  : (!isProduction && (!Number.isFinite(envPort) || envPort === Number(process.env.NGINX_PORT || 8080)) ? 3000 : (envPort || 3000));

const dbPath = path.resolve(process.env.DATABASE_PATH || path.join(root, 'data', 'purrlix.sqlite'));
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL COLLATE NOCASE UNIQUE,
    password_salt TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    display_name TEXT NOT NULL DEFAULT '',
    avatar TEXT NOT NULL DEFAULT '',
    discord_name TEXT NOT NULL DEFAULT '',
    billing_email TEXT NOT NULL DEFAULT '',
    currency TEXT NOT NULL DEFAULT 'INR',
    renewal_reminders INTEGER NOT NULL DEFAULT 1,
    order_notifications INTEGER NOT NULL DEFAULT 1,
    two_factor INTEGER NOT NULL DEFAULT 0,
    is_admin INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    admin_unlocked INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS sessions_expiry_idx ON sessions(expires_at);

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_no TEXT NOT NULL UNIQUE,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL COLLATE NOCASE,
    discord_username TEXT NOT NULL DEFAULT '',
    items_json TEXT NOT NULL,
    description TEXT NOT NULL,
    base_amount_inr REAL NOT NULL,
    paise_tag INTEGER NOT NULL DEFAULT 0,
    exact_amount_inr REAL NOT NULL,
    payment_method TEXT NOT NULL DEFAULT 'UPI',
    crypto_coin TEXT NOT NULL DEFAULT '',
    crypto_amount TEXT NOT NULL DEFAULT '',
    crypto_address TEXT NOT NULL DEFAULT '',
    crypto_rate_inr REAL NOT NULL DEFAULT 0,
    payram_payment_id TEXT NOT NULL DEFAULT '',
    upi_uri TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'PENDING_PAYMENT',
    payment_ref TEXT NOT NULL DEFAULT '',
    verified_by TEXT NOT NULL DEFAULT '',
    is_custom INTEGER NOT NULL DEFAULT 0,
    expires_at TEXT NOT NULL,
    paid_at TEXT NOT NULL DEFAULT '',
    provisioned_at TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS orders_status_idx ON orders(status, expires_at);
  CREATE INDEX IF NOT EXISTS orders_email_idx ON orders(customer_email);

  CREATE TABLE IF NOT EXISTS verified_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tx_ref TEXT NOT NULL UNIQUE,
    source TEXT NOT NULL,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    amount_inr REAL NOT NULL DEFAULT 0,
    raw_meta TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS client_invoices (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
    invoice_no TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL,
    amount REAL NOT NULL,
    currency TEXT NOT NULL DEFAULT 'INR',
    method TEXT NOT NULL DEFAULT 'UPI',
    status TEXT NOT NULL DEFAULT 'PENDING',
    reference TEXT NOT NULL DEFAULT '',
    customer_name TEXT NOT NULL DEFAULT '',
    customer_email TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    paid_at TEXT NOT NULL DEFAULT '',
    server_id INTEGER
  );

  CREATE TABLE IF NOT EXISTS client_servers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    customer_email TEXT NOT NULL DEFAULT '',
    order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
    invoice_id INTEGER REFERENCES client_invoices(id) ON DELETE SET NULL,
    service TEXT NOT NULL,
    name TEXT NOT NULL,
    plan TEXT NOT NULL,
    location TEXT NOT NULL,
    ram TEXT NOT NULL,
    cpu TEXT NOT NULL,
    storage TEXT NOT NULL,
    address TEXT NOT NULL DEFAULT '',
    node_name TEXT NOT NULL DEFAULT '',
    panel_url TEXT NOT NULL DEFAULT '',
    panel_username TEXT NOT NULL DEFAULT '',
    credentials_note TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Provisioning',
    renewal_at TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS client_tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    ticket_no TEXT NOT NULL UNIQUE,
    subject TEXT NOT NULL,
    category TEXT NOT NULL,
    server_name TEXT NOT NULL DEFAULT '',
    details TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Open',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS email_otps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL COLLATE NOCASE,
    purpose TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    expires_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS email_otps_lookup_idx ON email_otps(email, purpose);

  CREATE TABLE IF NOT EXISTS coupons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE COLLATE NOCASE,
    discount_type TEXT NOT NULL DEFAULT 'PERCENT',
    discount_value REAL NOT NULL DEFAULT 0,
    applies_to TEXT NOT NULL DEFAULT 'ALL',
    min_order_inr REAL NOT NULL DEFAULT 0,
    max_discount_inr REAL NOT NULL DEFAULT 0,
    max_uses INTEGER NOT NULL DEFAULT 0,
    used_count INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    expires_at TEXT NOT NULL DEFAULT '',
    created_by TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS coupons_code_idx ON coupons(code);

  CREATE TABLE IF NOT EXISTS free_bot_claims (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    discord_id TEXT NOT NULL UNIQUE,
    discord_username TEXT NOT NULL DEFAULT '',
    discord_avatar TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
    server_id INTEGER REFERENCES client_servers(id) ON DELETE SET NULL,
    runtime TEXT NOT NULL,
    server_name TEXT NOT NULL DEFAULT '',
    panel_username TEXT NOT NULL DEFAULT '',
    joined_guild INTEGER NOT NULL DEFAULT 0,
    feedback_id INTEGER,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS feedbacks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    discord_id TEXT NOT NULL DEFAULT '',
    discord_username TEXT NOT NULL DEFAULT '',
    discord_avatar TEXT NOT NULL DEFAULT '',
    author_name TEXT NOT NULL DEFAULT '',
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    rating INTEGER NOT NULL DEFAULT 5,
    message TEXT NOT NULL,
    service TEXT NOT NULL DEFAULT 'Free Bot Hosting',
    runtime TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT 'site',
    discord_message_id TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS feedbacks_discord_idx ON feedbacks(discord_id);
  CREATE UNIQUE INDEX IF NOT EXISTS feedbacks_discord_msg_idx ON feedbacks(discord_message_id) WHERE discord_message_id != '';
`);

// Lightweight additive migrations keep pre-existing SQLite files compatible.
function ensureColumn(table: string, column: string, definition: string) {
  const cols = new Set(
    (db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map((c) => c.name),
  );
  if (!cols.has(column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}
ensureColumn('users', 'is_admin', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('users', 'email_verified', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('sessions', 'admin_unlocked', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('client_invoices', 'order_id', 'INTEGER');
ensureColumn('client_invoices', 'customer_name', "TEXT NOT NULL DEFAULT ''");
ensureColumn('client_invoices', 'customer_email', "TEXT NOT NULL DEFAULT ''");
ensureColumn('client_invoices', 'paid_at', "TEXT NOT NULL DEFAULT ''");
ensureColumn('client_servers', 'customer_email', "TEXT NOT NULL DEFAULT ''");
ensureColumn('client_servers', 'node_name', "TEXT NOT NULL DEFAULT ''");
ensureColumn('client_servers', 'panel_url', "TEXT NOT NULL DEFAULT ''");
ensureColumn('client_servers', 'panel_username', "TEXT NOT NULL DEFAULT ''");
ensureColumn('client_servers', 'credentials_note', "TEXT NOT NULL DEFAULT ''");
ensureColumn('orders', 'panel_username', "TEXT NOT NULL DEFAULT ''");
ensureColumn('orders', 'panel_password_enc', "TEXT NOT NULL DEFAULT ''");
ensureColumn('orders', 'public_base_url', "TEXT NOT NULL DEFAULT ''");
ensureColumn('orders', 'coupon_code', "TEXT NOT NULL DEFAULT ''");
ensureColumn('orders', 'discount_inr', 'REAL NOT NULL DEFAULT 0');
ensureColumn('coupons', 'target_plan', "TEXT NOT NULL DEFAULT ''");
ensureColumn('coupons', 'target_plan_label', "TEXT NOT NULL DEFAULT ''");
ensureColumn('free_bot_claims', 'panel_url', "TEXT NOT NULL DEFAULT ''");
ensureColumn('free_bot_claims', 'server_address', "TEXT NOT NULL DEFAULT ''");
ensureColumn('free_bot_claims', 'source', "TEXT NOT NULL DEFAULT 'website'");
ensureColumn('free_bot_claims', 'is_blacklisted', 'INTEGER NOT NULL DEFAULT 0');
ensureColumn('free_bot_claims', 'blacklist_reason', "TEXT NOT NULL DEFAULT ''");
ensureColumn('free_bot_claims', 'claim_status', "TEXT NOT NULL DEFAULT 'Active'");
db.exec("DELETE FROM client_servers WHERE order_id IN (SELECT id FROM orders WHERE status IN ('PENDING_PAYMENT', 'EXPIRED'))");

function runTransaction<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

// Authoritative server-side catalog & pricing (never trust client-submitted prices).
const RATES_PER_EUR = { EUR: 1, USD: 1.0935, INR: 100.859 };
const mcPriceInr = (usd: number, feeInr: number) => Math.round((usd / RATES_PER_EUR.USD) * RATES_PER_EUR.INR) + feeInr;

type CatalogEntry = {
  id: string;
  service: string;
  title: string;
  priceInr: number;
  ram: string;
  cpu: string;
  storage: string;
  allowedLocations: string[];
};

const CATALOG = new Map<string, CatalogEntry>();

const mcTiers = [
  {
    key: 'budget',
    label: 'Budget',
    fee: 50,
    locations: ['Ghaziabad, India', 'Narasapuram, India'],
    names: ['Moss', 'Cave', 'Grove', 'Summit', 'Aurora', 'Ender'],
    prices: [0.99, 1.99, 3.99, 6.99, 9.99, 12.99],
  },
  {
    key: 'performance',
    label: 'Performance',
    fee: 50,
    locations: ['Noida, India'],
    names: ['Breeze', 'Current', 'Surge', 'Tempest', 'Stratos'],
    prices: [1.49, 2.99, 5.99, 9.99, 14.99],
  },
  {
    key: 'deluxe',
    label: 'Deluxe',
    fee: 100,
    locations: ['USA', 'Netherlands'],
    names: ['Cobalt', 'Violet', 'Prism', 'Nebula', 'Supernova', 'Cosmos'],
    prices: [1.99, 3.99, 7.99, 13.99, 19.99, 25.99],
  },
];
const mcSpecs = [[4, 150, 20], [8, 250, 35], [12, 350, 50], [24, 600, 100], [32, 800, 150], [48, 1200, 200]];

for (const tier of mcTiers) {
  tier.names.forEach((name, idx) => {
    const [ram, cpu, storage] = mcSpecs[idx];
    const priceInr = mcPriceInr(tier.prices[idx], tier.fee);
    for (const loc of tier.locations) {
      CATALOG.set(`mc-${tier.key}-${name}-${loc}`, {
        id: `mc-${tier.key}-${name}-${loc}`,
        service: `Minecraft · ${tier.label}`,
        title: name,
        priceInr,
        ram: `${ram} GB`,
        cpu: `${cpu}%`,
        storage: `${storage} GB NVMe`,
        allowedLocations: tier.locations,
      });
    }
    // Also support QuickBuilder key format: builder-Minecraft-${name}-${loc}
    for (const loc of tier.locations) {
      CATALOG.set(`builder-Minecraft-${name}-${loc}`, {
        id: `builder-Minecraft-${name}-${loc}`,
        service: `Minecraft · ${tier.label}`,
        title: name,
        priceInr,
        ram: `${ram} GB`,
        cpu: `${cpu}%`,
        storage: `${storage} GB NVMe`,
        allowedLocations: tier.locations,
      });
    }
  });
}

const vpsSpecs = [
  { name: 'Core', ram: 12, cores: 2, disk: 120, regular: 700, budget: 550 },
  { name: 'Vector', ram: 16, cores: 4, disk: 160, regular: 900, budget: 700 },
  { name: 'Vertex', ram: 24, cores: 4, disk: 250, regular: 1100, budget: 870 },
  { name: 'Apex', ram: 32, cores: 4, disk: 320, regular: 1300, budget: 950 },
  { name: 'Titan', ram: 48, cores: 6, disk: 480, regular: 1500, budget: 1150 },
  { name: 'Hyperion', ram: 64, cores: 8, disk: 640, regular: 1700, budget: 1350 },
];

for (const plan of vpsSpecs) {
  for (const loc of ['Mumbai, India']) {
    const entry: CatalogEntry = {
      id: `vps-premium-${plan.name}-${loc}`,
      service: 'Premium VPS',
      title: `VPS ${plan.name}`,
      priceInr: plan.regular,
      ram: `${plan.ram} GB`,
      cpu: `${plan.cores} cores`,
      storage: `${plan.disk} GB NVMe`,
      allowedLocations: ['Mumbai, India'],
    };
    CATALOG.set(entry.id, entry);
    CATALOG.set(`builder-Cloud VPS-${plan.name}-${loc}`, entry);
  }
  for (const loc of ['India', 'USA']) {
    const entry: CatalogEntry = {
      id: `vps-budget-${plan.name}-${loc}`,
      service: 'Budget VPS',
      title: `VPS ${plan.name}`,
      priceInr: plan.budget,
      ram: `${plan.ram} GB`,
      cpu: `${plan.cores} cores`,
      storage: `${plan.disk} GB NVMe`,
      allowedLocations: ['India', 'USA'],
    };
    CATALOG.set(entry.id, entry);
    CATALOG.set(`builder-Cloud VPS-${plan.name}-${loc}`, entry);
  }
}

const botSpecs = [
  { name: 'Starter', ram: 4, cpu: 150, disk: 10, price: 59 },
  { name: 'Standard', ram: 8, cpu: 200, disk: 20, price: 129 },
  { name: 'Advanced', ram: 24, cpu: 300, disk: 50, price: 239 },
  { name: 'Performance', ram: 32, cpu: 800, disk: 100, price: 350 },
];

for (const plan of botSpecs) {
  const entry: CatalogEntry = {
    id: `bot-${plan.name.toLowerCase()}`,
    service: 'Bot Hosting',
    title: `Bot ${plan.name}`,
    priceInr: plan.price,
    ram: `${plan.ram} GB`,
    cpu: `${plan.cpu}%`,
    storage: `${plan.disk} GB SSD`,
    allowedLocations: ['America'],
  };
  CATALOG.set(entry.id, entry);
  for (const loc of ['America', 'Ghaziabad, India', 'Mumbai, India']) {
    CATALOG.set(`builder-Bot Hosting-${plan.name}-${loc}`, entry);
  }
}

CATALOG.set('bot-free', {
  id: 'bot-free',
  service: 'Bot Hosting · Free',
  title: 'Free 1 GB Bot',
  priceInr: 0,
  ram: '1 GB',
  cpu: '100%',
  storage: '5 GB SSD',
  allowedLocations: ['America'],
});

const ADDONS: Record<string, { id: string; title: string; service: string; priceInr: number }> = {
  'addon-dedicated-ip': { id: 'addon-dedicated-ip', title: 'Dedicated IPv4 Address', service: 'Add-on', priceInr: 149 },
  'addon-extra-backups': { id: 'addon-extra-backups', title: 'Extra Daily Backups (+3 slots)', service: 'Add-on', priceInr: 79 },
  'addon-priority-setup': { id: 'addon-priority-setup', title: 'Priority Setup & Optimization', service: 'Add-on', priceInr: 99 },
  'dedicated-ip': { id: 'addon-dedicated-ip', title: 'Dedicated IPv4 Address', service: 'Add-on', priceInr: 149 },
  'extra-backups': { id: 'addon-extra-backups', title: 'Extra Daily Backups (+3 slots)', service: 'Add-on', priceInr: 79 },
  'priority-setup': { id: 'addon-priority-setup', title: 'Priority Setup & Optimization', service: 'Add-on', priceInr: 99 },
};
for (const [catalogKey, addon] of Object.entries(ADDONS)) {
  CATALOG.set(catalogKey, {
    id: addon.id,
    service: addon.service,
    title: addon.title,
    priceInr: addon.priceInr,
    ram: 'Add-on',
    cpu: 'Add-on',
    storage: 'Included',
    allowedLocations: ['Global'],
  });
}

type CatalogPlanOption = {
  planKey: string;
  scope: 'BOTS' | 'MINECRAFT' | 'VPS';
  service: string;
  title: string;
  label: string;
  priceInr: number;
  ram: string;
  cpu: string;
  storage: string;
};

const CATALOG_PLAN_MAP = new Map<string, CatalogPlanOption>();
for (const entry of CATALOG.values()) {
  if (entry.service === 'Add-on' || entry.id === 'bot-free') continue;
  const planKey = `${entry.service}::${entry.title}`;
  if (CATALOG_PLAN_MAP.has(planKey)) continue;
  const svc = entry.service.toLowerCase();
  const scope: 'BOTS' | 'MINECRAFT' | 'VPS' = svc.includes('bot') ? 'BOTS' : svc.includes('minecraft') ? 'MINECRAFT' : 'VPS';
  CATALOG_PLAN_MAP.set(planKey, {
    planKey,
    scope,
    service: entry.service,
    title: entry.title,
    label: `${entry.service} · ${entry.title}`,
    priceInr: entry.priceInr,
    ram: entry.ram,
    cpu: entry.cpu,
    storage: entry.storage,
  });
}
const CATALOG_PLANS: CatalogPlanOption[] = Array.from(CATALOG_PLAN_MAP.values());

const SUPPORTED_COINS = ['LTC', 'BTC', 'SOL', 'ETH', 'BNB', 'POL'] as const;
type CryptoCoin = (typeof SUPPORTED_COINS)[number];

const COIN_GECKO_IDS: Record<CryptoCoin, string> = {
  LTC: 'litecoin',
  BTC: 'bitcoin',
  SOL: 'solana',
  ETH: 'ethereum',
  BNB: 'binancecoin',
  POL: 'polygon-ecosystem-token',
};

const FALLBACK_CRYPTO_INR: Record<CryptoCoin, number> = {
  BTC: 8250000,
  ETH: 285000,
  SOL: 17800,
  BNB: 55400,
  LTC: 8600,
  POL: 46,
};

let rateCache: { rates: Record<CryptoCoin, number>; updatedAt: number } = {
  rates: { ...FALLBACK_CRYPTO_INR },
  updatedAt: 0,
};

async function getCryptoRatesInr(): Promise<Record<CryptoCoin, number>> {
  const now = Date.now();
  if (now - rateCache.updatedAt < 60_000) return rateCache.rates;
  try {
    const ids = Object.values(COIN_GECKO_IDS).join(',');
    const resp = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=inr`, {
      signal: AbortSignal.timeout(5000),
      headers: { Accept: 'application/json' },
    });
    if (resp.ok) {
      const json = (await resp.json()) as Record<string, { inr?: number }>;
      const next = { ...rateCache.rates };
      for (const coin of SUPPORTED_COINS) {
        const val = json[COIN_GECKO_IDS[coin]]?.inr;
        if (typeof val === 'number' && Number.isFinite(val) && val > 0) next[coin] = val;
      }
      rateCache = { rates: next, updatedAt: now };
    }
  } catch {
    // Keep last known / fallback rates if external price feed is temporarily unreachable.
  }
  return rateCache.rates;
}

function getCryptoAddress(coin: CryptoCoin): string {
  const envKey = `CRYPTO_ADDRESS_${coin}`;
  return (process.env[envKey] || '').trim();
}

function formatCryptoAmount(inrAmount: number, rateInr: number, coin: CryptoCoin): string {
  const decimals = coin === 'BTC' || coin === 'ETH' ? 8 : 6;
  const raw = inrAmount / Math.max(rateInr, 0.01);
  return raw.toFixed(decimals);
}

function buildCryptoUri(coin: CryptoCoin, address: string, amount: string): string {
  if (!address) return '';
  switch (coin) {
    case 'BTC': return `bitcoin:${address}?amount=${amount}`;
    case 'LTC': return `litecoin:${address}?amount=${amount}`;
    case 'SOL': return `solana:${address}?amount=${amount}`;
    case 'ETH': return `ethereum:${address}?value=${amount}`;
    case 'BNB': return `bnb:${address}?amount=${amount}`;
    case 'POL': return `polygon:${address}?amount=${amount}`;
  }
}

function buildUpiUri(amountInr: number, orderNo: string): { upiUri: string; upiConfigured: boolean } {
  const upiId = (process.env.UPI_ID || '').trim();
  const payeeName = (process.env.PAYEE_NAME || 'Purrlix Hosting').trim();
  const effectiveVpa = upiId || 'merchant@upi';
  const params = new URLSearchParams({
    pa: effectiveVpa,
    pn: payeeName,
    am: amountInr.toFixed(2),
    cu: 'INR',
    tn: `Purrlix ${orderNo}`,
    tr: orderNo,
  });
  return {
    upiUri: `upi://pay?${params.toString()}`,
    upiConfigured: Boolean(upiId),
  };
}

function buildUpiAppLinks(upiUri: string) {
  const query = upiUri.includes('?') ? upiUri.split('?')[1] : '';
  return {
    gpay: `tez://upi/pay?${query}`,
    phonepe: `phonepe://pay?${query}`,
    paytm: `paytmmp://pay?${query}`,
    bhim: `bhim://upi/pay?${query}`,
    fampay: upiUri,
    generic: upiUri,
  };
}

async function makeQrDataUrl(text: string): Promise<string> {
  if (!text) return '';
  return QRCode.toDataURL(text, {
    width: 260,
    margin: 2,
    color: { dark: '#11071a', light: '#ffffff' },
  });
}

// --- Express App & Security Middleware ---
const app = express();
app.disable('x-powered-by');
const trustProxyEnabled =
  process.env.TRUST_PROXY !== '0' &&
  process.env.TRUST_PROXY !== 'false' &&
  (process.env.TRUST_PROXY === '1' || process.env.TRUST_PROXY === 'true' || !isProduction);
if (trustProxyEnabled) app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
  crossOriginOpenerPolicy: false,
  crossOriginResourcePolicy: false,
  xFrameOptions: false,
  hsts: isProduction ? undefined : false,
}));
app.use(express.json({ limit: '64kb', type: 'application/json' }));
app.use(cookieParser());

const cookieName = 'purrlix.sid';
const sessionMaxAge = 30 * 24 * 60 * 60 * 1000;

type UserRow = {
  id: number;
  email: string;
  salt?: string;
  hash?: string;
  createdAt: string;
  name: string;
  avatar: string;
  discordName: string;
  billingEmail: string;
  currency: string;
  renewalReminders: number;
  orderNotifications: number;
  twoFactor: number;
  isAdmin: number;
  emailVerified: number;
  adminUnlocked?: number;
};

const sessionLookupStmt = db.prepare(`
  SELECT
    users.id, users.email, users.created_at AS createdAt,
    users.display_name AS name, users.avatar, users.discord_name AS discordName,
    users.billing_email AS billingEmail, users.currency,
    users.renewal_reminders AS renewalReminders,
    users.order_notifications AS orderNotifications,
    users.two_factor AS twoFactor,
    users.is_admin AS isAdmin,
    users.email_verified AS emailVerified,
    sessions.admin_unlocked AS adminUnlocked
  FROM sessions
  JOIN users ON users.id = sessions.user_id
  WHERE sessions.token_hash = ? AND sessions.expires_at > ?
`);

const deleteSessionStmt = db.prepare('DELETE FROM sessions WHERE token_hash = ?');
const saveSessionStmt = db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at, admin_unlocked) VALUES (?, ?, ?, ?, ?)');
const findUserByEmailStmt = db.prepare(`
  SELECT
    id, email, password_salt AS salt, password_hash AS hash,
    created_at AS createdAt, display_name AS name, avatar,
    discord_name AS discordName, billing_email AS billingEmail, currency,
    renewal_reminders AS renewalReminders, order_notifications AS orderNotifications,
    two_factor AS twoFactor, is_admin AS isAdmin, email_verified AS emailVerified
  FROM users WHERE email = ?
`);

function getConfiguredAdminEmail(): string {
  return (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
}

function isUserAdmin(email: string, isAdminFlag?: number): boolean {
  const adminEmail = getConfiguredAdminEmail();
  if (adminEmail) {
    return email.trim().toLowerCase() === adminEmail;
  }
  return Boolean(isAdminFlag);
}

const publicUser = (user: UserRow) => {
  const admin = isUserAdmin(user.email, user.isAdmin);
  const autoUnlockedByEmail = admin && Boolean(getConfiguredAdminEmail()) && !getConfiguredAdminToken();
  return {
    id: user.id,
    email: user.email,
    createdAt: user.createdAt,
    name: user.name || user.email.split('@')[0],
    avatar: user.avatar || '',
    discordName: user.discordName || '',
    billingEmail: user.billingEmail || user.email,
    currency: user.currency || 'INR',
    renewalReminders: !!user.renewalReminders,
    orderNotifications: !!user.orderNotifications,
    twoFactor: !!user.twoFactor,
    isAdmin: admin,
    emailVerified: !!user.emailVerified,
    adminUnlocked: admin && (Boolean(user.adminUnlocked) || autoUnlockedByEmail),
  };
};

const hashToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');
const passwordHash = (password: string, salt: string) =>
  new Promise<string>((resolve, reject) => {
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (err, key) =>
      err ? reject(err) : resolve(key.toString('hex')),
    );
  });

function ensureConfiguredAdminAccount() {
  const adminEmail = getConfiguredAdminEmail();
  const adminPassword = (process.env.ADMIN_PASSWORD || '').trim();
  if (!adminEmail) return;

  const existing = findUserByEmailStmt.get(adminEmail) as UserRow | undefined;
  if (!existing) {
    const salt = crypto.randomBytes(16).toString('hex');
    const secret = adminPassword || crypto.randomBytes(24).toString('base64url');
    const hash = crypto.scryptSync(secret, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }).toString('hex');
    db.prepare(
      'INSERT OR IGNORE INTO users (email, password_salt, password_hash, created_at, display_name, billing_email, is_admin, email_verified) VALUES (?, ?, ?, ?, ?, ?, 1, 1)',
    ).run(adminEmail, salt, hash, new Date().toISOString(), adminEmail.split('@')[0], adminEmail);
    return;
  }

  db.prepare('UPDATE users SET is_admin = 1, email_verified = 1 WHERE id = ?').run(existing.id);
  if (adminPassword) {
    const currentActual = crypto
      .scryptSync(adminPassword, existing.salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 })
      .toString('hex');
    const matches = crypto.timingSafeEqual(Buffer.from(currentActual, 'hex'), Buffer.from(existing.hash, 'hex'));
    if (!matches) {
      const salt = crypto.randomBytes(16).toString('hex');
      const hash = crypto.scryptSync(adminPassword, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }).toString('hex');
      db.prepare('UPDATE users SET password_salt = ?, password_hash = ? WHERE id = ?').run(salt, hash, existing.id);
    }
  }
}
ensureConfiguredAdminAccount();

const demoLoginEnabled = process.env.DEMO_LOGIN === '1' || process.env.DEMO_LOGIN === 'true';

if (demoLoginEnabled && !findUserByEmailStmt.get('demo@purrlix.gg')) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync('PurrlixDemo2026', salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }).toString('hex');
  const createdAt = new Date().toISOString();
  const userRes = db
    .prepare('INSERT INTO users (email, password_salt, password_hash, created_at, display_name, billing_email, discord_name) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run('demo@purrlix.gg', salt, hash, createdAt, 'Purrlix Demo', 'demo-billing@purrlix.gg', 'PurrlixDemo');
  const userId = Number(userRes.lastInsertRowid);
  const renewAt = new Date(Date.now() + 21 * 86400000).toISOString();
  const invRes = db
    .prepare('INSERT INTO client_invoices (user_id, invoice_no, description, amount, currency, method, status, reference, customer_name, customer_email, created_at, paid_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(userId, 'INV-PX-DEMO01', 'Minecraft · Budget · Aurora', 399, 'INR', 'UPI', 'PAID', 'UTR-DEMO-2041', 'Purrlix Demo', 'demo@purrlix.gg', createdAt, createdAt);
  db.prepare('INSERT INTO client_servers (user_id, customer_email, invoice_id, service, name, plan, location, ram, cpu, storage, address, node_name, panel_url, panel_username, status, renewal_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(userId, 'demo@purrlix.gg', invRes.lastInsertRowid, 'Minecraft · Budget', 'Aurora SMP', 'Aurora', 'Ghaziabad, India', '8 GB', '250%', '35 GB NVMe', 'aurora.purrlix.node:25565', 'in-gzb-01.purrlix.node', 'https://panel.purrlix.online/', 'demo_aurora', 'Active', renewAt, createdAt);
  db.prepare('INSERT INTO client_tickets (user_id, ticket_no, subject, category, server_name, details, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(userId, 'TKT-DEMO-1001', 'Adjust server configuration', 'Technical', 'Aurora SMP', 'Demo support conversation for showing the customer ticket list.', 'Open', createdAt);
}

function readCookie(req: Request, name: string): string | null {
  const part = (req.headers.cookie || '')
    .split(';')
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${name}=`));
  return part ? part.slice(name.length + 1) : null;
}

function isHttpsRequest(req: Request): boolean {
  const fwdProto = (req.get('x-forwarded-proto') || '').split(',')[0].trim().toLowerCase();
  const origin = (req.get('origin') || '').toLowerCase();
  const referer = (req.get('referer') || '').toLowerCase();
  return req.secure || fwdProto === 'https' || origin.startsWith('https://') || referer.startsWith('https://');
}

function readSessionToken(req: Request): string | null {
  const cookieToken = readCookie(req, cookieName);
  if (cookieToken) return cookieToken;
  const headerToken = (req.get('x-purrlix-session') || '').trim();
  return headerToken || null;
}

function setSessionCookie(req: Request, res: Response, token: string) {
  const maxAge = Math.floor(sessionMaxAge / 1000);
  const https = isHttpsRequest(req);
  const cookieAttrs = https
    ? 'Path=/; HttpOnly; Secure; SameSite=None; Partitioned'
    : 'Path=/; HttpOnly; SameSite=Lax';
  res.setHeader('Set-Cookie', `${cookieName}=${token}; ${cookieAttrs}; Max-Age=${maxAge}`);
}

function clearSessionCookie(req: Request, res: Response) {
  const https = isHttpsRequest(req);
  const cookieAttrs = https
    ? 'Path=/; HttpOnly; Secure; SameSite=None; Partitioned'
    : 'Path=/; HttpOnly; SameSite=Lax';
  res.setHeader('Set-Cookie', `${cookieName}=; ${cookieAttrs}; Max-Age=0`);
}

function sessionUser(req: Request): UserRow | null {
  const token = readSessionToken(req);
  return token ? ((sessionLookupStmt.get(hashToken(token), Date.now()) as UserRow | undefined) || null) : null;
}

function issueSession(req: Request, res: Response, userId: number, adminUnlocked = 0): string {
  const token = crypto.randomBytes(32).toString('base64url');
  const now = Date.now();
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
  saveSessionStmt.run(hashToken(token), userId, now + sessionMaxAge, now, adminUnlocked);
  setSessionCookie(req, res, token);
  return token;
}

function sameOrigin(req: Request, res: Response, next: NextFunction) {
  const origin = req.get('origin');
  if (origin) {
    try {
      const expectedHost = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
      if (new URL(origin).host !== expectedHost) {
        res.status(403).json({ error: 'Request origin is not allowed.' });
        return;
      }
    } catch {
      res.status(403).json({ error: 'Request origin is not allowed.' });
      return;
    }
  }
  next();
}

const attemptWindows = new Map<string, { count: number; until: number }>();
function limitAuthAttempts(req: Request, res: Response, next: NextFunction) {
  const now = Date.now();
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  let state = attemptWindows.get(key);
  if (!state || state.until <= now) state = { count: 0, until: now + 15 * 60 * 1000 };
  state.count += 1;
  attemptWindows.set(key, state);
  if (attemptWindows.size > 2000) {
    for (const [ip, window] of attemptWindows) if (window.until <= now) attemptWindows.delete(ip);
  }
  if (state.count > 20) {
    res.status(429).json({ error: 'Too many attempts. Please wait a little and try again.' });
    return;
  }
  next();
}

const publicOrderWindows = new Map<string, { count: number; until: number }>();
function limitPublicOrders(req: Request, res: Response, next: NextFunction) {
  const now = Date.now();
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  let state = publicOrderWindows.get(key);
  if (!state || state.until <= now) state = { count: 0, until: now + 60 * 1000 };
  state.count += 1;
  publicOrderWindows.set(key, state);
  if (publicOrderWindows.size > 2000) {
    for (const [ip, window] of publicOrderWindows) if (window.until <= now) publicOrderWindows.delete(ip);
  }
  if (state.count > 90) {
    res.status(429).json({ error: 'Too many order requests. Please pause briefly and try again.' });
    return;
  }
  next();
}

function requireUser(req: Request, res: Response, next: NextFunction) {
  const user = sessionUser(req);
  if (!user) {
    res.status(401).json({ error: 'Please sign in to continue.' });
    return;
  }
  (req as Request & { clientUser: UserRow }).clientUser = user;
  next();
}

function getConfiguredAdminToken(): string {
  return (process.env.ADMIN_TOKEN || '').trim();
}

function getStoredAdminHash(): { salt: string; hash: string } | null {
  const row = db.prepare("SELECT value FROM app_settings WHERE key = 'admin_passcode_hash'").get() as { value: string } | undefined;
  if (!row) return null;
  try {
    return JSON.parse(row.value) as { salt: string; hash: string };
  } catch {
    return null;
  }
}

function constantTimeEqualsString(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

async function verifyAdminTokenValue(candidate: string): Promise<boolean> {
  if (!candidate) return false;
  const envToken = getConfiguredAdminToken();
  if (envToken) {
    return constantTimeEqualsString(candidate, envToken);
  }
  const stored = getStoredAdminHash();
  if (!stored) return false;
  const actual = await passwordHash(candidate, stored.salt);
  return crypto.timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(stored.hash, 'hex'));
}

async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const user = sessionUser(req);
  if (!user) {
    res.status(401).json({ error: 'Please sign in to access the Admin Queue.' });
    return;
  }
  if (!isUserAdmin(user.email, user.isAdmin)) {
    res.status(403).json({ error: 'Admin access is restricted to the configured admin Gmail account.' });
    return;
  }
  if (getConfiguredAdminEmail() && !getConfiguredAdminToken()) {
    (req as Request & { clientUser: UserRow }).clientUser = user;
    next();
    return;
  }
  const headerToken = (req.get('x-admin-token') || '').trim();
  const tokenValid = headerToken ? await verifyAdminTokenValue(headerToken) : false;
  if (!user.adminUnlocked && !tokenValid) {
    res.status(403).json({ error: 'Admin verification required.' });
    return;
  }
  (req as Request & { clientUser: UserRow }).clientUser = user;
  next();
}

// --- Order & Fulfillment Helpers ---
type OrderRow = {
  id: number;
  order_no: string;
  user_id: number | null;
  customer_name: string;
  customer_email: string;
  discord_username: string;
  items_json: string;
  description: string;
  base_amount_inr: number;
  paise_tag: number;
  exact_amount_inr: number;
  payment_method: string;
  crypto_coin: string;
  crypto_amount: string;
  crypto_address: string;
  crypto_rate_inr: number;
  payram_payment_id: string;
  upi_uri: string;
  status: string;
  payment_ref: string;
  verified_by: string;
  is_custom: number;
  panel_username: string;
  panel_password_enc: string;
  public_base_url: string;
  coupon_code: string;
  discount_inr: number;
  expires_at: string;
  paid_at: string;
  provisioned_at: string;
  created_at: string;
};

type CouponRow = {
  id: number;
  code: string;
  discount_type: 'PERCENT' | 'FLAT_INR' | string;
  discount_value: number;
  applies_to: 'ALL' | 'BOTS' | 'MINECRAFT' | 'VPS' | string;
  target_plan: string;
  target_plan_label: string;
  min_order_inr: number;
  max_discount_inr: number;
  max_uses: number;
  used_count: number;
  is_active: number;
  expires_at: string;
  created_by: string;
  created_at: string;
};

function normalizeCouponCode(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24) : '';
}

function serializeCoupon(c: CouponRow) {
  const isExpired = Boolean(c.expires_at && new Date(c.expires_at).getTime() <= Date.now());
  const exhausted = c.max_uses > 0 && c.used_count >= c.max_uses;
  return {
    id: c.id,
    code: c.code,
    discountType: c.discount_type === 'FLAT_INR' ? 'FLAT_INR' : 'PERCENT',
    discountValue: Number(c.discount_value || 0),
    appliesTo: ['BOTS', 'MINECRAFT', 'VPS'].includes(c.applies_to) ? c.applies_to : 'ALL',
    targetPlan: c.target_plan || '',
    targetPlanLabel: c.target_plan_label || '',
    minOrderInr: Number(c.min_order_inr || 0),
    maxDiscountInr: Number(c.max_discount_inr || 0),
    maxUses: Number(c.max_uses || 0),
    usedCount: Number(c.used_count || 0),
    isActive: Boolean(c.is_active),
    isExpired,
    exhausted,
    expiresAt: c.expires_at,
    createdBy: c.created_by,
    createdAt: c.created_at,
  };
}

function resolveCatalogItemsFromRequest(rawItems: unknown[], rawAddons: unknown[]): { ok: true; items: OrderLineItem[] } | { ok: false; error: string } {
  const validatedItems: OrderLineItem[] = [];
  for (const raw of rawItems) {
    const item = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const rawKey = typeof item.catalogKey === 'string' && item.catalogKey.trim()
      ? item.catalogKey.trim()
      : typeof item.key === 'string'
        ? item.key.trim()
        : '';
    const fallbackBotKey = rawKey.startsWith('bot-') ? rawKey.split('-').slice(0, 2).join('-') : rawKey;
    const qty = Math.max(1, Math.min(5, Math.floor(Number(item.quantity) || 1)));
    const catalogItem = CATALOG.get(rawKey) || CATALOG.get(fallbackBotKey);
    if (!catalogItem) {
      return { ok: false, error: `Unrecognized plan selection (${rawKey || 'unknown'}). Please re-select your plan.` };
    }
    const loc = typeof item.location === 'string' && catalogItem.allowedLocations.includes(item.location)
      ? item.location
      : catalogItem.allowedLocations[0];
    const isBot = catalogItem.service.toLowerCase().includes('bot');
    const runtime = isBot ? normalizeBotRuntime(item.runtime) : undefined;
    validatedItems.push({
      id: catalogItem.id,
      service: catalogItem.service,
      title: catalogItem.title,
      location: loc,
      ...(runtime ? { runtime } : {}),
      priceInr: catalogItem.priceInr,
      ram: catalogItem.ram,
      cpu: catalogItem.cpu,
      storage: catalogItem.storage,
      quantity: qty,
    });
  }

  for (const addonId of rawAddons) {
    const id = typeof addonId === 'string' ? addonId.trim() : '';
    const addon = ADDONS[id];
    if (!addon) continue;
    validatedItems.push({
      id: addon.id,
      service: addon.service,
      title: addon.title,
      location: 'Included',
      priceInr: addon.priceInr,
      ram: 'Add-on',
      cpu: 'Add-on',
      storage: 'Included',
      quantity: 1,
    });
  }

  if (!validatedItems.some((item) => item.service !== 'Add-on')) {
    return { ok: false, error: 'Include at least one VPS, Minecraft, or Bot hosting plan in your order.' };
  }
  return { ok: true, items: validatedItems };
}

function evaluateCouponForItems(codeInput: string, items: OrderLineItem[]) {
  const code = normalizeCouponCode(codeInput);
  if (!code || code.length < 3) {
    return { ok: false as const, error: 'Enter a valid coupon code (3–24 characters).' };
  }
  const coupon = db.prepare('SELECT * FROM coupons WHERE code = ?').get(code) as CouponRow | undefined;
  if (!coupon) {
    return { ok: false as const, error: `Coupon "${code}" was not found.` };
  }
  if (!coupon.is_active) {
    return { ok: false as const, error: `Coupon "${coupon.code}" is currently paused.` };
  }
  if (coupon.expires_at && new Date(coupon.expires_at).getTime() <= Date.now()) {
    return { ok: false as const, error: `Coupon "${coupon.code}" has expired.` };
  }
  if (coupon.max_uses > 0 && coupon.used_count >= coupon.max_uses) {
    return { ok: false as const, error: `Coupon "${coupon.code}" has reached its maximum usage limit.` };
  }

  const subtotalInr = items.reduce((sum, item) => sum + item.priceInr * item.quantity, 0);
  if (coupon.min_order_inr > 0 && subtotalInr < coupon.min_order_inr) {
    return { ok: false as const, error: `Coupon "${coupon.code}" requires a minimum order of ₹${coupon.min_order_inr}.` };
  }

  const targetPlan = (coupon.target_plan || '').trim();
  const appliesTo = ['BOTS', 'MINECRAFT', 'VPS'].includes(coupon.applies_to) ? coupon.applies_to : 'ALL';
  const eligibleSubtotal = items
    .filter((item) => {
      if (item.service === 'Add-on') return false;
      if (targetPlan) {
        return `${item.service}::${item.title}` === targetPlan;
      }
      if (appliesTo === 'ALL') return true;
      const svc = item.service.toLowerCase();
      if (appliesTo === 'BOTS') return svc.includes('bot');
      if (appliesTo === 'MINECRAFT') return svc.includes('minecraft');
      if (appliesTo === 'VPS') return svc.includes('vps');
      return false;
    })
    .reduce((sum, item) => sum + item.priceInr * item.quantity, 0);

  if (eligibleSubtotal <= 0) {
    if (targetPlan) {
      const planName = coupon.target_plan_label || targetPlan.replace('::', ' · ');
      return { ok: false as const, error: `Coupon "${coupon.code}" is valid only for the ${planName} plan.` };
    }
    const targetName = appliesTo === 'BOTS' ? 'Bot Hosting' : appliesTo === 'MINECRAFT' ? 'Minecraft Hosting' : 'Cloud VPS';
    return { ok: false as const, error: `Coupon "${coupon.code}" applies only to ${targetName} plans.` };
  }

  let rawDiscount = coupon.discount_type === 'FLAT_INR'
    ? coupon.discount_value
    : (eligibleSubtotal * coupon.discount_value) / 100;

  if (targetPlan) {
    rawDiscount = Math.min(rawDiscount, eligibleSubtotal);
  }
  if (coupon.discount_type === 'PERCENT' && coupon.max_discount_inr > 0) {
    rawDiscount = Math.min(rawDiscount, coupon.max_discount_inr);
  }

  const discountInr = Math.max(0, Math.min(subtotalInr, Number(rawDiscount.toFixed(2))));
  const finalInr = Math.max(0, Number((subtotalInr - discountInr).toFixed(2)));
  const baseSummary = coupon.discount_type === 'FLAT_INR'
    ? `Flat ₹${coupon.discount_value} off`
    : `${coupon.discount_value}% off${coupon.max_discount_inr > 0 ? ` (up to ₹${coupon.max_discount_inr})` : ''}`;

  return {
    ok: true as const,
    coupon,
    subtotalInr,
    discountInr,
    finalInr,
    summary: coupon.target_plan_label ? `${baseSummary} · ${coupon.target_plan_label}` : baseSummary,
  };
}

function getPanelCipherKey(): Buffer {
  const fromEnv = (process.env.PANEL_SECRET_KEY || process.env.SESSION_SECRET || '').trim();
  if (fromEnv) return crypto.createHash('sha256').update(fromEnv).digest();
  const existing = db.prepare("SELECT value FROM app_settings WHERE key = 'internal_cipher_seed'").get() as { value: string } | undefined;
  let seed = existing?.value || '';
  if (!seed) {
    seed = crypto.randomBytes(32).toString('hex');
    db.prepare("INSERT OR REPLACE INTO app_settings (key, value) VALUES ('internal_cipher_seed', ?)").run(seed);
  }
  return crypto.createHash('sha256').update(seed).digest();
}

function encryptPanelSecret(plain: string): string {
  if (!plain) return '';
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getPanelCipherKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}.${tag.toString('hex')}.${enc.toString('hex')}`;
}

function decryptPanelSecret(packed: string): string {
  if (!packed) return '';
  const parts = packed.split('.');
  if (parts.length !== 3) return '';
  try {
    const iv = Buffer.from(parts[0], 'hex');
    const tag = Buffer.from(parts[1], 'hex');
    const enc = Buffer.from(parts[2], 'hex');
    const decipher = crypto.createDecipheriv('aes-256-gcm', getPanelCipherKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(enc), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

const BOT_RUNTIMES = ['Node.js', 'Python', 'Java', 'Go', 'Bun'] as const;
type BotRuntime = (typeof BOT_RUNTIMES)[number];

function normalizeBotRuntime(raw: unknown): BotRuntime {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase() : '';
  if (val.includes('python') || val === 'py') return 'Python';
  if (val.includes('java') && !val.includes('script')) return 'Java';
  if (val === 'go' || val.includes('golang')) return 'Go';
  if (val.includes('bun')) return 'Bun';
  return 'Node.js';
}

function botRuntimeDefaults(runtime: BotRuntime): {
  envKeys: string[];
  spellMatchers: string[];
  dockerImage: string;
  startup: string;
  env: Record<string, string>;
} {
  switch (runtime) {
    case 'Python':
      return {
        envKeys: ['PANEL_BOT_SPELL_PYTHON', 'PANEL_BOT_EGG_PYTHON'],
        spellMatchers: ['python'],
        dockerImage: 'ghcr.io/ptero-eggs/yolks:python_3.13',
        startup: 'if [[ -d .git ]] && [[ "{{AUTO_UPDATE}}" == "1" ]]; then git pull; fi; if [[ ! -z "{{PY_PACKAGES}}" ]]; then pip install -U --prefix .local {{PY_PACKAGES}}; fi; if [[ -f /home/container/${REQUIREMENTS_FILE} ]]; then pip install -U --prefix .local -r ${REQUIREMENTS_FILE}; fi; /usr/local/bin/python /home/container/{{PY_FILE}}',
        env: { PY_FILE: 'app.py', REQUIREMENTS_FILE: 'requirements.txt', AUTO_UPDATE: '0', USER_UPLOAD: '1' },
      };
    case 'Java':
      return {
        envKeys: ['PANEL_BOT_SPELL_JAVA', 'PANEL_BOT_EGG_JAVA'],
        spellMatchers: ['java'],
        dockerImage: 'ghcr.io/ptero-eggs/yolks:java_8',
        startup: 'java -Dterminal.jline=false -Dterminal.ansi=true -jar {{JARFILE}}',
        env: { JARFILE: 'bot.jar' },
      };
    case 'Go':
      return {
        envKeys: ['PANEL_BOT_SPELL_GO', 'PANEL_BOT_EGG_GO'],
        spellMatchers: ['discordgo', 'golang', 'go'],
        dockerImage: 'quay.io/parkervcp/pterodactyl-images:base_debian',
        startup: './${EXECUTABLE}',
        env: { GO_PACKAGE: 'bot', EXECUTABLE: 'bot' },
      };
    case 'Bun':
      return {
        envKeys: ['PANEL_BOT_SPELL_BUN', 'PANEL_BOT_EGG_BUN'],
        spellMatchers: ['bun'],
        dockerImage: 'ghcr.io/ptero-eggs/yolks:bun_latest',
        startup: 'if [[ -d .git ]] && [[ {{AUTO_UPDATE}} == "1" ]]; then git pull; fi; if [[ ! -z ${BUN_PACKAGES} ]]; then bun install ${BUN_PACKAGES}; fi; bun run /home/container/${MAIN_FILE}',
        env: { MAIN_FILE: 'index.js', AUTO_UPDATE: '0', USER_UPLOAD: '1' },
      };
    case 'Node.js':
    default:
      return {
        envKeys: ['PANEL_BOT_SPELL_NODEJS', 'PANEL_BOT_EGG_NODEJS'],
        spellMatchers: ['node.js', 'nodejs', 'node'],
        dockerImage: 'ghcr.io/ptero-eggs/yolks:nodejs_25',
        startup: 'if [[ -d .git ]] && [[ {{AUTO_UPDATE}} == "1" ]]; then git pull; fi; if [[ ! -z ${NODE_PACKAGES} ]]; then /usr/local/bin/npm install ${NODE_PACKAGES}; fi; if [ -f /home/container/package.json ]; then /usr/local/bin/npm install; fi; /usr/local/bin/node /home/container/${MAIN_FILE}',
        env: { MAIN_FILE: 'index.js', AUTO_UPDATE: '0', USER_UPLOAD: '1' },
      };
  }
}

type OrderLineItem = {
  id: string;
  service: string;
  title: string;
  customName?: string;
  location: string;
  runtime?: BotRuntime;
  priceInr: number;
  ram: string;
  cpu: string;
  storage: string;
  quantity: number;
};

function expireStaleOrders() {
  const nowIso = new Date().toISOString();
  const stale = db
    .prepare("SELECT id FROM orders WHERE status = 'PENDING_PAYMENT' AND expires_at <= ?")
    .all(nowIso) as Array<{ id: number }>;
  if (stale.length) {
    runTransaction(() => {
      db.prepare("UPDATE orders SET status = 'EXPIRED' WHERE status = 'PENDING_PAYMENT' AND expires_at <= ?").run(nowIso);
      db.prepare("UPDATE client_invoices SET status = 'EXPIRED' WHERE status = 'PENDING' AND order_id IN (SELECT id FROM orders WHERE status = 'EXPIRED')").run();
    });
  }
}

function defaultNodeForLocation(location: string, service: string): { node: string; port: number; panelUrl: string } {
  const l = location.toLowerCase();
  let node = 'global-01.purrlix.node';
  if (l.includes('mumbai')) node = 'in-bom-01.purrlix.node';
  else if (l.includes('ghaziabad')) node = 'in-gzb-01.purrlix.node';
  else if (l.includes('noida')) node = 'in-del-02.purrlix.node';
  else if (l.includes('narasapuram') || l.includes('india')) node = 'in-hyd-01.purrlix.node';
  else if (l.includes('thailand')) node = 'th-bkk-01.purrlix.node';
  else if (l.includes('netherlands')) node = 'eu-ams-01.purrlix.node';
  else if (l.includes('usa') || l.includes('america')) node = 'us-nyc-01.purrlix.node';

  const isMc = service.toLowerCase().includes('minecraft');
  const isVps = service.toLowerCase().includes('vps');
  const port = isMc ? crypto.randomInt(25566, 29999) : isVps ? 22 : crypto.randomInt(30100, 39999);
  const panelUrl = (process.env.PANEL_URL || 'https://panel.purrlix.online/').trim();
  return { node, port, panelUrl };
}

function maskEmail(email: string): string {
  const parts = email.split('@');
  if (parts.length !== 2) return '***';
  const local = parts[0];
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}***@${parts[1]}`;
}

async function sendDiscordOrderAlert(order: OrderRow, invoiceNo: string) {
  const token = (process.env.DISCORD_BOT_TOKEN || '').trim();
  const channelId = (process.env.DISCORD_ORDER_CHANNEL_ID || '').trim();
  if (!token || !channelId) return;

  const amountLabel =
    order.payment_method === 'COUPON'
      ? `₹0.00 (100% Coupon: ${order.coupon_code || 'FREE'})`
      : order.payment_method === 'CRYPTO' && order.crypto_amount
        ? `₹${order.exact_amount_inr.toFixed(2)} (${order.crypto_amount} ${order.crypto_coin})`
        : `₹${order.exact_amount_inr.toFixed(2)} (UPI)`;

  const isAutoBotOrder = order.status === 'ACTIVE';
  const embed = {
    title: isAutoBotOrder ? 'Purrlix Bot Order Paid & Auto-Created' : 'Purrlix Payment Confirmed — Manual Setup Required',
    color: isAutoBotOrder ? 0xaf25ff : 0xf59e0b,
    fields: [
      { name: 'Invoice ID', value: invoiceNo, inline: true },
      { name: 'Order ID', value: order.order_no, inline: true },
      {
        name: 'Payment Method',
        value: order.payment_method === 'COUPON'
          ? `100% Coupon (${order.coupon_code || 'FREE'})`
          : order.payment_method === 'CRYPTO'
            ? `Crypto (${order.crypto_coin})`
            : 'UPI (INR)',
        inline: true,
      },
      { name: 'Amount Paid', value: amountLabel, inline: true },
      { name: 'Customer', value: `${order.customer_name} (${order.customer_email})`, inline: true },
      { name: 'Discord', value: order.discord_username || 'Not provided', inline: true },
      { name: 'Purchased Plan(s)', value: order.description.slice(0, 1000), inline: false },
      { name: 'Fulfillment', value: isAutoBotOrder ? 'Auto-created on Panel' : 'Queued in Admin Queue (Minecraft / VPS manual setup)', inline: true },
      { name: 'Transaction Reference', value: order.payment_ref || 'Verified', inline: true },
    ],
    timestamp: new Date().toISOString(),
    footer: { text: 'Purrlix Automated Billing & Bot Auto-Provisioning' },
  };

  try {
    await fetch(`https://discord.com/api/v10/channels/${encodeURIComponent(channelId)}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bot ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ embeds: [embed] }),
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    console.warn('Discord alert dispatch failed:', err instanceof Error ? err.message : String(err));
  }
}

async function triggerProvisioningWebhook(
  order: OrderRow,
  invoiceNo: string,
  servers: Array<{ id: number; service: string; name: string; plan: string; location: string; ram: string; cpu: string; storage: string }>,
) {
  const webhookUrl = (process.env.PROVISION_WEBHOOK || '').trim();
  if (!webhookUrl) return null;
  try {
    const parsed = new URL(webhookUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) return null;
    const timestamp = String(Math.floor(Date.now() / 1000));
    const payload = JSON.stringify({
      event: 'order.paid',
      orderNo: order.order_no,
      invoiceNo,
      customerName: order.customer_name,
      customerEmail: order.customer_email,
      discordUsername: order.discord_username,
      amountInr: order.exact_amount_inr,
      paymentMethod: order.payment_method,
      servers,
    });
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Purrlix-Timestamp': timestamp,
    };
    const secret = (process.env.WEBHOOK_SECRET || '').trim();
    if (secret) {
      const sig = crypto.createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest('hex');
      headers['X-Purrlix-Signature'] = `sha256=${sig}`;
    }
    const resp = await fetch(parsed.toString(), {
      method: 'POST',
      headers,
      body: payload,
      signal: AbortSignal.timeout(8000),
    });
    if (resp.ok) {
      return (await resp.json().catch(() => null)) as {
        servers?: Array<{ id?: number; address?: string; nodeName?: string; panelUrl?: string; panelUsername?: string; credentialsNote?: string }>;
      } | null;
    }
  } catch (err) {
    console.warn('Provisioning webhook call failed:', err instanceof Error ? err.message : String(err));
  }
  return null;
}

// --- Outbound Mail System (SMTP / Nodemailer) & Email OTP ---
function escapeEmailHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getMailerConfig() {
  const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
  const resendFrom = (process.env.RESEND_FROM || 'Purrlix Hosting <hello@purrlix.store>').trim();
  const user = (process.env.SMTP_USER || process.env.IMAP_USER || '').trim();
  const host = (process.env.SMTP_HOST || (user ? 'smtp.gmail.com' : '')).trim();
  const rawPass = (process.env.SMTP_PASS || process.env.IMAP_PASS || '').trim();
  const pass = host.toLowerCase().includes('gmail.com') ? rawPass.replace(/\s+/g, '') : rawPass;
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE !== 'false' : port === 465;
  const from = (process.env.SMTP_FROM || (user ? `Purrlix Hosting <${user}>` : '')).trim();
  const smtpConfigured = Boolean(host && user && pass);
  const resendConfigured = Boolean(resendApiKey);
  return {
    configured: resendConfigured || smtpConfigured,
    resendConfigured,
    resendApiKey,
    resendFrom,
    smtpConfigured,
    host,
    port: Number.isFinite(port) ? port : 465,
    secure,
    user,
    pass,
    from,
  };
}

function isRequireEmailVerification(): boolean {
  return (process.env.REQUIRE_EMAIL_VERIFICATION === '1' || process.env.REQUIRE_EMAIL_VERIFICATION === 'true') && getMailerConfig().configured;
}

async function sendTransactionalEmail(to: string, subject: string, html: string, text: string): Promise<boolean> {
  const cfg = getMailerConfig();
  if (!cfg.configured) return false;
  const cleanTo = to.replace(/[\r\n]/g, '').trim();
  const cleanSubject = subject.replace(/[\r\n]+/g, ' ').trim();
  if (!cleanTo || !cleanSubject) return false;

  if (cfg.resendConfigured) {
    try {
      const resendResp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: cfg.resendFrom,
          to: [cleanTo],
          subject: cleanSubject,
          html,
          text,
        }),
        signal: AbortSignal.timeout(9000),
      });
      if (resendResp.ok) {
        return true;
      }
      const errBody = await resendResp.text().catch(() => '');
      console.warn('Resend API dispatch note:', resendResp.status, errBody.slice(0, 200));
    } catch (err) {
      console.warn('Resend API request failed:', err instanceof Error ? err.message : String(err));
    }
  }

  if (!cfg.smtpConfigured) return false;

  try {
    const transporter = nodemailer.createTransport({
      host: cfg.host,
      port: cfg.port,
      secure: cfg.secure,
      auth: { user: cfg.user, pass: cfg.pass },
    });
    await transporter.sendMail({
      from: cfg.from,
      to: cleanTo,
      subject: cleanSubject,
      text,
      html,
    });
    return true;
  } catch (err) {
    console.warn('SMTP email dispatch failed:', err instanceof Error ? err.message : String(err));
    return false;
  }
}

type OtpPurpose = 'register' | 'verify-email' | 'reset-password' | 'setup-link' | 'checkout-verify' | 'checkout-verified' | 'login';

function otpHash(purpose: OtpPurpose, email: string, code: string): string {
  return crypto.createHash('sha256').update(`${purpose}:${email.toLowerCase()}:${code.trim()}`).digest('hex');
}

function resolvePublicBaseUrl(req?: Request): string {
  const configured = (process.env.APP_BASE_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  if (!req) return '';
  const origin = (req.get('origin') || '').trim().replace(/\/+$/, '');
  if (origin && /^https?:\/\/[^/]+$/i.test(origin)) return origin;
  const host = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
  if (!host || /[\s/<>"']/.test(host)) return '';
  const proto = isHttpsRequest(req) ? 'https' : 'http';
  return `${proto}://${host}`;
}

function createPasswordSetupToken(email: string): string {
  const normalizedEmail = email.trim().toLowerCase();
  const token = crypto.randomBytes(24).toString('base64url');
  const now = Date.now();
  const expiresAt = now + 24 * 60 * 60 * 1000;
  db.prepare('DELETE FROM email_otps WHERE (email = ? AND purpose = ?) OR expires_at <= ?').run(normalizedEmail, 'setup-link', now);
  db.prepare('INSERT INTO email_otps (email, purpose, code_hash, attempts, expires_at, created_at) VALUES (?, ?, ?, 0, ?, ?)')
    .run(normalizedEmail, 'setup-link', otpHash('setup-link', normalizedEmail, token), expiresAt, now);
  return token;
}

function verifyPasswordSetupToken(email: string, token: string, consume = true): { ok: boolean; error?: string } {
  const normalizedEmail = email.trim().toLowerCase();
  const cleanToken = token.trim();
  if (cleanToken.length < 16 || cleanToken.length > 128) {
    return { ok: false, error: 'Invalid or expired password setup link.' };
  }
  const now = Date.now();
  const row = db
    .prepare('SELECT id, code_hash, attempts, expires_at FROM email_otps WHERE email = ? AND purpose = ? ORDER BY id DESC LIMIT 1')
    .get(normalizedEmail, 'setup-link') as { id: number; code_hash: string; attempts: number; expires_at: number } | undefined;

  if (!row || row.expires_at <= now) {
    return { ok: false, error: 'This password setup link has expired. Request a new one.' };
  }
  if (row.attempts >= 5) {
    return { ok: false, error: 'Too many invalid attempts. Request a new password setup link.' };
  }

  const candidateHash = otpHash('setup-link', normalizedEmail, cleanToken);
  const matches = crypto.timingSafeEqual(Buffer.from(candidateHash, 'hex'), Buffer.from(row.code_hash, 'hex'));
  if (!matches) {
    db.prepare('UPDATE email_otps SET attempts = attempts + 1 WHERE id = ?').run(row.id);
    return { ok: false, error: 'Invalid or expired password setup link.' };
  }
  if (consume) {
    db.prepare('DELETE FROM email_otps WHERE id = ?').run(row.id);
  }
  return { ok: true };
}

async function syncPanelCredentialsForEmail(params: {
  email: string;
  fullName: string;
  desiredUsername?: string;
  newPassword: string;
}): Promise<{ panelUrl: string; panelUsername: string; panelSynced: boolean }> {
  const normalizedEmail = params.email.trim().toLowerCase();
  const desiredUsername = (params.desiredUsername || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 32);
  const panelUrl = (process.env.PANEL_URL || 'https://panel.purrlix.online').trim().replace(/\/+$/, '');
  const apiKey = (process.env.PANEL_API_KEY || '').trim();

  const existingServer = db
    .prepare("SELECT panel_username FROM client_servers WHERE LOWER(customer_email) = ? AND panel_username != '' ORDER BY id DESC LIMIT 1")
    .get(normalizedEmail) as { panel_username: string } | undefined;
  const existingOrder = db
    .prepare("SELECT panel_username FROM orders WHERE LOWER(customer_email) = ? AND panel_username != '' ORDER BY id DESC LIMIT 1")
    .get(normalizedEmail) as { panel_username: string } | undefined;

  let resolvedUsername = desiredUsername || existingServer?.panel_username || existingOrder?.panel_username || '';
  let panelSynced = false;

  if (panelUrl && apiKey) {
    const headers = {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    };
    try {
      const lookupResp = await fetch(
        `${panelUrl}/api/admin/users?search=${encodeURIComponent(normalizedEmail)}&limit=25`,
        { headers, signal: AbortSignal.timeout(7000) },
      );
      if (lookupResp.ok) {
        const lookupJson = (await lookupResp.json().catch(() => null)) as {
          data?: { users?: Array<{ id?: number; uuid?: string; username?: string; email?: string }> };
        } | null;
        const existing = lookupJson?.data?.users?.find(
          (u) => u.email?.toLowerCase() === normalizedEmail,
        );
        if (existing?.uuid) {
          const patchPayload: Record<string, string> = { password: params.newPassword };
          if (desiredUsername.length >= 3) patchPayload.username = desiredUsername;
          const patchResp = await fetch(`${panelUrl}/api/admin/users/${encodeURIComponent(existing.uuid)}`, {
            method: 'PATCH',
            headers,
            body: JSON.stringify(patchPayload),
            signal: AbortSignal.timeout(7000),
          }).catch(() => null);
          if (patchResp?.ok) {
            panelSynced = true;
            resolvedUsername = desiredUsername.length >= 3 ? desiredUsername : (existing.username || resolvedUsername);
          }
        } else {
          const emailPrefix = normalizedEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'user';
          const candidateUsername = desiredUsername.length >= 3
            ? desiredUsername
            : resolvedUsername.length >= 3
              ? resolvedUsername
              : `px_${emailPrefix}_${crypto.randomBytes(2).toString('hex')}`;
          const { firstName, lastName } = splitCustomerName(params.fullName, normalizedEmail);
          const createResp = await fetch(`${panelUrl}/api/admin/users`, {
            method: 'PUT',
            headers,
            body: JSON.stringify({
              email: normalizedEmail,
              username: candidateUsername,
              first_name: firstName,
              last_name: lastName,
              password: params.newPassword,
            }),
            signal: AbortSignal.timeout(8000),
          }).catch(() => null);
          if (createResp?.ok) {
            panelSynced = true;
            resolvedUsername = candidateUsername;
          }
        }
      }
    } catch (err) {
      console.warn('FeatherPanel credential sync failed:', err instanceof Error ? err.message : String(err));
    }
  }

  const encryptedSecret = encryptPanelSecret(params.newPassword);
  runTransaction(() => {
    if (resolvedUsername) {
      db.prepare('UPDATE orders SET panel_username = ?, panel_password_enc = ? WHERE LOWER(customer_email) = ?')
        .run(resolvedUsername, encryptedSecret, normalizedEmail);
      db.prepare("UPDATE client_servers SET panel_username = ?, panel_url = CASE WHEN panel_url = '' THEN ? ELSE panel_url END WHERE LOWER(customer_email) = ?")
        .run(resolvedUsername, panelUrl, normalizedEmail);
    } else {
      db.prepare('UPDATE orders SET panel_password_enc = ? WHERE LOWER(customer_email) = ?')
        .run(encryptedSecret, normalizedEmail);
    }
  });

  return { panelUrl, panelUsername: resolvedUsername, panelSynced };
}

async function createAndSendOtp(email: string, purpose: OtpPurpose, baseUrlHint = ''): Promise<{ sent: boolean; expiresInMinutes: number }> {
  const normalizedEmail = email.trim().toLowerCase();
  const code = String(crypto.randomInt(100000, 999999));
  const now = Date.now();
  const expiresAt = now + 10 * 60 * 1000;

  db.prepare('DELETE FROM email_otps WHERE (email = ? AND purpose = ?) OR expires_at <= ?').run(normalizedEmail, purpose, now);
  db.prepare('INSERT INTO email_otps (email, purpose, code_hash, attempts, expires_at, created_at) VALUES (?, ?, ?, 0, ?, ?)')
    .run(normalizedEmail, purpose, otpHash(purpose, normalizedEmail, code), expiresAt, now);

  const label =
    purpose === 'reset-password'
      ? 'Set or Reset Your Password'
      : purpose === 'login'
        ? 'Sign In Verification Code'
        : purpose === 'checkout-verify'
          ? 'Verify Your Gmail Before Purchase'
          : purpose === 'register'
            ? 'Account Creation Verification'
            : 'Email Verification';

  const setupLink =
    purpose === 'reset-password' && baseUrlHint
      ? `${baseUrlHint}/?set_password=${encodeURIComponent(createPasswordSetupToken(normalizedEmail))}&email=${encodeURIComponent(normalizedEmail)}#set-password`
      : '';

  const setupButtonHtml = setupLink
    ? `<div style="margin:20px 0 12px;text-align:center"><a href="${escapeEmailHtml(setupLink)}" style="display:inline-block;padding:12px 24px;border-radius:10px;background:#af25ff;color:#ffffff;font-weight:700;font-size:14px;text-decoration:none">Set Password in One Click</a></div><p style="color:#a79ab8;font-size:12px;text-align:center">Or enter the 6-digit OTP below (expires in 10 minutes):</p>`
    : `<p style="color:#b7aec6;font-size:14px;line-height:1.6">Use the 6-digit code below${purpose === 'checkout-verify' ? ' to confirm your Gmail before paying. After purchase, we will email your tax invoice and a link to set your Control Panel ID &amp; password' : ''}. This code expires in 10 minutes.</p>`;

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:24px auto;padding:28px;background:#0e0916;color:#f4f5fb;border-radius:16px;border:1px solid #2b1d3d">
      <div style="font-size:12px;letter-spacing:.18em;color:#c054ff;font-weight:700">PURRLIX HOSTING</div>
      <h2 style="margin:10px 0 8px;color:#ffffff">${escapeEmailHtml(label)}</h2>
      ${setupButtonHtml}
      <div style="margin:20px 0;padding:16px 20px;border-radius:12px;background:#191026;border:1px solid #48276e;font-size:28px;font-weight:800;letter-spacing:.26em;text-align:center;color:#ffffff">${escapeEmailHtml(code)}</div>
      <p style="color:#857998;font-size:12px">Gmail: ${escapeEmailHtml(normalizedEmail)} · If you did not request this, you can safely ignore this email.</p>
    </div>`;
  const text = `Purrlix Hosting - ${label}\nGmail: ${normalizedEmail}\n\nVerification code: ${code}\nIt expires in 10 minutes.${setupLink ? `\n\nSet your password link: ${setupLink}` : ''}`;

  const sent = await sendTransactionalEmail(normalizedEmail, purpose === 'reset-password' ? 'Set Your Purrlix Password' : `Purrlix Verification Code: ${code}`, html, text);
  return { sent, expiresInMinutes: 10 };
}

function createCheckoutVerifiedToken(email: string): string {
  const normalizedEmail = email.trim().toLowerCase();
  const token = crypto.randomBytes(24).toString('base64url');
  const now = Date.now();
  const expiresAt = now + 30 * 60 * 1000;
  db.prepare('DELETE FROM email_otps WHERE (email = ? AND purpose = ?) OR expires_at <= ?').run(normalizedEmail, 'checkout-verified', now);
  db.prepare('INSERT INTO email_otps (email, purpose, code_hash, attempts, expires_at, created_at) VALUES (?, ?, ?, 0, ?, ?)')
    .run(normalizedEmail, 'checkout-verified', otpHash('checkout-verified', normalizedEmail, token), expiresAt, now);
  return token;
}

function verifyCheckoutVerifiedToken(email: string, token: string, consume = false): { ok: boolean; error?: string } {
  const normalizedEmail = email.trim().toLowerCase();
  const cleanToken = token.trim();
  if (cleanToken.length < 16 || cleanToken.length > 128) {
    return { ok: false, error: 'Verify your Gmail with the 6-digit code before purchasing.' };
  }
  const now = Date.now();
  const row = db
    .prepare('SELECT id, code_hash, expires_at FROM email_otps WHERE email = ? AND purpose = ? ORDER BY id DESC LIMIT 1')
    .get(normalizedEmail, 'checkout-verified') as { id: number; code_hash: string; expires_at: number } | undefined;
  if (!row || row.expires_at <= now) {
    return { ok: false, error: 'Your Gmail checkout verification expired. Send and verify a fresh 6-digit code.' };
  }
  const candidateHash = otpHash('checkout-verified', normalizedEmail, cleanToken);
  if (!crypto.timingSafeEqual(Buffer.from(candidateHash, 'hex'), Buffer.from(row.code_hash, 'hex'))) {
    return { ok: false, error: 'Verify your Gmail with the 6-digit code before purchasing.' };
  }
  if (consume) {
    db.prepare('DELETE FROM email_otps WHERE id = ?').run(row.id);
  }
  return { ok: true };
}

function verifyOtpCode(email: string, purpose: OtpPurpose, code: string): { ok: boolean; error?: string } {
  const normalizedEmail = email.trim().toLowerCase();
  const cleanCode = code.trim();
  if (!/^\d{6}$/.test(cleanCode)) {
    return { ok: false, error: 'Enter the 6-digit verification code sent to your email.' };
  }
  const now = Date.now();
  const row = db
    .prepare('SELECT id, code_hash, attempts, expires_at FROM email_otps WHERE email = ? AND purpose = ? ORDER BY id DESC LIMIT 1')
    .get(normalizedEmail, purpose) as { id: number; code_hash: string; attempts: number; expires_at: number } | undefined;

  if (!row || row.expires_at <= now) {
    return { ok: false, error: 'Verification code expired or not found. Request a new code.' };
  }
  if (row.attempts >= 5) {
    return { ok: false, error: 'Too many invalid code attempts. Request a new code.' };
  }

  const candidateHash = otpHash(purpose, normalizedEmail, cleanCode);
  const matches = crypto.timingSafeEqual(Buffer.from(candidateHash, 'hex'), Buffer.from(row.code_hash, 'hex'));
  if (!matches) {
    db.prepare('UPDATE email_otps SET attempts = attempts + 1 WHERE id = ?').run(row.id);
    return { ok: false, error: 'Invalid verification code.' };
  }
  db.prepare('DELETE FROM email_otps WHERE id = ?').run(row.id);
  return { ok: true };
}

// --- FeatherPanel / Pterodactyl Application API Integration ---
type PanelProvisionResult = {
  panelUserId?: number;
  panelUsername: string;
  panelUrl: string;
  tempPassword?: string;
  createdNewAccount: boolean;
  serverMap: Map<number, { address?: string; nodeName?: string; identifier?: string }>;
};

function splitCustomerName(fullName: string, email: string): { firstName: string; lastName: string } {
  const clean = fullName.trim() || email.split('@')[0];
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return { firstName: parts[0].slice(0, 40), lastName: 'Client' };
  return { firstName: parts[0].slice(0, 40), lastName: parts.slice(1).join(' ').slice(0, 40) };
}

async function provisionPanelAccountAndServers(
  order: OrderRow,
  servers: Array<{ id: number; service: string; name: string; plan: string; location: string; ram: string; cpu: string; storage: string }>,
): Promise<PanelProvisionResult | null> {
  // Only Bot Hosting orders use FeatherPanel auto-creation; Minecraft & VPS are deployed manually by staff.
  const botServers = servers.filter((srv) => srv.service.toLowerCase().includes('bot'));
  if (!botServers.length) return null;

  const panelUrl = (process.env.PANEL_URL || 'https://panel.purrlix.online').trim().replace(/\/+$/, '');
  const apiKey = (process.env.PANEL_API_KEY || '').trim();
  if (!panelUrl || !apiKey) return null;

  const headers = {
    Authorization: `Bearer ${apiKey}`,
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };

  let panelUserId: number | undefined;
  let panelUsername = '';
  let tempPassword: string | undefined;
  let createdNewAccount = false;

  let orderItems: OrderLineItem[] = [];
  try {
    orderItems = JSON.parse(order.items_json) as OrderLineItem[];
  } catch {
    orderItems = [];
  }

  const desiredUsername = (order.panel_username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 32);
  const desiredPassword = decryptPanelSecret(order.panel_password_enc);

  try {
    // 1. Check if FeatherPanel user already exists by email
    const lookupResp = await fetch(
      `${panelUrl}/api/admin/users?search=${encodeURIComponent(order.customer_email)}&limit=25`,
      { headers, signal: AbortSignal.timeout(7000) },
    );
    if (lookupResp.ok) {
      const lookupJson = (await lookupResp.json().catch(() => null)) as {
        data?: { users?: Array<{ id?: number; uuid?: string; username?: string; email?: string }> };
      } | null;
      const existing = lookupJson?.data?.users?.find(
        (u) => u.email?.toLowerCase() === order.customer_email.toLowerCase(),
      );
      if (existing?.id) {
        panelUserId = existing.id;
        panelUsername = existing.username || '';
        if (existing.uuid && (desiredUsername.length >= 3 || desiredPassword.length >= 8)) {
          const patchPayload: Record<string, string> = {};
          if (desiredUsername.length >= 3) patchPayload.username = desiredUsername;
          if (desiredPassword.length >= 8) patchPayload.password = desiredPassword;
          const patchResp = await fetch(`${panelUrl}/api/admin/users/${encodeURIComponent(existing.uuid)}`, {
            method: 'PATCH',
            headers,
            body: JSON.stringify(patchPayload),
            signal: AbortSignal.timeout(7000),
          }).catch(() => null);
          if (patchResp?.ok) {
            if (desiredUsername.length >= 3) panelUsername = desiredUsername;
            if (desiredPassword.length >= 8) tempPassword = desiredPassword;
          }
        }
      }
    }

    // 2. Create FeatherPanel user if missing (PUT /api/admin/users)
    if (!panelUserId) {
      const emailPrefix = order.customer_email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'user';
      const candidateUsername = desiredUsername.length >= 3
        ? desiredUsername
        : `px_${emailPrefix}_${crypto.randomBytes(2).toString('hex')}`;
      const generatedPassword = desiredPassword.length >= 8
        ? desiredPassword
        : `${crypto.randomBytes(10).toString('base64url')}!Px9`;
      const { firstName, lastName } = splitCustomerName(order.customer_name, order.customer_email);

      const createResp = await fetch(`${panelUrl}/api/admin/users`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          email: order.customer_email,
          username: candidateUsername,
          first_name: firstName,
          last_name: lastName,
          password: generatedPassword,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (createResp.ok) {
        const createJson = (await createResp.json().catch(() => null)) as {
          data?: { user_id?: number };
        } | null;
        panelUserId = createJson?.data?.user_id;
        panelUsername = candidateUsername;
        tempPassword = generatedPassword;
        createdNewAccount = true;
      } else {
        const errText = await createResp.text().catch(() => '');
        console.warn('FeatherPanel user creation failed:', createResp.status, errText.slice(0, 200));
      }
    }

    // 3. Auto-create Bot Hosting server(s) on FeatherPanel (Node + Realm + Spell + Available Allocation)
    const serverMap = new Map<number, { address?: string; nodeName?: string; identifier?: string }>();
    const nodeId = Number(process.env.PANEL_NODE_ID || process.env.PANEL_LOCATION_ID || 1) || 1;
    const realmId = Number(process.env.PANEL_BOT_REALM_ID || process.env.PANEL_BOT_NEST_ID || 1) || 1;

    if (panelUserId && nodeId > 0 && realmId > 0) {
      // Fetch node details, available allocations on that node, and all spells in the Bot realm in parallel
      const [nodesResp, allocResp, spellsResp] = await Promise.all([
        fetch(`${panelUrl}/api/admin/nodes?limit=50`, { headers, signal: AbortSignal.timeout(7000) }).catch(() => null),
        fetch(`${panelUrl}/api/admin/allocations/available?node_id=${nodeId}&limit=50`, { headers, signal: AbortSignal.timeout(7000) }).catch(() => null),
        fetch(`${panelUrl}/api/admin/spells/realm/${realmId}?limit=100`, { headers, signal: AbortSignal.timeout(7000) }).catch(() => null),
      ]);

      const nodesJson = nodesResp?.ok
        ? ((await nodesResp.json().catch(() => null)) as { data?: { nodes?: Array<{ id?: number; name?: string; fqdn?: string }> } } | null)
        : null;
      const targetNode = nodesJson?.data?.nodes?.find((n) => n.id === nodeId) || nodesJson?.data?.nodes?.[0];
      const resolvedNodeId = targetNode?.id || nodeId;
      const resolvedNodeLabel = targetNode?.name || targetNode?.fqdn || `Node #${resolvedNodeId}`;

      const allocJson = allocResp?.ok
        ? ((await allocResp.json().catch(() => null)) as {
            data?: { allocations?: Array<{ id: number; node_id?: number; ip: string; ip_alias?: string | null; port: number }> };
          } | null)
        : null;
      const freeAllocations = [...(allocJson?.data?.allocations || [])];

      type FeatherSpell = {
        id: number;
        name: string;
        default_docker_image?: string | null;
        startup?: string | null;
      };
      const spellsJson = spellsResp?.ok
        ? ((await spellsResp.json().catch(() => null)) as { data?: { spells?: FeatherSpell[] } } | null)
        : null;
      const realmSpells = spellsJson?.data?.spells || [];

      for (const srv of botServers) {
        const matchedItem = orderItems.find((i) => i.service.toLowerCase().includes('bot') && srv.plan.includes(i.title));
        const runtime = normalizeBotRuntime(matchedItem?.runtime || srv.plan.split('·')[1]);
        const rtConfig = botRuntimeDefaults(runtime);

        let overrideSpellId = 0;
        for (const k of rtConfig.envKeys) {
          const val = Number(process.env[k] || 0);
          if (val > 0) {
            overrideSpellId = val;
            break;
          }
        }
        if (!overrideSpellId) {
          overrideSpellId = Number(process.env.PANEL_BOT_SPELL_ID || process.env.PANEL_BOT_EGG_ID || 0);
        }

        const matchedSpell =
          (overrideSpellId > 0 ? realmSpells.find((sp) => sp.id === overrideSpellId) : undefined) ||
          realmSpells.find((sp) => {
            const lower = (sp.name || '').toLowerCase();
            return rtConfig.spellMatchers.some((kw) => lower.includes(kw));
          }) ||
          (overrideSpellId > 0
            ? { id: overrideSpellId, name: runtime, default_docker_image: rtConfig.dockerImage, startup: rtConfig.startup }
            : realmSpells[0]);

        const allocation = freeAllocations.shift();
        if (!matchedSpell?.id || !allocation?.id) {
          console.warn(
            `FeatherPanel bot skipped for ${srv.name}: spell=${matchedSpell?.id || 'missing'}, allocation=${allocation?.id || 'none available'}`,
          );
          continue;
        }

        try {
          const varsResp = await fetch(`${panelUrl}/api/admin/spells/${matchedSpell.id}/variables`, {
            headers,
            signal: AbortSignal.timeout(6000),
          });
          const varsJson = varsResp.ok
            ? ((await varsResp.json().catch(() => null)) as {
                data?: { variables?: Array<{ env_variable?: string; default_value?: string; rules?: string }> };
              } | null)
            : null;

          const spellEnv: Record<string, string> = {};
          for (const v of varsJson?.data?.variables || []) {
            if (!v.env_variable) continue;
            const defVal = String(v.default_value ?? '');
            spellEnv[v.env_variable] = defVal;
          }
          // Apply runtime-specific non-empty defaults (e.g. USER_UPLOAD=1, GO_PACKAGE/EXECUTABLE for discordgo)
          for (const [k, val] of Object.entries(rtConfig.env)) {
            if (k in spellEnv || Object.keys(spellEnv).length === 0) {
              if (!spellEnv[k] || k === 'USER_UPLOAD') {
                spellEnv[k] = val;
              }
            }
          }

          const ramMb = Math.max(512, (parseInt(srv.ram, 10) || 1) * 1024);
          const diskMb = Math.max(1024, (parseInt(srv.storage, 10) || 10) * 1024);
          const cpuPct = parseInt(srv.cpu, 10) || 100;

          const createSrvResp = await fetch(`${panelUrl}/api/admin/servers`, {
            method: 'PUT',
            headers,
            body: JSON.stringify({
              node_id: resolvedNodeId,
              name: `${srv.name} [${runtime}] (${order.order_no})`,
              description: `Order ${order.order_no} · ${srv.plan}`,
              owner_id: panelUserId,
              memory: ramMb,
              swap: 0,
              disk: diskMb,
              io: 500,
              cpu: cpuPct,
              allocation_id: allocation.id,
              realms_id: realmId,
              spell_id: matchedSpell.id,
              startup: matchedSpell.startup || rtConfig.startup,
              image: matchedSpell.default_docker_image || rtConfig.dockerImage,
              database_limit: 1,
              backup_limit: 3,
              allocation_limit: 1,
              external_id: `${order.order_no}-${srv.id}`,
              variables: spellEnv,
            }),
            signal: AbortSignal.timeout(12000),
          });

          if (createSrvResp.ok) {
            const createSrvJson = (await createSrvResp.json().catch(() => null)) as {
              data?: { server_id?: number };
            } | null;
            const createdServerId = createSrvJson?.data?.server_id;
            let shortId = createdServerId ? String(createdServerId) : undefined;

            if (createdServerId) {
              const detailResp = await fetch(`${panelUrl}/api/admin/servers/${createdServerId}`, {
                headers,
                signal: AbortSignal.timeout(5000),
              }).catch(() => null);
              if (detailResp?.ok) {
                const detailJson = (await detailResp.json().catch(() => null)) as {
                  data?: { uuidShort?: string };
                } | null;
                if (detailJson?.data?.uuidShort) shortId = detailJson.data.uuidShort;
              }
            }

            const host = allocation.ip_alias || allocation.ip || targetNode?.fqdn || '';
            serverMap.set(srv.id, {
              address: host ? `${host}:${allocation.port}` : undefined,
              nodeName: resolvedNodeLabel,
              identifier: shortId,
            });
          } else {
            const errBody = await createSrvResp.text().catch(() => '');
            console.warn('FeatherPanel server creation failed:', createSrvResp.status, errBody.slice(0, 260));
          }
        } catch (err) {
          console.warn('FeatherPanel server request error:', err instanceof Error ? err.message : String(err));
        }
      }
    }

    if (panelUsername || panelUserId) {
      return {
        panelUserId,
        panelUsername: panelUsername || `px_${order.order_no.toLowerCase()}`,
        panelUrl: `${panelUrl}/`,
        tempPassword,
        createdNewAccount,
        serverMap,
      };
    }
  } catch (err) {
    console.warn('FeatherPanel API provisioning check failed:', err instanceof Error ? err.message : String(err));
  }
  return null;
}

function getFreePanelConfig() {
  const url = (process.env.FREE_PANEL_URL || '').trim().replace(/\/+$/, '');
  const apiKey = (process.env.FREE_PANEL_API_KEY || '').trim();
  const nodeId = Number(process.env.FREE_PANEL_NODE_ID || 1) || 1;
  const nestId = Number(process.env.FREE_PANEL_BOT_NEST_ID || 5) || 5;
  const nodejsEggId = Number(process.env.FREE_PANEL_BOT_EGG_NODEJS || 16) || 16;
  const pythonEggId = Number(process.env.FREE_PANEL_BOT_EGG_PYTHON || 15) || 15;
  const emailDomain = (process.env.FREE_PANEL_EMAIL_DOMAIN || 'phoenixcloud.bond').trim().toLowerCase();
  return { url, apiKey, nodeId, nestId, nodejsEggId, pythonEggId, emailDomain };
}

function extractDiscordIdFromPterodactylUser(attrs: {
  external_id?: string | null;
  username?: string | null;
  email?: string | null;
}, emailDomain: string): string {
  const ext = (attrs.external_id || '').trim();
  if (/^\d{15,22}$/.test(ext)) return ext;
  const email = (attrs.email || '').trim().toLowerCase();
  const domainSuffix = `@${emailDomain}`;
  if (email.endsWith(domainSuffix)) {
    const local = email.slice(0, -domainSuffix.length);
    if (/^\d{15,22}$/.test(local)) return local;
  }
  const uname = (attrs.username || '').trim();
  if (uname.startsWith('pc_') && /^\d{15,22}$/.test(uname.slice(3))) {
    return uname.slice(3);
  }
  return '';
}

async function syncExistingFreePanelClaims(force = false): Promise<void> {
  const cfg = getFreePanelConfig();
  if (!cfg.url || !cfg.apiKey) return;

  const now = Date.now();
  const store = oauthGlobalStore as { __purrlixLastFreePanelSyncAt?: number };
  if (!force && store.__purrlixLastFreePanelSyncAt && now - store.__purrlixLastFreePanelSyncAt < 60_000) return;
  store.__purrlixLastFreePanelSyncAt = now;

  const headers = { Authorization: `Bearer ${cfg.apiKey}`, Accept: 'application/json' };
  try {
    const nodeResp = await fetch(`${cfg.url}/api/application/nodes/${cfg.nodeId}`, {
      headers,
      signal: AbortSignal.timeout(6000),
    }).catch(() => null);
    const nodeJson = nodeResp?.ok
      ? ((await nodeResp.json().catch(() => null)) as { attributes?: { name?: string; fqdn?: string } } | null)
      : null;
    const nodeHost = nodeJson?.attributes?.fqdn || new URL(cfg.url).hostname;

    type PteroUser = {
      attributes: {
        id: number;
        external_id?: string | null;
        username?: string;
        email?: string;
        first_name?: string;
        last_name?: string;
        created_at?: string;
        relationships?: {
          servers?: {
            data?: Array<{
              attributes: {
                id: number;
                identifier?: string;
                name?: string;
                egg?: number;
                created_at?: string;
              };
            }>;
          };
        };
      };
    };

    const insertStmt = db.prepare(`
      INSERT OR IGNORE INTO free_bot_claims (
        discord_id, discord_username, discord_avatar, email, user_id, order_id, server_id,
        runtime, server_name, panel_username, joined_guild, feedback_id, panel_url, server_address, source,
        is_blacklisted, blacklist_reason, claim_status, created_at
      ) VALUES (?, ?, '', ?, NULL, NULL, NULL, ?, ?, ?, 1, NULL, ?, ?, 'discord_bot_panel', 0, '', ?, ?)
    `);

    for (let page = 1; page <= 10; page += 1) {
      const resp = await fetch(`${cfg.url}/api/application/users?per_page=100&page=${page}&include=servers`, {
        headers,
        signal: AbortSignal.timeout(8000),
      });
      if (!resp.ok) break;
      const json = (await resp.json().catch(() => null)) as {
        data?: PteroUser[];
        meta?: { pagination?: { current_page?: number; total_pages?: number } };
      } | null;
      const users = json?.data || [];
      for (const u of users) {
        const a = u.attributes;
        const discordId = extractDiscordIdFromPterodactylUser(a, cfg.emailDomain);
        if (!discordId) continue;
        const servers = a.relationships?.servers?.data || [];
        const firstSrv = servers[0]?.attributes;
        const runtime = firstSrv ? (firstSrv.egg === cfg.pythonEggId ? 'Python' : 'Node.js') : 'Node.js';
        const serverName = firstSrv
          ? (firstSrv.name || `Bot #${firstSrv.id}`).slice(0, 80)
          : 'Previously Claimed (Server Deleted)';
        const displayName = firstSrv?.name
          ? firstSrv.name.split('-')[0]
          : (a.first_name && a.first_name !== 'User' ? a.first_name : a.username || discordId);
        const createdAt = firstSrv?.created_at || a.created_at || new Date().toISOString();
        const claimStatus = firstSrv ? 'Active' : 'Server Deleted';
        insertStmt.run(
          discordId,
          displayName,
          (a.email || '').toLowerCase(),
          runtime,
          serverName,
          a.username || '',
          `${cfg.url}/`,
          firstSrv && nodeHost ? `${nodeHost} (${firstSrv.identifier || firstSrv.id})` : '',
          claimStatus,
          createdAt,
        );
      }
      const totalPages = json?.meta?.pagination?.total_pages || 1;
      if (page >= totalPages) break;
    }
  } catch (err) {
    console.warn('Free panel existing claims sync failed:', err instanceof Error ? err.message : String(err));
  }
}

async function lookupLiveFreePanelExistingServer(discordId: string, email?: string): Promise<{
  panelUsername: string;
  serverName: string;
  runtime: string;
  panelUrl: string;
  serverAddress: string;
  status: string;
  createdAt: string;
} | null> {
  const cfg = getFreePanelConfig();
  if (!cfg.url || !cfg.apiKey) return null;
  const headers = { Authorization: `Bearer ${cfg.apiKey}`, Accept: 'application/json' };
  const botEmail = `${discordId}@${cfg.emailDomain}`.toLowerCase();
  const botUsername = `pc_${discordId}`;
  const queryUrls = [
    `${cfg.url}/api/application/users?filter[email]=${encodeURIComponent(botEmail)}&include=servers`,
    `${cfg.url}/api/application/users?filter[username]=${encodeURIComponent(botUsername)}&include=servers`,
    `${cfg.url}/api/application/users?filter[external_id]=${encodeURIComponent(discordId)}&include=servers`,
    ...(email && email.trim().toLowerCase() !== botEmail
      ? [`${cfg.url}/api/application/users?filter[email]=${encodeURIComponent(email.trim().toLowerCase())}&include=servers`]
      : []),
  ];

  type PteroLookupUser = {
    attributes: {
      external_id?: string | null;
      username?: string;
      email?: string;
      created_at?: string;
      relationships?: { servers?: { data?: Array<{ attributes: { id: number; identifier?: string; name?: string; egg?: number; created_at?: string } }> } };
    };
  };

  try {
    for (const url of queryUrls) {
      const resp = await fetch(url, {
        headers,
        signal: AbortSignal.timeout(6000),
      });
      if (!resp.ok) continue;
      const json = (await resp.json().catch(() => null)) as { data?: PteroLookupUser[] } | null;
      for (const u of json?.data || []) {
        const a = u.attributes;
        const matchedId = extractDiscordIdFromPterodactylUser(a, cfg.emailDomain);
        const emailMatch = email && (a.email || '').toLowerCase() === email.trim().toLowerCase();
        if (matchedId !== discordId && !emailMatch) continue;
        const srvs = a.relationships?.servers?.data || [];
        if (srvs.length > 0) {
          const s = srvs[0].attributes;
          return {
            panelUsername: a.username || '',
            serverName: s.name || `Bot #${s.id}`,
            runtime: s.egg === cfg.pythonEggId ? 'Python' : 'Node.js',
            panelUrl: `${cfg.url}/`,
            serverAddress: s.identifier ? `${new URL(cfg.url).hostname} (${s.identifier})` : '',
            status: 'Active',
            createdAt: s.created_at || a.created_at || new Date().toISOString(),
          };
        }
        // User already exists with Discord bot account (e.g., server was deleted earlier): still block re-claim.
        if (matchedId === discordId) {
          return {
            panelUsername: a.username || botUsername,
            serverName: 'Previously Claimed (Server Deleted)',
            runtime: 'Node.js',
            panelUrl: `${cfg.url}/`,
            serverAddress: '',
            status: 'Server Deleted',
            createdAt: a.created_at || new Date().toISOString(),
          };
        }
      }
    }
  } catch {
    // Non-fatal fallback
  }
  return null;
}

async function deleteAllFreePanelServersForUser(discordId: string, email?: string): Promise<number> {
  const cfg = getFreePanelConfig();
  if (!cfg.url || !cfg.apiKey) return 0;
  const headers = { Authorization: `Bearer ${cfg.apiKey}`, Accept: 'application/json' };
  const botEmail = `${discordId}@${cfg.emailDomain}`.toLowerCase();
  const botUsername = `pc_${discordId}`;
  const candidateEmails = new Set<string>([botEmail]);
  if (email && email.trim()) candidateEmails.add(email.trim().toLowerCase());
  const claimRow = db.prepare('SELECT email, panel_username FROM free_bot_claims WHERE discord_id = ?').get(discordId) as
    | { email: string; panel_username: string }
    | undefined;
  if (claimRow?.email) candidateEmails.add(claimRow.email.trim().toLowerCase());

  const queryUrls = [
    ...Array.from(candidateEmails).map((em) => `${cfg.url}/api/application/users?filter[email]=${encodeURIComponent(em)}&include=servers`),
    `${cfg.url}/api/application/users?filter[username]=${encodeURIComponent(botUsername)}&include=servers`,
    ...(claimRow?.panel_username && claimRow.panel_username !== botUsername
      ? [`${cfg.url}/api/application/users?filter[username]=${encodeURIComponent(claimRow.panel_username)}&include=servers`]
      : []),
  ];

  const deletedIds = new Set<number>();
  for (const url of queryUrls) {
    try {
      const resp = await fetch(url, { headers, signal: AbortSignal.timeout(7000) });
      if (!resp.ok) continue;
      const json = (await resp.json().catch(() => null)) as {
        data?: Array<{
          attributes: {
            external_id?: string | null;
            username?: string;
            email?: string;
            relationships?: { servers?: { data?: Array<{ attributes: { id: number } }> } };
          };
        }>;
      } | null;
      for (const u of json?.data || []) {
        const a = u.attributes;
        const matchedDiscordId = extractDiscordIdFromPterodactylUser(a, cfg.emailDomain);
        const matchesUser =
          matchedDiscordId === discordId ||
          candidateEmails.has((a.email || '').toLowerCase()) ||
          (claimRow?.panel_username && a.username === claimRow.panel_username);
        if (!matchesUser) continue;
        for (const srv of a.relationships?.servers?.data || []) {
          const srvId = srv.attributes.id;
          if (!srvId || deletedIds.has(srvId)) continue;
          const delResp = await fetch(`${cfg.url}/api/application/servers/${srvId}/force`, {
            method: 'DELETE',
            headers,
            signal: AbortSignal.timeout(10000),
          }).catch(() => null);
          if (delResp && (delResp.ok || delResp.status === 204 || delResp.status === 404)) {
            deletedIds.add(srvId);
          }
        }
      }
    } catch {
      // Continue best-effort cleanup
    }
  }
  return deletedIds.size;
}

async function provisionPterodactylFreeBot(
  order: OrderRow,
  botServers: Array<{ id: number; service: string; name: string; plan: string; location: string; ram: string; cpu: string; storage: string }>,
): Promise<PanelProvisionResult | null> {
  const cfg = getFreePanelConfig();
  if (!cfg.url || !cfg.apiKey || !botServers.length) return null;

  const headers = {
    Authorization: `Bearer ${cfg.apiKey}`,
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };

  let orderItems: OrderLineItem[] = [];
  try {
    orderItems = JSON.parse(order.items_json) as OrderLineItem[];
  } catch {
    orderItems = [];
  }

  const desiredUsername = (order.panel_username || '').trim().toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 32);
  const desiredPassword = decryptPanelSecret(order.panel_password_enc);

  let panelUserId: number | undefined;
  let panelUsername = '';
  let tempPassword: string | undefined;
  let createdNewAccount = false;

  try {
    // 1. Lookup Pterodactyl user by email
    const lookupResp = await fetch(`${cfg.url}/api/application/users?filter[email]=${encodeURIComponent(order.customer_email)}`, {
      headers,
      signal: AbortSignal.timeout(7000),
    });
    if (lookupResp.ok) {
      const lookupJson = (await lookupResp.json().catch(() => null)) as {
        data?: Array<{ attributes: { id: number; username: string; email: string; first_name?: string; last_name?: string } }>;
      } | null;
      const existing = (lookupJson?.data || []).find((u) => u.attributes.email.toLowerCase() === order.customer_email.toLowerCase());
      if (existing?.attributes.id) {
        panelUserId = existing.attributes.id;
        panelUsername = existing.attributes.username;
        if (desiredUsername.length >= 3 || desiredPassword.length >= 8) {
          const patchResp = await fetch(`${cfg.url}/api/application/users/${panelUserId}`, {
            method: 'PATCH',
            headers,
            body: JSON.stringify({
              email: existing.attributes.email,
              username: desiredUsername.length >= 3 ? desiredUsername : existing.attributes.username,
              first_name: existing.attributes.first_name || 'Purrlix',
              last_name: existing.attributes.last_name || 'User',
              ...(desiredPassword.length >= 8 ? { password: desiredPassword } : {}),
            }),
            signal: AbortSignal.timeout(7000),
          }).catch(() => null);
          if (patchResp?.ok) {
            if (desiredUsername.length >= 3) panelUsername = desiredUsername;
            if (desiredPassword.length >= 8) tempPassword = desiredPassword;
          }
        }
      }
    }

    // 2. Create Pterodactyl user if missing
    if (!panelUserId) {
      const emailPrefix = order.customer_email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 14) || 'user';
      const candidateUsername = desiredUsername.length >= 3
        ? desiredUsername
        : `px_${emailPrefix}_${crypto.randomBytes(2).toString('hex')}`;
      const generatedPassword = desiredPassword.length >= 8
        ? desiredPassword
        : `${crypto.randomBytes(10).toString('base64url')}!Px9`;
      const { firstName, lastName } = splitCustomerName(order.customer_name, order.customer_email);

      let createResp = await fetch(`${cfg.url}/api/application/users`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          email: order.customer_email,
          username: candidateUsername,
          first_name: firstName,
          last_name: lastName,
          password: generatedPassword,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!createResp.ok && desiredUsername.length >= 3) {
        // Fallback username if custom username already taken
        const fallbackUsername = `${candidateUsername.slice(0, 24)}_${crypto.randomBytes(2).toString('hex')}`;
        createResp = await fetch(`${cfg.url}/api/application/users`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            email: order.customer_email,
            username: fallbackUsername,
            first_name: firstName,
            last_name: lastName,
            password: generatedPassword,
          }),
          signal: AbortSignal.timeout(8000),
        });
        if (createResp.ok) {
          const j = (await createResp.json().catch(() => null)) as { attributes?: { id?: number; username?: string } } | null;
          panelUserId = j?.attributes?.id;
          panelUsername = j?.attributes?.username || fallbackUsername;
          tempPassword = generatedPassword;
          createdNewAccount = true;
        }
      } else if (createResp.ok) {
        const j = (await createResp.json().catch(() => null)) as { attributes?: { id?: number; username?: string } } | null;
        panelUserId = j?.attributes?.id;
        panelUsername = j?.attributes?.username || candidateUsername;
        tempPassword = generatedPassword;
        createdNewAccount = true;
      } else {
        const errText = await createResp.text().catch(() => '');
        console.warn('Free Pterodactyl user creation failed:', createResp.status, errText.slice(0, 220));
      }
    }

    // 3. Find node details + unassigned allocations on FREE_PANEL_NODE_ID
    const serverMap = new Map<number, { address?: string; nodeName?: string; identifier?: string }>();
    if (panelUserId) {
      const nodeResp = await fetch(`${cfg.url}/api/application/nodes/${cfg.nodeId}`, {
        headers,
        signal: AbortSignal.timeout(7000),
      }).catch(() => null);
      const nodeJson = nodeResp?.ok
        ? ((await nodeResp.json().catch(() => null)) as { attributes?: { id?: number; name?: string; fqdn?: string } } | null)
        : null;
      const nodeLabel = nodeJson?.attributes?.name || nodeJson?.attributes?.fqdn || `Node #${cfg.nodeId}`;
      const nodeFqdn = nodeJson?.attributes?.fqdn || new URL(cfg.url).hostname;

      const freeAllocations: Array<{ id: number; ip: string; alias?: string | null; port: number }> = [];
      for (let page = 1; page <= 5 && freeAllocations.length < botServers.length; page += 1) {
        const allocResp = await fetch(`${cfg.url}/api/application/nodes/${cfg.nodeId}/allocations?per_page=100&page=${page}`, {
          headers,
          signal: AbortSignal.timeout(7000),
        }).catch(() => null);
        if (!allocResp?.ok) break;
        const allocJson = (await allocResp.json().catch(() => null)) as {
          data?: Array<{ attributes: { id: number; ip: string; alias?: string | null; port: number; assigned: boolean } }>;
          meta?: { pagination?: { total_pages?: number } };
        } | null;
        for (const row of allocJson?.data || []) {
          if (!row.attributes.assigned) freeAllocations.push(row.attributes);
        }
        if (page >= (allocJson?.meta?.pagination?.total_pages || 1)) break;
      }

      const eggsResp = await fetch(`${cfg.url}/api/application/nests/${cfg.nestId}/eggs?include=variables`, {
        headers,
        signal: AbortSignal.timeout(7000),
      }).catch(() => null);
      type PteroEgg = {
        attributes: {
          id: number;
          name: string;
          docker_image?: string;
          startup?: string;
          relationships?: { variables?: { data?: Array<{ attributes: { env_variable: string; default_value?: string } }> } };
        };
      };
      const eggsJson = eggsResp?.ok
        ? ((await eggsResp.json().catch(() => null)) as { data?: PteroEgg[] } | null)
        : null;
      const eggsList = eggsJson?.data || [];

      for (const srv of botServers) {
        const matchedItem = orderItems.find((i) => i.service.toLowerCase().includes('bot'));
        const runtime = normalizeBotRuntime(matchedItem?.runtime || srv.plan.split('·')[1]);
        const targetEggId = runtime === 'Python' ? cfg.pythonEggId : cfg.nodejsEggId;
        const matchedEgg = eggsList.find((e) => e.attributes.id === targetEggId) || eggsList[0];
        const allocation = freeAllocations.shift();

        if (!matchedEgg || !allocation) {
          console.warn(`Free Pterodactyl server skipped: egg=${targetEggId}, alloc=${allocation?.id || 'none'}`);
          continue;
        }

        const envVars: Record<string, string> = {};
        for (const v of matchedEgg.attributes.relationships?.variables?.data || []) {
          envVars[v.attributes.env_variable] = String(v.attributes.default_value ?? '');
        }
        envVars.USER_UPLOAD = '1';
        if (runtime === 'Python' && !envVars.PY_FILE) envVars.PY_FILE = 'app.py';
        if (runtime === 'Node.js' && !envVars.MAIN_FILE) envVars.MAIN_FILE = 'index.js';

        const ramMb = Math.max(512, (parseInt(srv.ram, 10) || 1) * 1024);
        const diskMb = Math.max(1024, (parseInt(srv.storage, 10) || 5) * 1024);
        const cpuPct = parseInt(srv.cpu, 10) || 100;

        const createSrvResp = await fetch(`${cfg.url}/api/application/servers`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            name: `${srv.name} [${runtime}]`,
            description: `Purrlix Free Bot · ${order.order_no}`,
            user: panelUserId,
            egg: matchedEgg.attributes.id,
            docker_image: matchedEgg.attributes.docker_image || (runtime === 'Python' ? 'ghcr.io/pterodactyl/yolks:python_3.13' : 'ghcr.io/pterodactyl/yolks:nodejs_25'),
            startup: matchedEgg.attributes.startup || '',
            environment: envVars,
            limits: {
              memory: ramMb,
              swap: 0,
              disk: diskMb,
              io: 500,
              cpu: cpuPct,
            },
            feature_limits: {
              databases: 1,
              allocations: 1,
              backups: 2,
            },
            allocation: {
              default: allocation.id,
            },
            external_id: `${order.order_no}-${srv.id}`,
          }),
          signal: AbortSignal.timeout(12000),
        });

        if (createSrvResp.ok) {
          const srvJson = (await createSrvResp.json().catch(() => null)) as {
            attributes?: { identifier?: string; id?: number };
          } | null;
          const host = allocation.alias || (allocation.ip && allocation.ip !== '0.0.0.0' ? allocation.ip : nodeFqdn);
          serverMap.set(srv.id, {
            address: `${host}:${allocation.port}`,
            nodeName: nodeLabel,
            identifier: srvJson?.attributes?.identifier || String(srvJson?.attributes?.id || ''),
          });
        } else {
          const errText = await createSrvResp.text().catch(() => '');
          console.warn('Free Pterodactyl server creation failed:', createSrvResp.status, errText.slice(0, 260));
        }
      }
    }

    if (panelUsername || panelUserId) {
      return {
        panelUserId,
        panelUsername: panelUsername || `px_${order.order_no.toLowerCase()}`,
        panelUrl: `${cfg.url}/`,
        tempPassword,
        createdNewAccount,
        serverMap,
      };
    }
  } catch (err) {
    console.warn('Free Pterodactyl provisioning error:', err instanceof Error ? err.message : String(err));
  }
  return null;
}

async function ensureWebsiteAccountForOrder(order: OrderRow): Promise<{ userId: number; createdNewWebsiteAccount: boolean }> {
  const email = order.customer_email.trim().toLowerCase();
  const existing = findUserByEmailStmt.get(email) as UserRow | undefined;
  if (existing) {
    if (!order.user_id) {
      db.prepare('UPDATE orders SET user_id = ? WHERE id = ? AND user_id IS NULL').run(existing.id, order.id);
      db.prepare('UPDATE client_invoices SET user_id = ? WHERE order_id = ? AND user_id IS NULL').run(existing.id, order.id);
      db.prepare('UPDATE client_servers SET user_id = ? WHERE order_id = ? AND user_id IS NULL').run(existing.id, order.id);
    }
    return { userId: existing.id, createdNewWebsiteAccount: false };
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const randomSecret = crypto.randomBytes(24).toString('base64url');
  const hash = await passwordHash(randomSecret, salt);
  const createdAt = new Date().toISOString();
  const res = db
    .prepare('INSERT INTO users (email, password_salt, password_hash, created_at, display_name, billing_email, discord_name, email_verified) VALUES (?, ?, ?, ?, ?, ?, ?, 1)')
    .run(email, salt, hash, createdAt, order.customer_name || email.split('@')[0], email, order.discord_username || '');
  const userId = Number(res.lastInsertRowid);
  db.prepare('UPDATE orders SET user_id = ? WHERE user_id IS NULL AND customer_email = ?').run(userId, email);
  db.prepare('UPDATE client_invoices SET user_id = ? WHERE user_id IS NULL AND customer_email = ?').run(userId, email);
  db.prepare('UPDATE client_servers SET user_id = ? WHERE user_id IS NULL AND customer_email = ?').run(userId, email);
  return { userId, createdNewWebsiteAccount: true };
}

async function sendOrderConfirmationAndCredentialsEmail(params: {
  order: OrderRow;
  invoiceNo: string;
  servers: Array<{ name: string; service: string; plan: string; location: string; address: string; nodeName: string; panelUrl: string; panelUsername: string; status: string }>;
  panelResult: PanelProvisionResult | null;
  createdNewWebsiteAccount: boolean;
  customPasswordWasSet?: boolean;
}) {
  const baseUrl = (params.order.public_base_url || process.env.APP_BASE_URL || '').trim().replace(/\/+$/, '');
  const hasActiveBot = params.servers.some((s) => s.status === 'Active');
  const hasManualQueue = params.servers.some((s) => s.status !== 'Active');
  const customPasswordWasSet = Boolean(params.customPasswordWasSet ?? params.order.panel_password_enc);

  let orderItems: OrderLineItem[] = [];
  try {
    orderItems = JSON.parse(params.order.items_json) as OrderLineItem[];
  } catch {
    orderItems = [];
  }

  const invoiceItemsHtml = (orderItems.length
    ? orderItems.map(
        (item) => `
        <tr>
          <td style="padding:8px 10px;border-bottom:1px solid #2b1d3d">${escapeEmailHtml(item.service)} · ${escapeEmailHtml(item.title)}${item.runtime ? ` (${escapeEmailHtml(item.runtime)})` : ''} ×${item.quantity}<br><small style="color:#a79ab8">${escapeEmailHtml(item.location)} · ${escapeEmailHtml(item.ram)} / ${escapeEmailHtml(item.cpu)} / ${escapeEmailHtml(item.storage)}</small></td>
          <td align="right" style="padding:8px 10px;border-bottom:1px solid #2b1d3d">₹${(item.priceInr * item.quantity).toFixed(2)}</td>
        </tr>`,
      )
    : [
        `<tr><td style="padding:8px 10px;border-bottom:1px solid #2b1d3d">${escapeEmailHtml(params.order.description)}</td><td align="right" style="padding:8px 10px;border-bottom:1px solid #2b1d3d">₹${params.order.exact_amount_inr.toFixed(2)}</td></tr>`,
      ]
  ).join('');

  const serverRowsHtml = params.servers
    .map(
      (s) => `
      <tr>
        <td style="padding:10px;border-bottom:1px solid #2b1d3d"><strong>${escapeEmailHtml(s.name)}</strong><br><small style="color:#a79ab8">${escapeEmailHtml(s.service)} · ${escapeEmailHtml(s.plan)} · ${escapeEmailHtml(s.location)}</small></td>
        <td style="padding:10px;border-bottom:1px solid #2b1d3d">${s.status === 'Active' && s.address
          ? `<code>${escapeEmailHtml(s.address)}</code><br><small style="color:#a79ab8">${escapeEmailHtml(s.nodeName)}</small>`
          : `<span style="color:#f3d28a;font-weight:600">Queued for manual deployment</span><br><small style="color:#a79ab8">Our team will post credentials in your Client Area &amp; email</small>`}</td>
      </tr>`,
    )
    .join('');

  const botServerWithCreds = params.servers.find((s) => s.status === 'Active' && (s.panelUrl || s.panelUsername));
  const panelUrl = params.panelResult?.panelUrl || botServerWithCreds?.panelUrl || '';
  const panelUsername = params.panelResult?.panelUsername || botServerWithCreds?.panelUsername || params.order.panel_username || '';
  const panelCredHtml = hasActiveBot && panelUsername
    ? `<div style="margin:16px 0;padding:14px 16px;border-radius:12px;background:#191026;border:1px solid #48276e">
        <div style="font-size:11px;letter-spacing:.12em;color:#c054ff;font-weight:700">CONTROL PANEL ACCESS</div>
        <p style="margin:6px 0;font-size:14px">Panel URL: <a href="${escapeEmailHtml(panelUrl)}" style="color:#d68cff">${escapeEmailHtml(panelUrl)}</a></p>
        <p style="margin:4px 0;font-size:14px">Panel ID (Username): <code>${escapeEmailHtml(panelUsername)}</code></p>
        ${customPasswordWasSet
          ? `<p style="margin:4px 0;font-size:13px;color:#b7aec6">Password: Use the custom password you chose at checkout.</p>`
          : params.panelResult?.tempPassword
            ? `<p style="margin:4px 0;font-size:14px">Initial Password: <code>${escapeEmailHtml(params.panelResult.tempPassword)}</code> <small style="color:#a79ab8">(change after signing in)</small></p>`
            : `<p style="margin:4px 0;font-size:13px;color:#b7aec6">Sign in with your existing panel account (${escapeEmailHtml(params.order.customer_email)}).</p>`}
      </div>`
    : '';

  const setupToken = createPasswordSetupToken(params.order.customer_email);
  const setPasswordUrl =
    setupToken && baseUrl
      ? `${baseUrl}/?set_password=${encodeURIComponent(setupToken)}&email=${encodeURIComponent(params.order.customer_email)}&order=${encodeURIComponent(params.order.order_no)}#set-password`
      : '';

  const websiteHtml = `<div style="margin:16px 0;padding:16px;border-radius:12px;background:#140d1f;border:1px solid #48276e">
      <div style="font-size:11px;letter-spacing:.12em;color:#c054ff;font-weight:700">SET YOUR PANEL ID &amp; PASSWORD</div>
      <p style="font-size:13px;color:#b7aec6;margin:6px 0 14px">Click below to choose your custom <strong>Panel ID (username)</strong> and set your password for <strong>${escapeEmailHtml(params.order.customer_email)}</strong> on both the Control Panel and your Purrlix Client Area.</p>
      ${setPasswordUrl
        ? `<a href="${escapeEmailHtml(setPasswordUrl)}" style="display:inline-block;padding:11px 20px;border-radius:9px;background:#af25ff;color:#ffffff;font-weight:700;font-size:13px;text-decoration:none">Set Panel ID &amp; Password</a>`
        : `<p style="font-size:12px;color:#a79ab8;margin:0">Open the Sign In page and use <strong>Forgot password?</strong> with ${escapeEmailHtml(params.order.customer_email)} to choose your Panel ID &amp; password anytime.</p>`}
    </div>`;

  const headline = hasActiveBot && !hasManualQueue
    ? 'Paid Tax Invoice &amp; Bot Server Ready'
    : hasActiveBot
      ? 'Paid Tax Invoice — Bot Ready, Server Queued'
      : 'Paid Tax Invoice — Server Deployment Queued';

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:620px;margin:24px auto;padding:28px;background:#0e0916;color:#f4f5fb;border-radius:16px;border:1px solid #2b1d3d">
      <div style="font-size:12px;letter-spacing:.18em;color:#c054ff;font-weight:700">PURRLIX HOSTING · TAX INVOICE</div>
      <h2 style="margin:10px 0 6px;color:#ffffff">${headline}</h2>
      <p style="color:#b7aec6;font-size:14px">Hi ${escapeEmailHtml(params.order.customer_name)}, your payment of <strong>₹${params.order.exact_amount_inr.toFixed(2)}</strong> has been confirmed.</p>
      <div style="margin:14px 0;padding:14px 16px;border-radius:12px;background:#160f22;border:1px solid #33204a;font-size:13px">
        <div><strong>Invoice No:</strong> ${escapeEmailHtml(params.invoiceNo)} &nbsp;·&nbsp; <strong>Status:</strong> <span style="color:#67eeac;font-weight:700">PAID</span></div>
        <div style="margin-top:4px"><strong>Order ID:</strong> ${escapeEmailHtml(params.order.order_no)} &nbsp;·&nbsp; <strong>Method:</strong> ${escapeEmailHtml(params.order.payment_method)}</div>
        <div style="margin-top:4px"><strong>Billed To:</strong> ${escapeEmailHtml(params.order.customer_name)} (${escapeEmailHtml(params.order.customer_email)})</div>
        <div style="margin-top:4px"><strong>Payment Ref:</strong> ${escapeEmailHtml(params.order.payment_ref || 'Verified')}</div>
      </div>
      <table style="width:100%;border-collapse:collapse;margin:14px 0;font-size:13px">
        <thead><tr><th align="left" style="padding:8px 10px;border-bottom:1px solid #3c2954;color:#a79ab8">Invoice Item</th><th align="right" style="padding:8px 10px;border-bottom:1px solid #3c2954;color:#a79ab8">Amount</th></tr></thead>
        <tbody>${invoiceItemsHtml}</tbody>
        <tfoot>
          ${params.order.discount_inr > 0 ? `<tr><td style="padding:8px 10px;color:#b7aec6">Coupon (${escapeEmailHtml(params.order.coupon_code || 'DISCOUNT')})</td><td align="right" style="padding:8px 10px;color:#c054ff">-₹${params.order.discount_inr.toFixed(2)}</td></tr>` : ''}
          <tr><td style="padding:10px;font-weight:700">Total Paid (INR)</td><td align="right" style="padding:10px;font-weight:700;color:#67eeac">₹${params.order.exact_amount_inr.toFixed(2)}</td></tr>
        </tfoot>
      </table>
      <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:13px">
        <thead><tr><th align="left" style="padding:8px 10px;border-bottom:1px solid #3c2954;color:#a79ab8">Service</th><th align="left" style="padding:8px 10px;border-bottom:1px solid #3c2954;color:#a79ab8">Status / Connection</th></tr></thead>
        <tbody>${serverRowsHtml}</tbody>
      </table>
      ${panelCredHtml}
      ${websiteHtml}
    </div>`;

  const textLines = [
    `Purrlix Hosting - Paid Tax Invoice (${params.invoiceNo})`,
    `Order: ${params.order.order_no} | Billed Gmail: ${params.order.customer_email} | Amount Paid: Rs.${params.order.exact_amount_inr.toFixed(2)} | Ref: ${params.order.payment_ref || 'Verified'}`,
    ...params.servers.map((s) => `- ${s.name} (${s.plan}, ${s.location}): ${s.status === 'Active' && s.address ? s.address : 'Queued for team deployment'}`),
    hasActiveBot && panelUsername ? `Control Panel: ${panelUrl} | Panel ID: ${panelUsername}${customPasswordWasSet ? ' | Password: Set at checkout' : params.panelResult?.tempPassword ? ` | Initial Password: ${params.panelResult.tempPassword}` : ''}` : '',
    setPasswordUrl
      ? `Set or update your Client Area password (${params.order.customer_email}): ${setPasswordUrl}`
      : `Client Area Gmail: ${params.order.customer_email} — use Set or reset password via Gmail on the Sign In page.`,
  ].filter(Boolean);

  await sendTransactionalEmail(
    params.order.customer_email,
    `Purrlix Invoice ${params.invoiceNo} & Service Access (${params.order.order_no})`,
    html,
    textLines.join('\n'),
  );
}

const activeConfirmations = new Set<number>();

async function confirmAndFulfillOrder(
  orderId: number,
  txRefs: string[],
  source: 'IMAP_AUTO' | 'PAYRAM_AUTO' | 'CHAIN_RPC_AUTO' | 'ADMIN_MANUAL' | 'DISCORD_FREE_BOT',
  rawMeta = '',
): Promise<{ ok: boolean; reason?: string; order?: OrderRow }> {
  if (activeConfirmations.has(orderId)) return { ok: false, reason: 'Confirmation in progress' };
  activeConfirmations.add(orderId);
  try {
    const nowIso = new Date().toISOString();
    const cleanedRefs = Array.from(new Set(txRefs.map((r) => r.trim()).filter(Boolean)));
    if (!cleanedRefs.length) return { ok: false, reason: 'Missing transaction reference' };

    const confirmed = runTransaction(() => {
      const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as OrderRow | undefined;
      if (!order) return { ok: false as const, reason: 'Order not found' };
      if (order.status === 'ACTIVE' || order.status === 'PAYMENT_CONFIRMED' || order.status === 'PROVISIONING') {
        return { ok: false as const, reason: 'Order already paid' };
      }
      if (order.status === 'EXPIRED' && source !== 'ADMIN_MANUAL') {
        return { ok: false as const, reason: 'Order expired' };
      }

      // Replay / duplicate protection across ALL orders:
      const checkRefStmt = db.prepare('SELECT id FROM verified_transactions WHERE tx_ref = ?');
      for (const ref of cleanedRefs) {
        if (checkRefStmt.get(ref)) {
          return { ok: false as const, reason: `Duplicate transaction reference: ${ref}` };
        }
      }

      const insertRefStmt = db.prepare('INSERT INTO verified_transactions (tx_ref, source, order_id, amount_inr, raw_meta, created_at) VALUES (?, ?, ?, ?, ?, ?)');
      for (const ref of cleanedRefs) {
        insertRefStmt.run(ref, source, order.id, order.exact_amount_inr, rawMeta.slice(0, 500), nowIso);
      }

      const primaryRef = cleanedRefs[0];
      db.prepare("UPDATE orders SET status = 'PROVISIONING', payment_ref = ?, verified_by = ?, paid_at = ? WHERE id = ?")
        .run(primaryRef, source, nowIso, order.id);
      db.prepare("UPDATE client_invoices SET status = 'PAID', reference = ?, paid_at = ? WHERE order_id = ?")
        .run(primaryRef, nowIso, order.id);

      const updatedOrder = db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id) as OrderRow;
      const invoice = db.prepare('SELECT id, invoice_no FROM client_invoices WHERE order_id = ?').get(order.id) as { id: number; invoice_no: string } | undefined;

      // Create client_servers ONLY AFTER payment is confirmed so unpaid orders never show in My Services.
      let servers = db.prepare('SELECT id, service, name, plan, location, ram, cpu, storage FROM client_servers WHERE order_id = ?').all(order.id) as Array<{
        id: number; service: string; name: string; plan: string; location: string; ram: string; cpu: string; storage: string;
      }>;

      if (servers.length === 0) {
        let items: OrderLineItem[] = [];
        try {
          items = JSON.parse(updatedOrder.items_json) as OrderLineItem[];
        } catch {
          items = [];
        }
        const renewAt = new Date(Date.now() + 30 * 86400000).toISOString();
        const serverStmt = db.prepare(`
          INSERT INTO client_servers (
            user_id, customer_email, order_id, invoice_id, service, name, plan, location,
            ram, cpu, storage, address, status, renewal_at, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', 'Provisioning', ?, ?)
        `);
        let firstServerId: number | null = null;
        for (const item of items) {
          if (item.service === 'Add-on') continue;
          const planLabel = item.runtime ? `${item.title} · ${item.runtime}` : item.title;
          for (let i = 0; i < Math.max(1, item.quantity || 1); i += 1) {
            const srvRes = serverStmt.run(
              updatedOrder.user_id ?? null,
              updatedOrder.customer_email,
              updatedOrder.id,
              invoice?.id ?? null,
              item.service,
              (item.customName ? item.customName : `${item.title} ${item.service.split('·')[0].trim()}`).slice(0, 100),
              planLabel,
              item.location || 'Custom',
              item.ram || 'Custom',
              item.cpu || 'Custom',
              item.storage || 'Custom',
              renewAt,
              nowIso,
            );
            if (firstServerId === null) firstServerId = Number(srvRes.lastInsertRowid);
          }
        }
        if (firstServerId && invoice?.id) {
          db.prepare('UPDATE client_invoices SET server_id = ? WHERE id = ? AND server_id IS NULL').run(firstServerId, invoice.id);
        }
        servers = db.prepare('SELECT id, service, name, plan, location, ram, cpu, storage FROM client_servers WHERE order_id = ?').all(order.id) as Array<{
          id: number; service: string; name: string; plan: string; location: string; ram: string; cpu: string; storage: string;
        }>;
      }

      return { ok: true as const, order: updatedOrder, invoiceNo: invoice?.invoice_no || `INV-PX-${order.order_no}`, servers };
    });

    if (!confirmed.ok) return { ok: false, reason: confirmed.reason };

    const { createdNewWebsiteAccount } = await ensureWebsiteAccountForOrder(confirmed.order);
    const botServers = confirmed.servers.filter((srv) => srv.service.toLowerCase().includes('bot'));
    const hasBotServers = botServers.length > 0;
    const isFreeBotOrder = confirmed.order.payment_method === 'FREE_BOT' || botServers.some((s) => s.service === 'Bot Hosting · Free');
    const freeCfg = getFreePanelConfig();
    const useSeparateFreePanel = isFreeBotOrder && Boolean(freeCfg.url && freeCfg.apiKey);

    // Auto-creation: Free Bot Hosting routes to FREE_PANEL_URL (Pterodactyl), Paid Bot Hosting routes to PANEL_URL (FeatherPanel).
    const [webhookData, panelResult] = hasBotServers
      ? await Promise.all([
          useSeparateFreePanel ? Promise.resolve(null) : triggerProvisioningWebhook(confirmed.order, confirmed.invoiceNo, botServers),
          useSeparateFreePanel ? provisionPterodactylFreeBot(confirmed.order, botServers) : provisionPanelAccountAndServers(confirmed.order, botServers),
        ])
      : [null, null];

    const customPasswordWasSet = Boolean(confirmed.order.panel_password_enc);
    if (confirmed.order.panel_password_enc) {
      db.prepare("UPDATE orders SET panel_password_enc = '' WHERE id = ?").run(confirmed.order.id);
    }

    const provisionedAt = new Date().toISOString();
    const emailedServers: Array<{
      name: string; service: string; plan: string; location: string;
      address: string; nodeName: string; panelUrl: string; panelUsername: string; status: string;
    }> = [];

    const panelKeyConfigured = isFreeBotOrder
      ? Boolean(freeCfg.apiKey || (process.env.PANEL_API_KEY || '').trim())
      : Boolean((process.env.PANEL_API_KEY || '').trim());
    const webhookConfigured = !useSeparateFreePanel && Boolean((process.env.PROVISION_WEBHOOK || '').trim());
    let allServersActive = confirmed.servers.length > 0;

    runTransaction(() => {
      const updateServerStmt = db.prepare(
        'UPDATE client_servers SET address = ?, node_name = ?, panel_url = ?, panel_username = ?, credentials_note = ?, status = ? WHERE id = ?',
      );
      confirmed.servers.forEach((srv, idx) => {
        const isBot = srv.service.toLowerCase().includes('bot');
        if (isBot) {
          const defaults = defaultNodeForLocation(srv.location, srv.service);
          const defaultPanelUrl = useSeparateFreePanel ? `${freeCfg.url}/` : defaults.panelUrl;
          const wh = webhookData?.servers?.find((s) => s.id === srv.id) || webhookData?.servers?.[idx];
          const panelSrv = panelResult?.serverMap.get(srv.id);
          const autoCreatedLive = Boolean(wh || panelSrv);
          const requireLivePanelSuccess = panelKeyConfigured || webhookConfigured;

          if (requireLivePanelSuccess && !autoCreatedLive) {
            allServersActive = false;
            const panelUrl = panelResult?.panelUrl || defaultPanelUrl;
            const panelUsername = panelResult?.panelUsername || confirmed.order.panel_username || '';
            const credentialsNote = 'Payment verified — panel auto-creation did not finish (check available allocations/egg). Team notified.';
            updateServerStmt.run('', '', panelUrl, panelUsername, credentialsNote, 'Provisioning', srv.id);
            emailedServers.push({ name: srv.name, service: srv.service, plan: srv.plan, location: srv.location, address: '', nodeName: '', panelUrl, panelUsername, status: 'Provisioning' });
            return;
          }

          const address = wh?.address || panelSrv?.address || `${defaults.node}:${defaults.port}`;
          const nodeName = wh?.nodeName || panelSrv?.nodeName || defaults.node;
          const panelUrl = wh?.panelUrl || panelResult?.panelUrl || defaultPanelUrl;
          const panelUsername =
            wh?.panelUsername ||
            panelResult?.panelUsername ||
            confirmed.order.panel_username ||
            `px_${confirmed.order.order_no.toLowerCase().replace(/[^a-z0-9]/g, '').slice(-6)}_${idx + 1}`;
          const credentialsNote =
            wh?.credentialsNote ||
            (panelResult?.createdNewAccount
              ? `Bot auto-created (${srv.plan}) — panel login details sent to your billing email`
              : `Bot ready (${srv.plan}) — manage files, console & SFTP in the Purrlix Panel`);
          updateServerStmt.run(address, nodeName, panelUrl, panelUsername, credentialsNote, 'Active', srv.id);
          emailedServers.push({ name: srv.name, service: srv.service, plan: srv.plan, location: srv.location, address, nodeName, panelUrl, panelUsername, status: 'Active' });
        } else {
          // Minecraft & Cloud VPS: payment confirmed automatically, manual server creation queued for staff.
          allServersActive = false;
          const credentialsNote = 'Payment verified — team deployment queued. Credentials will be emailed & posted here shortly.';
          updateServerStmt.run('', '', '', '', credentialsNote, 'Provisioning', srv.id);
          emailedServers.push({ name: srv.name, service: srv.service, plan: srv.plan, location: srv.location, address: '', nodeName: '', panelUrl: '', panelUsername: '', status: 'Provisioning' });
        }
      });

      if (allServersActive) {
        db.prepare("UPDATE orders SET status = 'ACTIVE', provisioned_at = ? WHERE id = ?").run(provisionedAt, confirmed.order.id);
      } else {
        db.prepare("UPDATE orders SET status = 'PROVISIONING' WHERE id = ?").run(confirmed.order.id);
      }
    });

    const finalOrder = db.prepare('SELECT * FROM orders WHERE id = ?').get(confirmed.order.id) as OrderRow;
    void sendDiscordOrderAlert(finalOrder, confirmed.invoiceNo);
    void sendOrderConfirmationAndCredentialsEmail({
      order: finalOrder,
      invoiceNo: confirmed.invoiceNo,
      servers: emailedServers,
      panelResult,
      createdNewWebsiteAccount,
      customPasswordWasSet,
    });
    return { ok: true, order: finalOrder };
  } finally {
    activeConfirmations.delete(orderId);
  }
}

// --- PayRam & Blockchain Verification ---
async function createPayramPayment(orderNo: string, amountInr: number, coin: CryptoCoin, customerEmail: string) {
  const baseUrl = (process.env.PAYRAM_BASE_URL || '').trim().replace(/\/+$/, '');
  const apiKey = (process.env.PAYRAM_API_KEY || '').trim();
  if (!baseUrl || !apiKey) return null;

  const usdRate = Number(process.env.PAYRAM_USD_RATE || 86.5);
  const amountUsd = Number((amountInr / (Number.isFinite(usdRate) && usdRate > 0 ? usdRate : 86.5)).toFixed(2));
  try {
    const resp = await fetch(`${baseUrl}/api/v1/payment`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'API-Key': apiKey,
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        customerEmail,
        customerID: orderNo,
        amountInUSD: amountUsd,
        currency: coin,
        referenceId: orderNo,
      }),
      signal: AbortSignal.timeout(7000),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      reference_id?: string;
      id?: string;
      address?: string;
      depositAddress?: string;
      amount?: string | number;
    };
    return {
      id: String(data.reference_id || data.id || orderNo),
      address: String(data.address || data.depositAddress || ''),
      amount: data.amount ? String(data.amount) : '',
    };
  } catch {
    return null;
  }
}

async function checkCryptoOrderOnServer(order: OrderRow) {
  if (order.status !== 'PENDING_PAYMENT' || order.payment_method !== 'CRYPTO') return;

  // 1. PayRam check
  const payramUrl = (process.env.PAYRAM_BASE_URL || '').trim().replace(/\/+$/, '');
  const payramKey = (process.env.PAYRAM_API_KEY || '').trim();
  if (payramUrl && payramKey && order.payram_payment_id) {
    try {
      const resp = await fetch(`${payramUrl}/api/v1/payment/${encodeURIComponent(order.payram_payment_id)}`, {
        headers: { 'API-Key': payramKey, Authorization: `Bearer ${payramKey}` },
        signal: AbortSignal.timeout(5000),
      });
      if (resp.ok) {
        const data = (await resp.json()) as { status?: string; paymentStatus?: string; txHash?: string; transactionHash?: string };
        const st = String(data.status || data.paymentStatus || '').toUpperCase();
        if (['FILLED', 'PAID', 'CONFIRMED', 'COMPLETED', 'OVER_FILLED'].includes(st)) {
          const ref = data.txHash || data.transactionHash || `PAYRAM-${order.payram_payment_id}`;
          await confirmAndFulfillOrder(order.id, [ref], 'PAYRAM_AUTO', JSON.stringify(data).slice(0, 300));
          return;
        }
      }
    } catch {
      // Transient gateway timeout
    }
  }

  // 2. Direct Blockchain RPC / Explorer verification
  if (!order.crypto_address || !order.crypto_amount) return;
  const expectedAmount = Number(order.crypto_amount);
  if (!Number.isFinite(expectedAmount) || expectedAmount <= 0) return;
  const createdMs = new Date(order.created_at).getTime();

  try {
    if (order.crypto_coin === 'BTC' || order.crypto_coin === 'LTC') {
      const chain = order.crypto_coin === 'BTC' ? 'btc' : 'ltc';
      const resp = await fetch(`https://api.blockcypher.com/v1/${chain}/main/addrs/${encodeURIComponent(order.crypto_address)}/full?limit=10`, {
        signal: AbortSignal.timeout(6000),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          txs?: Array<{
            hash: string;
            received?: string;
            confirmed?: string;
            outputs?: Array<{ addresses?: string[]; value?: number }>;
          }>;
        };
        for (const tx of data.txs || []) {
          const txTime = new Date(tx.received || tx.confirmed || 0).getTime();
          if (txTime + 120_000 < createdMs) continue;
          const sats = (tx.outputs || [])
            .filter((out) => out.addresses?.includes(order.crypto_address))
            .reduce((sum, out) => sum + (out.value || 0), 0);
          const coins = sats / 1e8;
          if (coins >= expectedAmount * 0.995) {
            await confirmAndFulfillOrder(order.id, [`${order.crypto_coin}:${tx.hash}`], 'CHAIN_RPC_AUTO', `amount=${coins}`);
            return;
          }
        }
      }
    } else if (order.crypto_coin === 'SOL') {
      const rpcUrl = (process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com').trim();
      const sigResp = await fetch(rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'getSignaturesForAddress', params: [order.crypto_address, { limit: 10 }] }),
        signal: AbortSignal.timeout(6000),
      });
      if (sigResp.ok) {
        const sigData = (await sigResp.json()) as { result?: Array<{ signature: string; blockTime?: number; err?: unknown }> };
        for (const item of sigData.result || []) {
          if (item.err || (item.blockTime && item.blockTime * 1000 + 120_000 < createdMs)) continue;
          const txResp = await fetch(rpcUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'getTransaction', params: [item.signature, { encoding: 'jsonParsed', maxSupportedTransactionVersion: 0 }] }),
            signal: AbortSignal.timeout(6000),
          });
          if (!txResp.ok) continue;
          const txData = (await txResp.json()) as {
            result?: {
              meta?: { preBalances?: number[]; postBalances?: number[] };
              transaction?: { message?: { accountKeys?: Array<{ pubkey?: string } | string> } };
            };
          };
          const keys = txData.result?.transaction?.message?.accountKeys || [];
          const idx = keys.findIndex((k) => (typeof k === 'string' ? k : k.pubkey) === order.crypto_address);
          if (idx >= 0 && txData.result?.meta?.preBalances && txData.result?.meta?.postBalances) {
            const diffSol = (txData.result.meta.postBalances[idx] - txData.result.meta.preBalances[idx]) / 1e9;
            if (diffSol >= expectedAmount * 0.995) {
              await confirmAndFulfillOrder(order.id, [`SOL:${item.signature}`], 'CHAIN_RPC_AUTO', `amount=${diffSol}`);
              return;
            }
          }
        }
      }
    } else if (order.crypto_coin === 'ETH' || order.crypto_coin === 'BNB' || order.crypto_coin === 'POL') {
      const rpcEnv =
        order.crypto_coin === 'ETH'
          ? process.env.ETH_RPC_URL
          : order.crypto_coin === 'BNB'
            ? process.env.BSC_RPC_URL
            : process.env.POLYGON_RPC_URL;
      const rpcUrl = (
        rpcEnv ||
        (order.crypto_coin === 'ETH'
          ? 'https://ethereum-rpc.publicnode.com'
          : order.crypto_coin === 'BNB'
            ? 'https://bsc-rpc.publicnode.com'
            : 'https://polygon-bor-rpc.publicnode.com')
      ).trim();
      const targetAddr = order.crypto_address.toLowerCase();
      const bnResp = await fetch(rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_blockNumber', params: [] }),
        signal: AbortSignal.timeout(5000),
      });
      if (bnResp.ok) {
        const bnData = (await bnResp.json()) as { result?: string };
        const latestBlock = bnData.result ? parseInt(bnData.result, 16) : 0;
        if (latestBlock > 0) {
          for (let i = 0; i < 8; i += 1) {
            const hexBlock = `0x${(latestBlock - i).toString(16)}`;
            const blkResp = await fetch(rpcUrl, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'eth_getBlockByNumber', params: [hexBlock, true] }),
              signal: AbortSignal.timeout(5000),
            });
            if (!blkResp.ok) continue;
            const blkData = (await blkResp.json()) as {
              result?: {
                timestamp?: string;
                transactions?: Array<{ hash?: string; to?: string | null; value?: string }>;
              };
            };
            const blkTimeMs = blkData.result?.timestamp ? parseInt(blkData.result.timestamp, 16) * 1000 : 0;
            if (blkTimeMs && blkTimeMs + 120_000 < createdMs) break;
            for (const tx of blkData.result?.transactions || []) {
              if (!tx.hash || !tx.to || tx.to.toLowerCase() !== targetAddr || !tx.value) continue;
              const wei = BigInt(tx.value);
              const coins = Number(wei) / 1e18;
              if (coins >= expectedAmount * 0.995) {
                await confirmAndFulfillOrder(order.id, [`${order.crypto_coin}:${tx.hash}`], 'CHAIN_RPC_AUTO', `amount=${coins}`);
                return;
              }
            }
          }
        }
      }
    }
  } catch {
    // RPC rate-limited or unreachable; next poll retries cleanly
  }
}

// --- Optional IMAP Bank/UPI Credit Email Matcher ---
let imapBusy = false;

function parseBankCreditEmail(subject: string, textBody: string): { amounts: number[]; utr: string | null } {
  const combined = `${subject}\n${textBody}`;
  const isCredit = /\b(credited|received|deposited|upi\s+credit|payment\s+received)\b/i.test(combined);
  if (!isCredit) return { amounts: [], utr: null };

  const amounts: number[] = [];
  const prioritized = combined.match(/(?:credited|received|paid|amount)[^.\n]{0,40}?(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.\d{1,2})?)/i);
  if (prioritized) {
    const val = Number(prioritized[1].replace(/,/g, ''));
    if (Number.isFinite(val) && val > 0) amounts.push(val);
  }
  for (const m of combined.matchAll(/(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.\d{1,2})?)/gi)) {
    const val = Number(m[1].replace(/,/g, ''));
    if (Number.isFinite(val) && val > 0 && !amounts.includes(val)) amounts.push(val);
  }
  if (!amounts.length) return { amounts: [], utr: null };

  const utrMatch =
    combined.match(/(?:utr|upi\s*ref(?:\s*no)?|ref(?:erence)?\s*(?:no|id)?|txn\s*id|transaction\s*id)[:\s#-]*([A-Z0-9]{8,28})/i) ||
    combined.match(/\b(\d{12})\b/);

  return { amounts, utr: utrMatch ? utrMatch[1].toUpperCase() : null };
}

async function pollImapUpiCredits() {
  if (imapBusy) return;
  const host = (process.env.IMAP_HOST || '').trim();
  const user = (process.env.IMAP_USER || '').trim();
  const rawPass = (process.env.IMAP_PASS || '').trim();
  const pass = host.toLowerCase().includes('gmail.com') ? rawPass.replace(/\s+/g, '') : rawPass;
  if (!host || !user || !pass) return;

  const pendingUpi = db
    .prepare("SELECT * FROM orders WHERE payment_method = 'UPI' AND status = 'PENDING_PAYMENT' AND expires_at > ?")
    .all(new Date().toISOString()) as OrderRow[];
  if (!pendingUpi.length) return;

  imapBusy = true;
  const portNum = Number(process.env.IMAP_PORT || 993);
  const allowedSenders = (process.env.BANK_SENDER || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);

  const client = new ImapFlow({
    host,
    port: Number.isFinite(portNum) ? portNum : 993,
    secure: portNum === 993,
    auth: { user, pass },
    logger: false,
  });

  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX');
    try {
      const uids = await client.search({ seen: false });
      const recentUids = Array.isArray(uids) ? uids.slice(-25) : [];
      if (recentUids.length > 0) {
        for await (const msg of client.fetch(recentUids, { source: true, envelope: true, uid: true })) {
          if (!msg.source) continue;
          const parsed = await simpleParser(msg.source);
          const fromText = (parsed.from?.text || '').toLowerCase();
          if (allowedSenders.length > 0 && !allowedSenders.some((allowed) => fromText.includes(allowed))) {
            continue;
          }

          // Verify Authentication-Results header when present (block forged DKIM/SPF failures)
          const authResults = String(parsed.headers.get('authentication-results') || '').toLowerCase();
          if (authResults && /dkim=fail|spf=fail/.test(authResults) && !/dkim=pass/.test(authResults)) {
            continue;
          }

          const bodyText = parsed.text || (typeof parsed.html === 'string' ? parsed.html.replace(/<[^>]+>/g, ' ') : '');
          const { amounts, utr } = parseBankCreditEmail(parsed.subject || '', bodyText);
          if (!amounts.length) continue;

          const combinedLower = `${parsed.subject || ''}\n${bodyText}`.toLowerCase();
          const matchedOrder =
            pendingUpi.find(
              (ord) =>
                combinedLower.includes(ord.order_no.toLowerCase()) &&
                amounts.some((amt) => Math.abs(ord.exact_amount_inr - amt) < 0.001),
            ) ||
            pendingUpi.find((ord) => amounts.some((amt) => Math.abs(ord.exact_amount_inr - amt) < 0.001));
          if (!matchedOrder) continue;

          const emailDate = parsed.date ? parsed.date.getTime() : Date.now();
          if (emailDate + 120_000 < new Date(matchedOrder.created_at).getTime()) continue;

          const msgId = (parsed.messageId || `imap-uid-${msg.uid}-${emailDate}`).trim();
          const refs = utr ? [`UTR:${utr}`, `MSG:${msgId}`] : [`MSG:${msgId}`];
          const res = await confirmAndFulfillOrder(matchedOrder.id, refs, 'IMAP_AUTO', `from=${fromText.slice(0, 80)}`);
          if (res.ok && msg.uid) {
            await client.messageFlagsAdd({ uid: msg.uid }, ['\\Seen'], { uid: true }).catch(() => {});
          }
        }
      }
    } finally {
      lock.release();
    }
    await client.logout().catch(() => {});
  } catch (err) {
    console.warn('IMAP UPI verification cycle failed:', err instanceof Error ? err.message : String(err));
  } finally {
    imapBusy = false;
  }
}

const cryptoPollLock = new Map<number, number>();
async function pollPendingCryptoOrders() {
  const pendingCrypto = db
    .prepare("SELECT * FROM orders WHERE payment_method = 'CRYPTO' AND status = 'PENDING_PAYMENT' AND expires_at > ?")
    .all(new Date().toISOString()) as OrderRow[];
  for (const order of pendingCrypto) {
    await checkCryptoOrderOnServer(order);
  }
}

setInterval(() => {
  expireStaleOrders();
  void pollImapUpiCredits();
  void pollPendingCryptoOrders();
}, 20_000);

// --- Helper to build safe checkout/payment link payload ---
async function buildOrderCheckoutPayload(order: OrderRow, includeServerCredentials = false) {
  const items = JSON.parse(order.items_json) as OrderLineItem[];
  const invoice = db.prepare('SELECT invoice_no, status, reference, paid_at FROM client_invoices WHERE order_id = ?').get(order.id) as
    | { invoice_no: string; status: string; reference: string; paid_at: string }
    | undefined;
  const servers = db
    .prepare('SELECT id, service, name, plan, location, ram, cpu, storage, address, node_name, panel_url, panel_username, credentials_note, status, renewal_at FROM client_servers WHERE order_id = ?')
    .all(order.id) as Array<{
    id: number; service: string; name: string; plan: string; location: string; ram: string; cpu: string; storage: string;
    address: string; node_name: string; panel_url: string; panel_username: string; credentials_note: string; status: string; renewal_at: string;
  }>;

  const isPaidZero = order.exact_amount_inr <= 0 || order.payment_method === 'COUPON';
  const { upiUri, upiConfigured } = isPaidZero ? { upiUri: '', upiConfigured: false } : buildUpiUri(order.exact_amount_inr, order.order_no);
  const effectiveUpiUri = isPaidZero ? '' : (upiConfigured ? upiUri : (order.upi_uri || upiUri));
  const cryptoUri =
    order.payment_method === 'CRYPTO' && order.crypto_address
      ? buildCryptoUri((order.crypto_coin || 'LTC') as CryptoCoin, order.crypto_address, order.crypto_amount)
      : '';

  const qrSource = isPaidZero ? '' : (order.payment_method === 'CRYPTO' ? (cryptoUri || order.crypto_address) : effectiveUpiUri);
  const qrDataUrl = order.status === 'PENDING_PAYMENT' && qrSource ? await makeQrDataUrl(qrSource) : '';

  return {
    orderNo: order.order_no,
    invoiceNo: invoice?.invoice_no || `INV-PX-${order.order_no}`,
    status: order.status,
    paymentMethod: order.payment_method,
    customerName: order.customer_name,
    customerEmailMasked: maskEmail(order.customer_email),
    description: order.description,
    baseAmountInr: order.base_amount_inr,
    couponCode: order.coupon_code || '',
    discountInr: Number(order.discount_inr || 0),
    paiseTag: order.paise_tag,
    exactAmountInr: order.exact_amount_inr,
    upiUri: order.payment_method === 'UPI' ? effectiveUpiUri : '',
    upiAppLinks: order.payment_method === 'UPI' ? buildUpiAppLinks(effectiveUpiUri) : null,
    upiConfigured,
    cryptoCoin: order.crypto_coin,
    cryptoAmount: order.crypto_amount,
    cryptoAddress: order.crypto_address,
    cryptoRateInr: order.crypto_rate_inr,
    cryptoUri,
    qrDataUrl,
    expiresAt: order.expires_at,
    paidAt: order.paid_at,
    provisionedAt: order.provisioned_at,
    createdAt: order.created_at,
    paymentRef: order.status === 'ACTIVE' || order.status === 'PAYMENT_CONFIRMED' || order.status === 'PROVISIONING' ? order.payment_ref : '',
    payLink: `/?pay=${encodeURIComponent(order.order_no)}`,
    items,
    servers: servers.map((s) => ({
      id: s.id,
      service: s.service,
      name: s.name,
      plan: s.plan,
      location: s.location,
      ram: s.ram,
      cpu: s.cpu,
      storage: s.storage,
      status: s.status,
      renewalAt: s.renewal_at,
      ...(includeServerCredentials && (order.status === 'ACTIVE' || s.status === 'Active')
        ? {
            address: s.address,
            nodeName: s.node_name,
            panelUrl: s.panel_url,
            panelUsername: s.panel_username,
            credentialsNote: s.credentials_note,
          }
        : {}),
    })),
  };
}

// --- Auth & Account API Routes ---
app.get('/api/auth/me', (req, res) => {
  const user = sessionUser(req);
  const token = user ? readSessionToken(req) : null;
  res.json({
    user: user ? publicUser(user) : null,
    sessionToken: token || undefined,
    demoLoginEnabled,
    smtpConfigured: getMailerConfig().configured,
    requireEmailVerification: isRequireEmailVerification(),
  });
});

app.post('/api/auth/send-otp', sameOrigin, limitAuthAttempts, async (req, res) => {
  if (!getMailerConfig().configured) {
    res.status(400).json({ error: 'Outbound mail system is not configured on the server yet.' });
    return;
  }
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const purpose = (['register', 'verify-email', 'reset-password'].includes(req.body?.purpose) ? req.body.purpose : 'register') as OtpPurpose;
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Enter a valid email address.' });
    return;
  }
  if (purpose === 'register' && findUserByEmailStmt.get(email)) {
    res.status(409).json({ error: 'An account with that email already exists. Log in or reset your password.' });
    return;
  }
  const baseUrlHint = resolvePublicBaseUrl(req);
  if (purpose === 'reset-password') {
    const existing = findUserByEmailStmt.get(email) as UserRow | undefined;
    if (existing) {
      await createAndSendOtp(email, 'reset-password', baseUrlHint);
    }
    res.json({
      ok: true,
      message: 'If an account matches that Gmail, a 6-digit password reset OTP has been sent.',
    });
    return;
  }
  const result = await createAndSendOtp(email, purpose, baseUrlHint);
  if (!result.sent) {
    res.status(502).json({ error: 'Could not send email right now. Check mail server credentials.' });
    return;
  }
  res.json({ ok: true, message: 'Verification code sent to your email.' });
});

app.post('/api/auth/verify-reset-otp', sameOrigin, limitAuthAttempts, (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Enter a valid Gmail address.' });
    return;
  }
  const user = findUserByEmailStmt.get(email) as UserRow | undefined;
  if (!user) {
    res.status(400).json({ error: 'Invalid or expired OTP.' });
    return;
  }
  const check = verifyOtpCode(email, 'reset-password', code);
  if (!check.ok) {
    res.status(400).json({ error: check.error });
    return;
  }
  const resetToken = createPasswordSetupToken(email);
  res.json({ ok: true, resetToken, email });
});

app.post('/api/auth/verify-email', sameOrigin, requireUser, limitAuthAttempts, (req, res) => {
  const clientUser = (req as Request & { clientUser: UserRow }).clientUser;
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const check = verifyOtpCode(clientUser.email, 'verify-email', code);
  if (!check.ok) {
    res.status(400).json({ error: check.error });
    return;
  }
  db.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').run(clientUser.id);
  const updated = sessionUser(req);
  res.json({ ok: true, user: updated ? publicUser(updated) : null });
});

app.get('/api/auth/setup-context', limitAuthAttempts, (req, res) => {
  const email = typeof req.query?.email === 'string' ? req.query.email.trim().toLowerCase() : '';
  const token = typeof req.query?.token === 'string' ? req.query.token.trim() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Invalid Gmail address in setup link.' });
    return;
  }
  const check = verifyPasswordSetupToken(email, token, false);
  if (!check.ok) {
    res.status(400).json({ error: check.error });
    return;
  }
  const serverRow = db
    .prepare("SELECT panel_username, panel_url, name, service, status FROM client_servers WHERE LOWER(customer_email) = ? ORDER BY id DESC LIMIT 1")
    .get(email) as { panel_username: string; panel_url: string; name: string; service: string; status: string } | undefined;
  const orderRow = db
    .prepare("SELECT order_no, panel_username, description, status FROM orders WHERE LOWER(customer_email) = ? ORDER BY id DESC LIMIT 1")
    .get(email) as { order_no: string; panel_username: string; description: string; status: string } | undefined;
  res.json({
    valid: true,
    email,
    panelUsername: serverRow?.panel_username || orderRow?.panel_username || '',
    panelUrl: serverRow?.panel_url || (process.env.PANEL_URL || 'https://panel.purrlix.online').trim(),
    orderNo: orderRow?.order_no || '',
    serviceSummary: serverRow?.name || orderRow?.description || '',
  });
});

app.post('/api/auth/reset-password', sameOrigin, limitAuthAttempts, async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const token = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
  const autoLogin = Boolean(req.body?.autoLogin);
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  const rawPanelUsername = typeof req.body?.panelUsername === 'string' ? req.body.panelUsername.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Enter a valid email address.' });
    return;
  }
  if (rawPanelUsername && !/^[a-z0-9._-]{3,32}$/.test(rawPanelUsername)) {
    res.status(400).json({ error: 'Panel ID must be 3–32 characters using letters, numbers, dots, dashes, or underscores.' });
    return;
  }
  if (newPassword.length < 10 || newPassword.length > 128) {
    res.status(400).json({ error: 'Password must be 10–128 characters long.' });
    return;
  }
  const check = token ? verifyPasswordSetupToken(email, token, true) : verifyOtpCode(email, 'reset-password', code);
  if (!check.ok) {
    res.status(400).json({ error: check.error });
    return;
  }
  const user = findUserByEmailStmt.get(email) as UserRow | undefined;
  if (!user) {
    res.status(400).json({ error: 'Account not found for this email.' });
    return;
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = await passwordHash(newPassword, salt);
  runTransaction(() => {
    db.prepare('UPDATE users SET password_salt = ?, password_hash = ?, email_verified = 1 WHERE id = ?').run(salt, hash, user.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(user.id);
  });

  const panelSync = await syncPanelCredentialsForEmail({
    email,
    fullName: user.name || email.split('@')[0],
    desiredUsername: rawPanelUsername || undefined,
    newPassword,
  });

  if (autoLogin || token) {
    const sessionToken = issueSession(req, res, user.id);
    const refreshed = findUserByEmailStmt.get(email) as UserRow | undefined;
    res.json({
      ok: true,
      user: refreshed ? publicUser(refreshed) : null,
      sessionToken,
      panelUsername: panelSync.panelUsername,
      panelUrl: panelSync.panelUrl,
      panelSynced: panelSync.panelSynced,
      message: panelSync.panelUsername
        ? `Saved password & Panel ID (${panelSync.panelUsername}).`
        : 'Password saved! Signing you in…',
    });
    return;
  }
  res.json({
    ok: true,
    panelUsername: panelSync.panelUsername,
    panelUrl: panelSync.panelUrl,
    panelSynced: panelSync.panelSynced,
    message: 'Password updated. Sign in with your new password.',
  });
});

app.post('/api/auth/register', sameOrigin, limitAuthAttempts, async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';
  const discordName = typeof req.body?.discordName === 'string' ? req.body.discordName.trim().slice(0, 80) : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const otpCode = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Enter a valid email address.' });
    return;
  }
  if (password.length < 10 || password.length > 128) {
    res.status(400).json({ error: 'Password must be 10–128 characters long.' });
    return;
  }
  let emailVerified = 0;
  if (otpCode) {
    const check = verifyOtpCode(email, 'register', otpCode);
    if (!check.ok) {
      res.status(400).json({ error: check.error });
      return;
    }
    emailVerified = 1;
  } else if (isRequireEmailVerification()) {
    res.status(400).json({ error: 'Verify your email with the 6-digit code first.' });
    return;
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hash = await passwordHash(password, salt);
  const createdAt = new Date().toISOString();
  try {
    const result = db
      .prepare('INSERT INTO users (email, password_salt, password_hash, created_at, display_name, billing_email, discord_name, email_verified) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .run(email, salt, hash, createdAt, name || email.split('@')[0], email, discordName, emailVerified);
    const userId = Number(result.lastInsertRowid);
    // Attach any prior guest orders/invoices/servers created with this email
    db.prepare('UPDATE orders SET user_id = ? WHERE user_id IS NULL AND customer_email = ?').run(userId, email);
    db.prepare('UPDATE client_invoices SET user_id = ? WHERE user_id IS NULL AND customer_email = ?').run(userId, email);
    db.prepare('UPDATE client_servers SET user_id = ? WHERE user_id IS NULL AND customer_email = ?').run(userId, email);

    const sessionToken = issueSession(req, res, userId);

    const welcomeHtml = `
      <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:24px auto;padding:28px;background:#0e0916;color:#f4f5fb;border-radius:16px;border:1px solid #2b1d3d">
        <div style="font-size:12px;letter-spacing:.18em;color:#c054ff;font-weight:700">PURRLIX HOSTING</div>
        <h2 style="margin:10px 0 8px;color:#ffffff">Welcome to Purrlix, ${escapeEmailHtml(name || email.split('@')[0])}!</h2>
        <p style="color:#b7aec6;font-size:14px;line-height:1.6">Your Purrlix Hosting account is active. You can manage orders, download tax invoices, and access server credentials from your Client Area anytime.</p>
      </div>`;
    void sendTransactionalEmail(email, 'Welcome to Purrlix Hosting', welcomeHtml, `Welcome to Purrlix Hosting! Your account (${email}) is ready.`);

    res.status(201).json({
      sessionToken,
      user: publicUser({
        id: userId,
        email,
        createdAt,
        name: name || email.split('@')[0],
        avatar: '',
        discordName,
        billingEmail: email,
        currency: 'INR',
        renewalReminders: 1,
        orderNotifications: 1,
        twoFactor: 0,
        isAdmin: 0,
        emailVerified,
      }),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('UNIQUE')) {
      res.status(409).json({ error: 'An account with that email already exists. Log in instead.' });
      return;
    }
    throw error;
  }
});

app.post('/api/auth/login', sameOrigin, limitAuthAttempts, async (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (email.length > 254 || password.length > 128) {
    res.status(400).json({ error: 'Check your email and password, then try again.' });
    return;
  }
  const user = findUserByEmailStmt.get(email) as UserRow | undefined;
  const salt = user?.salt || 'purrlix-login-padding-salt';
  const actual = await passwordHash(password, salt);
  const expected = user?.hash || '0'.repeat(128);
  const matches = crypto.timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(expected, 'hex'));
  if (!user || !matches) {
    res.status(401).json({ error: 'Email or password is incorrect.' });
    return;
  }
  const sessionToken = issueSession(req, res, user.id, isUserAdmin(user.email, user.isAdmin) && !getConfiguredAdminToken() ? 1 : 0);
  res.json({ user: publicUser(user), sessionToken });
});

app.post('/api/auth/demo', sameOrigin, (req, res) => {
  if (!demoLoginEnabled) {
    res.status(403).json({ error: 'Preview demo login is disabled.' });
    return;
  }
  const user = findUserByEmailStmt.get('demo@purrlix.gg') as UserRow | undefined;
  if (!user) {
    res.status(404).json({ error: 'Preview account not available.' });
    return;
  }
  const sessionToken = issueSession(req, res, user.id);
  res.json({ user: publicUser(user), sessionToken });
});

app.post('/api/auth/logout', sameOrigin, (req, res) => {
  const token = readSessionToken(req);
  if (token) deleteSessionStmt.run(hashToken(token));
  clearSessionCookie(req, res);
  res.json({ ok: true });
});

app.post('/api/checkout/send-code', sameOrigin, limitAuthAttempts, async (req, res) => {
  if (!getMailerConfig().configured) {
    res.status(400).json({ error: 'Outbound mail system is not configured on the server yet.' });
    return;
  }
  const viewer = sessionUser(req);
  if (!viewer) {
    res.status(401).json({ error: 'Sign in or create an account first so we can send the verification code to your signup Gmail.' });
    return;
  }
  const email = viewer.email.trim().toLowerCase();
  const requestedEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (requestedEmail && requestedEmail !== email) {
    res.status(400).json({ error: `Verification codes can only be sent to your signed-up Gmail (${email}).` });
    return;
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Your account email is invalid.' });
    return;
  }
  const baseUrlHint = resolvePublicBaseUrl(req);
  const result = await createAndSendOtp(email, 'checkout-verify', baseUrlHint);
  if (!result.sent) {
    res.status(502).json({ error: 'Could not send verification code right now. Check email configuration.' });
    return;
  }
  res.json({ ok: true, email, message: `6-digit verification code sent to ${email}.` });
});

app.post('/api/checkout/verify-code', sameOrigin, limitAuthAttempts, async (req, res) => {
  const viewer = sessionUser(req);
  if (!viewer) {
    res.status(401).json({ error: 'Sign in or create an account first to verify your signup Gmail.' });
    return;
  }
  const email = viewer.email.trim().toLowerCase();
  const requestedEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (requestedEmail && requestedEmail !== email) {
    res.status(400).json({ error: `Checkout verification is locked to your signed-up Gmail (${email}).` });
    return;
  }
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Your account email is invalid.' });
    return;
  }
  const check = verifyOtpCode(email, 'checkout-verify', code);
  if (!check.ok) {
    res.status(400).json({ error: check.error });
    return;
  }

  let accountUser = findUserByEmailStmt.get(email) as UserRow | undefined;
  if (accountUser && !accountUser.emailVerified) {
    db.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').run(accountUser.id);
    accountUser = findUserByEmailStmt.get(email) as UserRow | undefined;
  }
  if (accountUser && name && name !== accountUser.name) {
    db.prepare('UPDATE users SET display_name = ? WHERE id = ?').run(name, accountUser.id);
    accountUser = findUserByEmailStmt.get(email) as UserRow | undefined;
  }

  const verificationToken = createCheckoutVerifiedToken(email);
  let issuedUser: ReturnType<typeof publicUser> | undefined;
  let issuedSessionToken: string | undefined;
  if (accountUser) {
    issuedSessionToken = issueSession(req, res, accountUser.id);
    issuedUser = publicUser(accountUser);
  }

  res.json({
    ok: true,
    email,
    verificationToken,
    ...(issuedUser ? { user: issuedUser, sessionToken: issuedSessionToken } : {}),
  });
});

// --- Customer Console Routes ---
app.get('/api/client', requireUser, (req, res) => {
  expireStaleOrders();
  const user = (req as Request & { clientUser: UserRow }).clientUser;
  const userId = user.id;
  res.json({
    user: publicUser(user),
    servers: db
      .prepare(`
        SELECT cs.id, cs.service, cs.name, cs.plan, cs.location, cs.ram, cs.cpu, cs.storage,
               cs.address, cs.node_name AS nodeName, cs.panel_url AS panelUrl,
               cs.panel_username AS panelUsername, cs.credentials_note AS credentialsNote,
               cs.status, cs.renewal_at AS renewalAt, cs.created_at AS createdAt
        FROM client_servers cs
        LEFT JOIN orders o ON o.id = cs.order_id
        WHERE cs.user_id = ?
          AND LOWER(cs.status) != 'pending payment'
          AND (o.id IS NULL OR o.status IN ('PAYMENT_CONFIRMED', 'PROVISIONING', 'ACTIVE'))
        ORDER BY cs.id DESC
      `)
      .all(userId),
    invoices: db
      .prepare('SELECT client_invoices.id, client_invoices.invoice_no AS invoiceNo, orders.order_no AS orderNo, client_invoices.description, client_invoices.amount, client_invoices.currency, client_invoices.method, client_invoices.status, client_invoices.reference, client_invoices.created_at AS createdAt, client_invoices.paid_at AS paidAt, client_invoices.server_id AS serverId, client_invoices.order_id AS orderId FROM client_invoices LEFT JOIN orders ON orders.id = client_invoices.order_id WHERE client_invoices.user_id = ? ORDER BY client_invoices.id DESC')
      .all(userId),
    orders: db
      .prepare('SELECT id, order_no AS orderNo, description, base_amount_inr AS baseAmountInr, exact_amount_inr AS exactAmountInr, payment_method AS paymentMethod, crypto_coin AS cryptoCoin, crypto_amount AS cryptoAmount, payment_ref AS paymentRef, status, expires_at AS expiresAt, paid_at AS paidAt, created_at AS createdAt FROM orders WHERE user_id = ? ORDER BY id DESC')
      .all(userId),
    tickets: db
      .prepare('SELECT id, ticket_no AS ticketNo, subject, category, server_name AS serverName, details, status, created_at AS createdAt FROM client_tickets WHERE user_id = ? ORDER BY id DESC')
      .all(userId),
  });
});

app.put('/api/client/profile', sameOrigin, requireUser, (req, res) => {
  const clientUser = (req as Request & { clientUser: UserRow }).clientUser;
  const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 80) : '';
  const avatar = typeof req.body?.avatar === 'string' ? req.body.avatar : '';
  const discordName = typeof req.body?.discordName === 'string' ? req.body.discordName.trim().slice(0, 80) : '';
  const billingEmail = typeof req.body?.billingEmail === 'string' ? req.body.billingEmail.trim().toLowerCase().slice(0, 254) : '';
  const currency = ['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'SGD', 'THB', 'JPY'].includes(req.body?.currency) ? req.body.currency : 'INR';
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(billingEmail)) {
    res.status(400).json({ error: 'Enter a display name and valid billing email.' });
    return;
  }
  if (
    avatar.length > 1_500_000 ||
    (avatar && !/^(preset:(violet|aurora|ember|orbit|glitch|lilac|signal|nebula)$|https:\/\/|data:image\/(png|jpeg|webp|gif);base64,)/i.test(avatar))
  ) {
    res.status(400).json({ error: 'Choose a supported image under 1 MB or a secure image URL.' });
    return;
  }
  db.prepare('UPDATE users SET display_name = ?, avatar = ?, discord_name = ?, billing_email = ?, currency = ?, renewal_reminders = ?, order_notifications = ? WHERE id = ?')
    .run(name, avatar, discordName, billingEmail, currency, req.body?.renewalReminders === false ? 0 : 1, req.body?.orderNotifications === false ? 0 : 1, clientUser.id);
  const updated = sessionUser(req);
  res.json({ user: updated ? publicUser(updated) : null });
});

app.post('/api/client/password', sameOrigin, requireUser, async (req, res) => {
  const clientUser = (req as Request & { clientUser: UserRow }).clientUser;
  const current = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
  const next = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
  if (next.length < 10 || next.length > 128) {
    res.status(400).json({ error: 'New password must be 10–128 characters long.' });
    return;
  }
  const user = findUserByEmailStmt.get(clientUser.email) as UserRow | undefined;
  if (!user?.salt || !user?.hash) {
    res.status(400).json({ error: 'Account not found.' });
    return;
  }
  const actual = await passwordHash(current, user.salt);
  if (!crypto.timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(user.hash, 'hex'))) {
    res.status(400).json({ error: 'Current password is incorrect.' });
    return;
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = await passwordHash(next, salt);
  db.prepare('UPDATE users SET password_salt = ?, password_hash = ? WHERE id = ?').run(salt, hash, user.id);
  res.json({ ok: true });
});

app.post('/api/client/tickets', sameOrigin, requireUser, (req, res) => {
  const clientUser = (req as Request & { clientUser: UserRow }).clientUser;
  const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim().slice(0, 120) : '';
  const details = typeof req.body?.details === 'string' ? req.body.details.trim().slice(0, 5000) : '';
  const category = ['Billing', 'Upgrade', 'Technical', 'General'].includes(req.body?.category) ? req.body.category : 'General';
  const serverName = typeof req.body?.serverName === 'string' ? req.body.serverName.trim().slice(0, 100) : '';
  if (subject.length < 4 || details.length < 10) {
    res.status(400).json({ error: 'Add a subject and at least 10 characters of detail.' });
    return;
  }
  const ticketNo = `TKT-${crypto.randomInt(100000, 999999)}`;
  const createdAt = new Date().toISOString();
  const result = db
    .prepare('INSERT INTO client_tickets (user_id, ticket_no, subject, category, server_name, details, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
    .run(clientUser.id, ticketNo, subject, category, serverName, details, 'Open', createdAt);
  res.status(201).json({
    ticket: { id: Number(result.lastInsertRowid), ticketNo, subject, category, serverName, details, status: 'Open', createdAt },
  });
});

// --- Public Payment, Checkout, Rates & Order Tracking Endpoints ---
app.get('/api/crypto/rates', async (_req, res) => {
  const rates = await getCryptoRatesInr();
  res.json({
    rates,
    coins: SUPPORTED_COINS.map((coin) => ({
      coin,
      rateInr: rates[coin],
      configured: Boolean(getCryptoAddress(coin) || (process.env.PAYRAM_BASE_URL && process.env.PAYRAM_API_KEY)),
    })),
  });
});

app.post('/api/coupons/validate', limitPublicOrders, (req, res) => {
  const code = normalizeCouponCode(req.body?.code);
  const rawItems = Array.isArray(req.body?.items) ? req.body.items.slice(0, 10) : [];
  const rawAddons = Array.isArray(req.body?.addons) ? req.body.addons.slice(0, 5) : [];

  if (!rawItems.length) {
    // Allow preview validation from Client Area when no cart items are attached
    if (!code || code.length < 3) {
      res.status(400).json({ error: 'Enter a valid coupon code.' });
      return;
    }
    const coupon = db.prepare('SELECT * FROM coupons WHERE code = ?').get(code) as CouponRow | undefined;
    if (!coupon || !coupon.is_active) {
      res.status(404).json({ error: 'Coupon not found or inactive.' });
      return;
    }
    if (coupon.expires_at && new Date(coupon.expires_at).getTime() <= Date.now()) {
      res.status(400).json({ error: `Coupon "${coupon.code}" has expired.` });
      return;
    }
    if (coupon.max_uses > 0 && coupon.used_count >= coupon.max_uses) {
      res.status(400).json({ error: `Coupon "${coupon.code}" has reached its usage limit.` });
      return;
    }
    const s = serializeCoupon(coupon);
    const previewSummary = s.discountType === 'FLAT_INR' ? `Flat ₹${s.discountValue} off` : `${s.discountValue}% off`;
    res.json({
      valid: true,
      code: s.code,
      discountType: s.discountType,
      discountValue: s.discountValue,
      appliesTo: s.appliesTo,
      targetPlan: s.targetPlan,
      targetPlanLabel: s.targetPlanLabel,
      minOrderInr: s.minOrderInr,
      maxDiscountInr: s.maxDiscountInr,
      subtotalInr: 0,
      discountInr: 0,
      finalInr: 0,
      summary: s.targetPlanLabel ? `${previewSummary} · ${s.targetPlanLabel}` : previewSummary,
    });
    return;
  }

  const resolved = resolveCatalogItemsFromRequest(rawItems, rawAddons);
  if (resolved.ok === false) {
    res.status(400).json({ error: (resolved as { ok: false; error: string }).error });
    return;
  }
  const evalResult = evaluateCouponForItems(code, resolved.items);
  if (evalResult.ok === false) {
    res.status(400).json({ error: (evalResult as { ok: false; error: string }).error });
    return;
  }
  res.json({
    valid: true,
    code: evalResult.coupon.code,
    discountType: evalResult.coupon.discount_type === 'FLAT_INR' ? 'FLAT_INR' : 'PERCENT',
    discountValue: evalResult.coupon.discount_value,
    appliesTo: evalResult.coupon.applies_to,
    targetPlan: evalResult.coupon.target_plan || '',
    targetPlanLabel: evalResult.coupon.target_plan_label || '',
    subtotalInr: evalResult.subtotalInr,
    discountInr: evalResult.discountInr,
    finalInr: evalResult.finalInr,
    summary: evalResult.summary,
  });
});

app.post('/api/orders', sameOrigin, limitPublicOrders, async (req, res) => {
  expireStaleOrders();
  const authUser = sessionUser(req);
  if (!authUser) {
    res.status(401).json({ error: 'Sign in or create an account first so your order verifies against your signup Gmail.' });
    return;
  }
  const rawItems = Array.isArray(req.body?.items) ? req.body.items.slice(0, 10) : [];
  const rawAddons = Array.isArray(req.body?.addons) ? req.body.addons.slice(0, 5) : [];

  if (!rawItems.length) {
    res.status(400).json({ error: 'Add at least one hosting plan before checking out.' });
    return;
  }

  const customerName =
    (typeof req.body?.customerName === 'string' ? req.body.customerName.trim().slice(0, 80) : '') ||
    authUser.name ||
    '';
  const customerEmail = authUser.email.trim().toLowerCase();
  const requestedEmail = typeof req.body?.customerEmail === 'string' ? req.body.customerEmail.trim().toLowerCase().slice(0, 254) : '';
  if (requestedEmail && requestedEmail !== customerEmail) {
    res.status(400).json({ error: `Orders can only be placed using your signed-up Gmail (${customerEmail}).` });
    return;
  }
  const discordUsername =
    (typeof req.body?.discordUsername === 'string' ? req.body.discordUsername.trim().slice(0, 80) : '') ||
    authUser.discordName ||
    '';

  if (!customerName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
    res.status(400).json({ error: 'Enter your name and ensure your account has a valid Gmail address.' });
    return;
  }

  const verificationToken = typeof req.body?.verificationToken === 'string' ? req.body.verificationToken.trim() : '';
  const emailVerifyCheck = verifyCheckoutVerifiedToken(customerEmail, verificationToken, false);
  if (!emailVerifyCheck.ok) {
    res.status(400).json({ error: emailVerifyCheck.error });
    return;
  }

  const rawPanelUsername = typeof req.body?.panelUsername === 'string' ? req.body.panelUsername.trim().toLowerCase() : '';
  const rawPanelPassword = typeof req.body?.panelPassword === 'string' ? req.body.panelPassword : '';
  if (rawPanelUsername && !/^[a-z0-9._-]{3,32}$/.test(rawPanelUsername)) {
    res.status(400).json({ error: 'Panel ID (username) must be 3–32 characters using letters, numbers, dots, dashes, or underscores.' });
    return;
  }
  if (rawPanelPassword && (rawPanelPassword.length < 8 || rawPanelPassword.length > 72)) {
    res.status(400).json({ error: 'Panel password must be 8–72 characters long.' });
    return;
  }
  const encryptedPanelPassword = rawPanelPassword ? encryptPanelSecret(rawPanelPassword) : '';
  const publicBaseUrl = resolvePublicBaseUrl(req);

  const resolvedItems = resolveCatalogItemsFromRequest(rawItems, rawAddons);
  if (resolvedItems.ok === false) {
    res.status(400).json({ error: (resolvedItems as { ok: false; error: string }).error });
    return;
  }
  const validatedItems = resolvedItems.items;
  const hasFreePlanInCart = validatedItems.some((item) => item.id === 'bot-free');
  if (hasFreePlanInCart) {
    res.status(400).json({ error: 'Free 1 GB Bot servers must be created on the Free Hosting page after Discord authentication and feedback.' });
    return;
  }
  const hasDiscordOnlyPlan = validatedItems.some(
    (item) => item.service !== 'Add-on' && !item.service.toLowerCase().includes('bot')
  );
  if (hasDiscordOnlyPlan) {
    res.status(400).json({
      error: 'Minecraft servers and Cloud VPS plans can only be ordered through our Discord server: https://discord.gg/2D8Q9WTzTT',
    });
    return;
  }

  const baseAmountInr = validatedItems.reduce((sum, item) => sum + item.priceInr * item.quantity, 0);
  const requestedCouponCode = normalizeCouponCode(req.body?.couponCode);
  let appliedCoupon: { id: number; code: string; discountInr: number; payableInr: number } | null = null;
  if (requestedCouponCode) {
    const couponCheck = evaluateCouponForItems(requestedCouponCode, validatedItems);
    if (couponCheck.ok === false) {
      res.status(400).json({ error: (couponCheck as { ok: false; error: string }).error });
      return;
    }
    appliedCoupon = {
      id: couponCheck.coupon.id,
      code: couponCheck.coupon.code,
      discountInr: couponCheck.discountInr,
      payableInr: couponCheck.finalInr,
    };
  }
  const payableAmountInr = appliedCoupon ? appliedCoupon.payableInr : Number(baseAmountInr.toFixed(2));
  const discountAmountInr = appliedCoupon ? appliedCoupon.discountInr : 0;
  const appliedCouponCode = appliedCoupon ? appliedCoupon.code : '';
  const isFreeOrder = payableAmountInr <= 0;

  const paymentMethod = isFreeOrder ? 'COUPON' : (req.body?.paymentMethod === 'CRYPTO' ? 'CRYPTO' : 'UPI');
  const requestedCoin = String(req.body?.cryptoCoin || 'LTC').toUpperCase() as CryptoCoin;
  const cryptoCoin: CryptoCoin = SUPPORTED_COINS.includes(requestedCoin) ? requestedCoin : 'LTC';

  const orderNo = `PX-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const invoiceNo = `INV-PX-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const createdAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  const description = validatedItems
    .map((item) => `${item.quantity > 1 ? `${item.quantity}x ` : ''}${item.service} · ${item.title}${item.runtime ? ` (${item.runtime})` : ''}`)
    .join(', ')
    .slice(0, 500);

  let cryptoAmount = '';
  let cryptoAddress = '';
  let cryptoRateInr = 0;
  let payramPaymentId = '';

  if (paymentMethod === 'CRYPTO') {
    const rates = await getCryptoRatesInr();
    cryptoRateInr = rates[cryptoCoin];
    const payram = await createPayramPayment(orderNo, payableAmountInr, cryptoCoin, customerEmail);
    if (payram && payram.address) {
      payramPaymentId = payram.id;
      cryptoAddress = payram.address;
      cryptoAmount = payram.amount || formatCryptoAmount(payableAmountInr, cryptoRateInr, cryptoCoin);
    } else {
      cryptoAddress = getCryptoAddress(cryptoCoin);
      cryptoAmount = formatCryptoAmount(payableAmountInr, cryptoRateInr, cryptoCoin);
    }
  }

  const emailOwner = findUserByEmailStmt.get(customerEmail) as UserRow | undefined;
  const orderUserId = authUser?.id ?? emailOwner?.id ?? null;

  let createdOrder: OrderRow;
  try {
    createdOrder = runTransaction(() => {
      if (appliedCoupon) {
        const incRes = db
          .prepare('UPDATE coupons SET used_count = used_count + 1 WHERE id = ? AND is_active = 1 AND (max_uses = 0 OR used_count < max_uses)')
          .run(appliedCoupon.id);
        if (Number(incRes.changes) === 0) {
          throw new Error('COUPON_UNAVAILABLE');
        }
      }

      const paiseTag = 0;
      const exactAmountInr = isFreeOrder ? 0 : Number(payableAmountInr.toFixed(2));
      const { upiUri } = paymentMethod === 'UPI' ? buildUpiUri(exactAmountInr, orderNo) : { upiUri: '' };

      const orderRes = db
        .prepare(`
          INSERT INTO orders (
            order_no, user_id, customer_name, customer_email, discord_username,
            items_json, description, base_amount_inr, paise_tag, exact_amount_inr,
            payment_method, crypto_coin, crypto_amount, crypto_address, crypto_rate_inr,
            payram_payment_id, upi_uri, panel_username, panel_password_enc, public_base_url,
            coupon_code, discount_inr, status, expires_at, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_PAYMENT', ?, ?)
        `)
        .run(
          orderNo,
          orderUserId,
          customerName,
          customerEmail,
          discordUsername,
          JSON.stringify(validatedItems),
          description,
          baseAmountInr,
          paiseTag,
          exactAmountInr,
          paymentMethod,
          paymentMethod === 'CRYPTO' ? cryptoCoin : '',
          cryptoAmount,
          cryptoAddress,
          cryptoRateInr,
          payramPaymentId,
          upiUri,
          rawPanelUsername,
          encryptedPanelPassword,
          publicBaseUrl,
          appliedCouponCode,
          discountAmountInr,
          expiresAt,
          createdAt,
        );
      const orderId = Number(orderRes.lastInsertRowid);

      db.prepare(`
        INSERT INTO client_invoices (
          user_id, order_id, invoice_no, description, amount, currency,
          method, status, reference, customer_name, customer_email, created_at
        ) VALUES (?, ?, ?, ?, ?, 'INR', ?, 'PENDING', '', ?, ?, ?)
      `).run(
        orderUserId,
        orderId,
        invoiceNo,
        appliedCouponCode ? `${description} (Coupon ${appliedCouponCode}: -₹${discountAmountInr})`.slice(0, 500) : description,
        exactAmountInr,
        paymentMethod === 'COUPON'
          ? (appliedCouponCode ? `Coupon (${appliedCouponCode})` : 'Coupon (100% Off)')
          : paymentMethod === 'CRYPTO'
            ? `Crypto (${cryptoCoin})`
            : 'UPI',
        customerName,
        customerEmail,
        createdAt,
      );

      verifyCheckoutVerifiedToken(customerEmail, verificationToken, true);

      return db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as OrderRow;
    });
  } catch (err) {
    if (err instanceof Error && err.message === 'COUPON_UNAVAILABLE') {
      res.status(409).json({ error: 'This coupon just reached its usage limit. Remove it or try another coupon.' });
      return;
    }
    throw err;
  }

  if (isFreeOrder) {
    const refCode = `COUPON-${appliedCouponCode || 'FREE'}-${orderNo}`;
    const provisioned = await confirmAndFulfillOrder(
      createdOrder.id,
      [refCode],
      'ADMIN_MANUAL',
      `100% covered by coupon ${appliedCouponCode}`,
    );
    const readyOrder = provisioned.ok && provisioned.order ? provisioned.order : createdOrder;
    res.status(201).json(await buildOrderCheckoutPayload(readyOrder, false));
    return;
  }

  const payload = await buildOrderCheckoutPayload(createdOrder, false);
  res.status(201).json(payload);
});

app.post('/api/orders/:id/switch-method', sameOrigin, limitPublicOrders, async (req, res) => {
  expireStaleOrders();
  const orderIdParam = String(req.params.id || '').trim().toUpperCase();
  const existing = db.prepare('SELECT * FROM orders WHERE order_no = ?').get(orderIdParam) as OrderRow | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (existing.status !== 'PENDING_PAYMENT') {
    res.status(400).json({ error: 'Payment method can only be changed while payment is pending.' });
    return;
  }

  const paymentMethod = req.body?.paymentMethod === 'CRYPTO' ? 'CRYPTO' : 'UPI';
  const requestedCoin = String(req.body?.cryptoCoin || 'LTC').toUpperCase() as CryptoCoin;
  const cryptoCoin: CryptoCoin = SUPPORTED_COINS.includes(requestedCoin) ? requestedCoin : 'LTC';
  const payableInr = Math.max(0, Number((existing.base_amount_inr - Number(existing.discount_inr || 0)).toFixed(2)));
  if (payableInr <= 0) {
    res.status(400).json({ error: 'Order total is ₹0; no payment method needed.' });
    return;
  }

  let cryptoAmount = '';
  let cryptoAddress = '';
  let cryptoRateInr = 0;
  let payramPaymentId = '';

  if (paymentMethod === 'CRYPTO') {
    const rates = await getCryptoRatesInr();
    cryptoRateInr = rates[cryptoCoin];
    const payram = await createPayramPayment(existing.order_no, payableInr, cryptoCoin, existing.customer_email);
    if (payram && payram.address) {
      payramPaymentId = payram.id;
      cryptoAddress = payram.address;
      cryptoAmount = payram.amount || formatCryptoAmount(payableInr, cryptoRateInr, cryptoCoin);
    } else {
      cryptoAddress = getCryptoAddress(cryptoCoin);
      cryptoAmount = formatCryptoAmount(payableInr, cryptoRateInr, cryptoCoin);
    }
  }

  const updated = runTransaction(() => {
    const paiseTag = 0;
    const exactAmountInr = payableInr;
    const { upiUri } = paymentMethod === 'UPI' ? buildUpiUri(exactAmountInr, existing.order_no) : { upiUri: '' };

    db.prepare(`
      UPDATE orders SET
        payment_method = ?, paise_tag = ?, exact_amount_inr = ?,
        crypto_coin = ?, crypto_amount = ?, crypto_address = ?, crypto_rate_inr = ?,
        payram_payment_id = ?, upi_uri = ?
      WHERE id = ?
    `).run(
      paymentMethod,
      paiseTag,
      exactAmountInr,
      paymentMethod === 'CRYPTO' ? cryptoCoin : '',
      cryptoAmount,
      cryptoAddress,
      cryptoRateInr,
      payramPaymentId,
      upiUri,
      existing.id,
    );

    db.prepare('UPDATE client_invoices SET amount = ?, method = ? WHERE order_id = ?')
      .run(exactAmountInr, paymentMethod === 'CRYPTO' ? `Crypto (${cryptoCoin})` : 'UPI', existing.id);

    return db.prepare('SELECT * FROM orders WHERE id = ?').get(existing.id) as OrderRow;
  });

  res.json(await buildOrderCheckoutPayload(updated, false));
});

app.get('/api/orders/:id/status', limitPublicOrders, async (req, res) => {
  expireStaleOrders();
  const orderNo = String(req.params.id || '').trim().toUpperCase();
  let order = db.prepare('SELECT * FROM orders WHERE order_no = ?').get(orderNo) as OrderRow | undefined;
  if (!order) {
    res.status(404).json({ error: 'No order found with that Order ID.' });
    return;
  }

  if (order.status === 'PENDING_PAYMENT' && order.payment_method === 'CRYPTO') {
    const lastPoll = cryptoPollLock.get(order.id) || 0;
    if (Date.now() - lastPoll > 10_000) {
      cryptoPollLock.set(order.id, Date.now());
      await checkCryptoOrderOnServer(order);
      order = db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id) as OrderRow;
    }
  }

  const viewer = sessionUser(req);
  const isOwner = Boolean(viewer && (viewer.id === order.user_id || viewer.email.toLowerCase() === order.customer_email.toLowerCase()));
  const payload = await buildOrderCheckoutPayload(order, isOwner);
  res.json(payload);
});

app.get('/api/payment-links/:id', limitPublicOrders, async (req, res) => {
  expireStaleOrders();
  const orderNo = String(req.params.id || '').trim().toUpperCase();
  const order = db.prepare('SELECT * FROM orders WHERE order_no = ?').get(orderNo) as OrderRow | undefined;
  if (!order) {
    res.status(404).json({ error: 'Payment link not found or no longer active.' });
    return;
  }
  const viewer = sessionUser(req);
  const isOwner = Boolean(viewer && (viewer.id === order.user_id || viewer.email.toLowerCase() === order.customer_email.toLowerCase()));
  res.json(await buildOrderCheckoutPayload(order, isOwner));
});

// --- Admin Queue Endpoints (Protected by Session + ADMIN_TOKEN) ---
app.get('/api/admin/status', requireUser, (req, res) => {
  const user = (req as Request & { clientUser: UserRow }).clientUser;
  const adminAllowed = isUserAdmin(user.email, user.isAdmin);
  if (!adminAllowed) {
    res.json({
      isAllowed: false,
      isUnlocked: false,
      needsSetup: false,
      usingEnvToken: false,
      adminEmailHint: Boolean(getConfiguredAdminEmail()),
    });
    return;
  }
  const envConfigured = Boolean(getConfiguredAdminToken());
  const storedConfigured = Boolean(getStoredAdminHash());
  const autoUnlocked = Boolean(getConfiguredAdminEmail()) && !envConfigured;
  res.json({
    isAllowed: true,
    isUnlocked: Boolean(user.adminUnlocked) || autoUnlocked,
    needsSetup: !autoUnlocked && !envConfigured && !storedConfigured,
    usingEnvToken: envConfigured,
  });
});

app.post('/api/admin/setup', sameOrigin, requireUser, limitAuthAttempts, async (req, res) => {
  const user = (req as Request & { clientUser: UserRow }).clientUser;
  if (!isUserAdmin(user.email, user.isAdmin)) {
    res.status(403).json({ error: 'Admin access is restricted to the configured admin Gmail account.' });
    return;
  }
  if (getConfiguredAdminToken() || getStoredAdminHash()) {
    res.status(409).json({ error: 'Admin passcode is already configured.' });
    return;
  }
  const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
  if (passcode.length < 10 || passcode.length > 128) {
    res.status(400).json({ error: 'Admin passcode must be 10–128 characters.' });
    return;
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = await passwordHash(passcode, salt);
  runTransaction(() => {
    const existing = db.prepare("SELECT value FROM app_settings WHERE key = 'admin_passcode_hash'").get();
    if (existing) throw new Error('Already configured');
    db.prepare("INSERT INTO app_settings (key, value) VALUES ('admin_passcode_hash', ?)").run(JSON.stringify({ salt, hash }));
  });

  const token = readSessionToken(req);
  if (token) {
    db.prepare('UPDATE sessions SET admin_unlocked = 1 WHERE token_hash = ?').run(hashToken(token));
  }
  res.json({ ok: true, isUnlocked: true });
});

app.post('/api/admin/unlock', sameOrigin, requireUser, limitAuthAttempts, async (req, res) => {
  const user = (req as Request & { clientUser: UserRow }).clientUser;
  if (!isUserAdmin(user.email, user.isAdmin)) {
    res.status(403).json({ error: 'Admin access is restricted to the configured admin Gmail account.' });
    return;
  }
  if (getConfiguredAdminEmail() && !getConfiguredAdminToken()) {
    const token = readSessionToken(req);
    if (token) {
      db.prepare('UPDATE sessions SET admin_unlocked = 1 WHERE token_hash = ?').run(hashToken(token));
    }
    res.json({ ok: true, isUnlocked: true });
    return;
  }
  const passcode = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
  const valid = await verifyAdminTokenValue(passcode);
  if (!valid) {
    res.status(403).json({ error: 'Invalid admin token.' });
    return;
  }
  const token = readSessionToken(req);
  if (token) {
    db.prepare('UPDATE sessions SET admin_unlocked = 1 WHERE token_hash = ?').run(hashToken(token));
  }
  res.json({ ok: true, isUnlocked: true });
});

app.get('/api/admin/orders', requireAdmin, (_req, res) => {
  expireStaleOrders();
  const orders = db.prepare('SELECT * FROM orders ORDER BY id DESC LIMIT 100').all() as OrderRow[];
  const invoices = db.prepare('SELECT * FROM client_invoices ORDER BY id DESC LIMIT 100').all() as Array<{
    order_id: number; invoice_no: string; status: string; reference: string;
  }>;
  const servers = db.prepare('SELECT * FROM client_servers ORDER BY id DESC LIMIT 200').all() as Array<{
    id: number; order_id: number; service: string; name: string; plan: string; location: string;
    ram: string; cpu: string; storage: string; address: string; node_name: string;
    panel_url: string; panel_username: string; credentials_note: string; status: string;
  }>;

  const invByOrder = new Map(invoices.map((i) => [i.order_id, i]));
  res.json({
    orders: orders.map((o) => ({
      id: o.id,
      orderNo: o.order_no,
      invoiceNo: invByOrder.get(o.id)?.invoice_no || '',
      customerName: o.customer_name,
      customerEmail: o.customer_email,
      discordUsername: o.discord_username,
      description: o.description,
      baseAmountInr: o.base_amount_inr,
      couponCode: o.coupon_code || '',
      discountInr: Number(o.discount_inr || 0),
      exactAmountInr: o.exact_amount_inr,
      paiseTag: o.paise_tag,
      paymentMethod: o.payment_method,
      cryptoCoin: o.crypto_coin,
      cryptoAmount: o.crypto_amount,
      status: o.status,
      paymentRef: o.payment_ref,
      verifiedBy: o.verified_by,
      isCustom: !!o.is_custom,
      payLink: `/?pay=${encodeURIComponent(o.order_no)}`,
      expiresAt: o.expires_at,
      paidAt: o.paid_at,
      createdAt: o.created_at,
      servers: servers.filter((s) => s.order_id === o.id),
    })),
  });
});

app.get('/api/admin/coupons', requireAdmin, (_req, res) => {
  const rows = db.prepare('SELECT * FROM coupons ORDER BY id DESC LIMIT 100').all() as CouponRow[];
  res.json({ coupons: rows.map(serializeCoupon), plans: CATALOG_PLANS });
});

app.post('/api/admin/coupons', sameOrigin, requireAdmin, (req, res) => {
  const adminUser = (req as Request & { clientUser: UserRow }).clientUser;
  const generatedCode = `PURR-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const requestedCode = normalizeCouponCode(req.body?.code);
  const code = requestedCode || generatedCode;

  if (code.length < 3 || code.length > 24 || !/^[A-Z0-9_-]+$/.test(code)) {
    res.status(400).json({ error: 'Coupon code must be 3–24 characters using A-Z, 0-9, -, or _.' });
    return;
  }

  const discountType = req.body?.discountType === 'FLAT_INR' ? 'FLAT_INR' : 'PERCENT';
  const discountValue = Number(req.body?.discountValue);
  if (!Number.isFinite(discountValue) || discountValue <= 0) {
    res.status(400).json({ error: 'Enter a positive discount value.' });
    return;
  }
  if (discountType === 'PERCENT' && (discountValue < 1 || discountValue > 100)) {
    res.status(400).json({ error: 'Percentage discount must be between 1% and 100%.' });
    return;
  }
  if (discountType === 'FLAT_INR' && (discountValue < 1 || discountValue > 100_000)) {
    res.status(400).json({ error: 'Flat INR discount must be between ₹1 and ₹100,000.' });
    return;
  }

  const requestedTargetPlan = typeof req.body?.targetPlan === 'string' ? req.body.targetPlan.trim() : '';
  let targetPlan = '';
  let targetPlanLabel = '';
  const rawAppliesTo = String(req.body?.appliesTo || 'ALL').toUpperCase();
  let appliesTo = ['BOTS', 'MINECRAFT', 'VPS'].includes(rawAppliesTo) ? rawAppliesTo : 'ALL';

  if (requestedTargetPlan) {
    const planOption = CATALOG_PLAN_MAP.get(requestedTargetPlan);
    if (!planOption) {
      res.status(400).json({ error: 'Selected target plan was not found in the catalog.' });
      return;
    }
    targetPlan = planOption.planKey;
    targetPlanLabel = planOption.label;
    appliesTo = planOption.scope;
  }

  const minOrderInr = Math.max(0, Math.min(500_000, Number(req.body?.minOrderInr) || 0));
  const maxDiscountInr = discountType === 'PERCENT' ? Math.max(0, Math.min(500_000, Number(req.body?.maxDiscountInr) || 0)) : 0;
  const maxUses = Math.max(0, Math.min(100_000, Math.floor(Number(req.body?.maxUses) || 0)));
  const expiryDays = Number(req.body?.expiryDays) || 0;
  const expiresAt = expiryDays > 0 ? new Date(Date.now() + Math.min(3650, expiryDays) * 86400000).toISOString() : '';

  const duplicate = db.prepare('SELECT id FROM coupons WHERE code = ?').get(code) as { id: number } | undefined;
  if (duplicate) {
    res.status(409).json({ error: `Coupon code "${code}" already exists. Choose another or generate a random one.` });
    return;
  }

  const nowIso = new Date().toISOString();
  const insertRes = db
    .prepare(`
      INSERT INTO coupons (
        code, discount_type, discount_value, applies_to, target_plan, target_plan_label,
        min_order_inr, max_discount_inr, max_uses, used_count, is_active, expires_at, created_by, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?, ?)
    `)
    .run(code, discountType, discountValue, appliesTo, targetPlan, targetPlanLabel, minOrderInr, maxDiscountInr, maxUses, expiresAt, adminUser.email, nowIso);

  const created = db.prepare('SELECT * FROM coupons WHERE id = ?').get(Number(insertRes.lastInsertRowid)) as CouponRow;
  res.status(201).json({ coupon: serializeCoupon(created) });
});

app.patch('/api/admin/coupons/:id', sameOrigin, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid coupon ID.' });
    return;
  }
  const existing = db.prepare('SELECT * FROM coupons WHERE id = ?').get(id) as CouponRow | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Coupon not found.' });
    return;
  }
  const nextActive = typeof req.body?.isActive === 'boolean' ? (req.body.isActive ? 1 : 0) : (existing.is_active ? 0 : 1);
  db.prepare('UPDATE coupons SET is_active = ? WHERE id = ?').run(nextActive, id);
  const updated = db.prepare('SELECT * FROM coupons WHERE id = ?').get(id) as CouponRow;
  res.json({ coupon: serializeCoupon(updated) });
});

app.delete('/api/admin/coupons/:id', sameOrigin, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid coupon ID.' });
    return;
  }
  const resDel = db.prepare('DELETE FROM coupons WHERE id = ?').run(id);
  if (Number(resDel.changes) === 0) {
    res.status(404).json({ error: 'Coupon not found.' });
    return;
  }
  res.json({ ok: true });
});

app.post('/api/admin/orders/custom-link', sameOrigin, requireAdmin, async (req, res) => {
  const customerName = typeof req.body?.customerName === 'string' ? req.body.customerName.trim().slice(0, 80) : '';
  const customerEmail = typeof req.body?.customerEmail === 'string' ? req.body.customerEmail.trim().toLowerCase().slice(0, 254) : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 240) : '';
  const service = typeof req.body?.service === 'string' ? req.body.service.trim().slice(0, 60) : 'Custom Hosting';
  const amountInr = Number(req.body?.amountInr);
  const paymentMethod = req.body?.paymentMethod === 'CRYPTO' ? 'CRYPTO' : 'UPI';
  const cryptoCoin = (SUPPORTED_COINS.includes(String(req.body?.cryptoCoin || 'LTC').toUpperCase() as CryptoCoin)
    ? String(req.body?.cryptoCoin || 'LTC').toUpperCase()
    : 'LTC') as CryptoCoin;
  const expiryMinutes = Math.max(5, Math.min(10080, Math.floor(Number(req.body?.expiryMinutes) || 60)));

  if (!customerName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail) || !description || !Number.isFinite(amountInr) || amountInr < 1 || amountInr > 500_000) {
    res.status(400).json({ error: 'Provide customer name, valid email, plan description, and valid INR amount.' });
    return;
  }

  const orderNo = `PX-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const invoiceNo = `INV-PX-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const createdAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + expiryMinutes * 60 * 1000).toISOString();
  const linkedUser = findUserByEmailStmt.get(customerEmail) as UserRow | undefined;

  const customItem: OrderLineItem = {
    id: 'custom-link',
    service,
    title: description,
    location: 'Custom',
    priceInr: Math.round(amountInr),
    ram: 'Custom',
    cpu: 'Custom',
    storage: 'Custom',
    quantity: 1,
  };

  let cryptoAmount = '';
  let cryptoAddress = '';
  let cryptoRateInr = 0;
  let payramPaymentId = '';
  if (paymentMethod === 'CRYPTO') {
    const rates = await getCryptoRatesInr();
    cryptoRateInr = rates[cryptoCoin];
    const payram = await createPayramPayment(orderNo, Math.round(amountInr), cryptoCoin, customerEmail);
    if (payram && payram.address) {
      payramPaymentId = payram.id;
      cryptoAddress = payram.address;
      cryptoAmount = payram.amount || formatCryptoAmount(amountInr, cryptoRateInr, cryptoCoin);
    } else {
      cryptoAddress = getCryptoAddress(cryptoCoin);
      cryptoAmount = formatCryptoAmount(amountInr, cryptoRateInr, cryptoCoin);
    }
  }

  const createdOrder = runTransaction(() => {
    const paiseTag = 0;
    const exactAmountInr = Math.round(amountInr);
    const { upiUri } = paymentMethod === 'UPI' ? buildUpiUri(exactAmountInr, orderNo) : { upiUri: '' };

    const orderRes = db
      .prepare(`
        INSERT INTO orders (
          order_no, user_id, customer_name, customer_email, discord_username,
          items_json, description, base_amount_inr, paise_tag, exact_amount_inr,
          payment_method, crypto_coin, crypto_amount, crypto_address, crypto_rate_inr,
          payram_payment_id, upi_uri, status, is_custom, expires_at, created_at
        ) VALUES (?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_PAYMENT', 1, ?, ?)
      `)
      .run(
        orderNo,
        linkedUser?.id ?? null,
        customerName,
        customerEmail,
        JSON.stringify([customItem]),
        description,
        Math.round(amountInr),
        paiseTag,
        exactAmountInr,
        paymentMethod,
        paymentMethod === 'CRYPTO' ? cryptoCoin : '',
        cryptoAmount,
        cryptoAddress,
        cryptoRateInr,
        payramPaymentId,
        upiUri,
        expiresAt,
        createdAt,
      );
    const orderId = Number(orderRes.lastInsertRowid);

    db.prepare(`
      INSERT INTO client_invoices (
        user_id, order_id, invoice_no, description, amount, currency,
        method, status, reference, customer_name, customer_email, created_at
      ) VALUES (?, ?, ?, ?, ?, 'INR', ?, 'PENDING', '', ?, ?, ?)
    `).run(linkedUser?.id ?? null, orderId, invoiceNo, description, exactAmountInr, paymentMethod === 'CRYPTO' ? `Crypto (${cryptoCoin})` : 'UPI', customerName, customerEmail, createdAt);

    return db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as OrderRow;
  });

  res.status(201).json(await buildOrderCheckoutPayload(createdOrder, false));
});

app.post('/api/admin/orders/:id/approve', sameOrigin, requireAdmin, async (req, res) => {
  const orderNo = String(req.params.id || '').trim().toUpperCase();
  const order = db.prepare('SELECT * FROM orders WHERE order_no = ?').get(orderNo) as OrderRow | undefined;
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  const refInput = typeof req.body?.reference === 'string' ? req.body.reference.trim().slice(0, 80) : '';
  const uniqueRef = refInput || `ADMIN-${order.order_no}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const result = await confirmAndFulfillOrder(order.id, [uniqueRef], 'ADMIN_MANUAL', 'Approved via Admin Queue');
  if (!result.ok) {
    res.status(400).json({ error: result.reason || 'Could not approve order.' });
    return;
  }
  res.json({ ok: true, order: await buildOrderCheckoutPayload(result.order!, true) });
});

app.put('/api/admin/servers/:id/credentials', sameOrigin, requireAdmin, (req, res) => {
  const serverId = Number(req.params.id);
  if (!Number.isInteger(serverId) || serverId <= 0) {
    res.status(400).json({ error: 'Invalid server ID.' });
    return;
  }
  const address = typeof req.body?.address === 'string' ? req.body.address.trim().slice(0, 140) : '';
  const nodeName = typeof req.body?.nodeName === 'string' ? req.body.nodeName.trim().slice(0, 100) : '';
  const panelUrl = typeof req.body?.panelUrl === 'string' ? req.body.panelUrl.trim().slice(0, 240) : '';
  const panelUsername = typeof req.body?.panelUsername === 'string' ? req.body.panelUsername.trim().slice(0, 80) : '';
  const credentialsNote = typeof req.body?.credentialsNote === 'string' ? req.body.credentialsNote.trim().slice(0, 280) : '';
  const status = ['Provisioning', 'Active', 'Suspended'].includes(req.body?.status) ? req.body.status : 'Active';

  if (panelUrl && !/^https?:\/\//i.test(panelUrl)) {
    res.status(400).json({ error: 'Panel URL must start with http:// or https://.' });
    return;
  }

  runTransaction(() => {
    db.prepare('UPDATE client_servers SET address = ?, node_name = ?, panel_url = ?, panel_username = ?, credentials_note = ?, status = ? WHERE id = ?')
      .run(address, nodeName, panelUrl, panelUsername, credentialsNote, status, serverId);

    const row = db.prepare('SELECT order_id FROM client_servers WHERE id = ?').get(serverId) as { order_id: number | null } | undefined;
    if (row?.order_id) {
      const siblingStatuses = db.prepare('SELECT status FROM client_servers WHERE order_id = ?').all(row.order_id) as Array<{ status: string }>;
      if (siblingStatuses.length > 0 && siblingStatuses.every((s) => s.status === 'Active')) {
        db.prepare("UPDATE orders SET status = 'ACTIVE', provisioned_at = CASE WHEN provisioned_at = '' THEN ? ELSE provisioned_at END WHERE id = ? AND status IN ('PROVISIONING', 'PAYMENT_CONFIRMED')")
          .run(new Date().toISOString(), row.order_id);
      }
    }
  });

  if (status === 'Active') {
    const srvInfo = db
      .prepare('SELECT customer_email, service, name, plan, location FROM client_servers WHERE id = ?')
      .get(serverId) as { customer_email: string; service: string; name: string; plan: string; location: string } | undefined;
    if (srvInfo?.customer_email && getMailerConfig().configured) {
      const html = `
        <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;background:#0e0b14;color:#f5f0fb;border:1px solid #35214d;border-radius:14px;padding:24px">
          <div style="font-size:11px;letter-spacing:.14em;color:#c054ff;font-weight:700">PURRLIX HOSTING · SERVER READY</div>
          <h2 style="margin:8px 0 8px;color:#fff">${escapeEmailHtml(srvInfo.name)} is now Active</h2>
          <p style="font-size:13px;color:#c3b6d4;margin:0 0 16px">${escapeEmailHtml(srvInfo.service)} · ${escapeEmailHtml(srvInfo.plan)} · ${escapeEmailHtml(srvInfo.location)}</p>
          <div style="padding:14px 16px;border-radius:10px;background:#171024;border:1px solid #48276e;font-size:13px;line-height:1.7">
            ${address ? `<div><strong>Address / IP:</strong> <code>${escapeEmailHtml(address)}</code></div>` : ''}
            ${nodeName ? `<div><strong>Node:</strong> ${escapeEmailHtml(nodeName)}</div>` : ''}
            ${panelUrl ? `<div><strong>Control Panel URL:</strong> <a href="${escapeEmailHtml(panelUrl)}" style="color:#d68cff">${escapeEmailHtml(panelUrl)}</a></div>` : ''}
            ${panelUsername ? `<div><strong>Username:</strong> <code>${escapeEmailHtml(panelUsername)}</code></div>` : ''}
            ${credentialsNote ? `<div style="margin-top:6px;color:#b7aec6"><strong>Setup Note:</strong> ${escapeEmailHtml(credentialsNote)}</div>` : ''}
          </div>
          <p style="font-size:12px;color:#9f92b2;margin:16px 0 0">You can also view these details anytime under <strong>My Services</strong> in your Purrlix Client Area.</p>
        </div>`;
      const text = [
        `Purrlix Server Ready: ${srvInfo.name} (${srvInfo.service} · ${srvInfo.plan} · ${srvInfo.location})`,
        address ? `Address / IP: ${address}` : '',
        nodeName ? `Node: ${nodeName}` : '',
        panelUrl ? `Panel URL: ${panelUrl}` : '',
        panelUsername ? `Username: ${panelUsername}` : '',
        credentialsNote ? `Note: ${credentialsNote}` : '',
      ].filter(Boolean).join('\n');
      void sendTransactionalEmail(srvInfo.customer_email, `Purrlix Server Ready: ${srvInfo.name}`, html, text);
    }
  }

  res.json({ ok: true });
});

// --- Discord OAuth2 (Free Bot Hosting + Auto Guild Join + Feedback Sync) ---
const DISCORD_OAUTH_AUTHORIZE_URL = 'https://discord.com/api/oauth2/authorize';
const DISCORD_OAUTH_TOKEN_URL = 'https://discord.com/api/oauth2/token';
const DISCORD_STATE_COOKIE_NAME = 'oauth_state_nonce';
const DISCORD_SESSION_COOKIE_NAME = 'oauth_session';
const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;
const OAUTH_MAX_PENDING_STATES = 1000;
const OAUTH_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const OAUTH_MAX_SESSIONS = 5000;

interface DiscordUserProfile {
  id: string;
  username: string;
  globalName: string;
  avatarUrl: string;
  email: string;
  verified: boolean;
}

interface DiscordOAuthSessionEntry {
  accessToken: string;
  discordUser: DiscordUserProfile;
  joinedGuild: boolean;
  joinError: string;
  guildId: string;
  expiresAt: number;
}

interface OAuthPendingStateEntry {
  nonceHash: string;
  expiresAt: number;
}

const oauthGlobalStore = globalThis as typeof globalThis & {
  __purrlixDiscordPendingStates?: Map<string, OAuthPendingStateEntry>;
  __purrlixDiscordSessions?: Map<string, DiscordOAuthSessionEntry>;
  __purrlixCachedGuildId?: { code: string; guildId: string; fetchedAt: number };
  __purrlixLastFeedbackSyncAt?: number;
};

const discordPendingStates = (oauthGlobalStore.__purrlixDiscordPendingStates ??= new Map());
const discordOAuthSessions = (oauthGlobalStore.__purrlixDiscordSessions ??= new Map());
const activeFreeBotClaims = new Set<string>();

function getOAuthAppUrl(req?: Request): string {
  const configured = (process.env['APP_URL'] || process.env['APP_BASE_URL'] || '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  if (req) {
    const host = (req.get('x-forwarded-host') || req.get('host') || 'localhost:3000').split(',')[0].trim();
    const proto = isHttpsRequest(req) ? 'https' : 'http';
    return `${proto}://${host}`;
  }
  return 'http://localhost:3000';
}

function getDiscordRedirectUri(req?: Request): string {
  return `${getOAuthAppUrl(req)}/auth/callback`;
}

function isAllowedDiscordOAuthOrigin(req: Request): boolean {
  const originHeader = req.get('origin');
  if (!originHeader) return false;
  try {
    const parsedUrl = new URL(originHeader);
    const parsedOrigin = parsedUrl.origin;
    const expectedHost = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
    if (expectedHost && parsedUrl.host === expectedHost) return true;

    const configuredUrl = (process.env['APP_URL'] || process.env['APP_BASE_URL'] || '').trim();
    if (configuredUrl && parsedOrigin === new URL(configuredUrl).origin) return true;

    return false;
  } catch {
    return false;
  }
}

function oauthSha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function createDiscordOAuthState(): { state: string; nonce: string } {
  const now = Date.now();
  for (const [k, entry] of discordPendingStates.entries()) {
    if (entry.expiresAt <= now) discordPendingStates.delete(k);
  }
  while (discordPendingStates.size >= OAUTH_MAX_PENDING_STATES) {
    const oldest = discordPendingStates.keys().next().value;
    if (!oldest) break;
    discordPendingStates.delete(oldest);
  }
  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  discordPendingStates.set(state, { nonceHash: oauthSha256Hex(nonce), expiresAt: now + OAUTH_STATE_TTL_MS });
  return { state, nonce };
}

function consumeDiscordOAuthState(incomingState: string | undefined, cookieNonce: string | undefined): boolean {
  if (!incomingState || !cookieNonce) return false;
  const entry = discordPendingStates.get(incomingState);
  if (!entry) return false;
  discordPendingStates.delete(incomingState);
  if (entry.expiresAt <= Date.now()) return false;
  const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
  const actualBuf = Buffer.from(oauthSha256Hex(cookieNonce), 'utf8');
  return expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function saveDiscordOAuthSession(sessionId: string, entry: Omit<DiscordOAuthSessionEntry, 'expiresAt'>): void {
  const now = Date.now();
  for (const [k, v] of discordOAuthSessions.entries()) {
    if (v.expiresAt <= now) discordOAuthSessions.delete(k);
  }
  while (discordOAuthSessions.size >= OAUTH_MAX_SESSIONS) {
    const oldest = discordOAuthSessions.keys().next().value;
    if (!oldest) break;
    discordOAuthSessions.delete(oldest);
  }
  discordOAuthSessions.set(sessionId, { ...entry, expiresAt: now + OAUTH_SESSION_TTL_MS });
}

function getDiscordOAuthSession(sessionId: string | undefined): DiscordOAuthSessionEntry | null {
  if (!sessionId) return null;
  const entry = discordOAuthSessions.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= Date.now()) {
    discordOAuthSessions.delete(sessionId);
    return null;
  }
  return entry;
}

function getFreeInviteCode(): string {
  const raw = (process.env['DISCORD_FREE_INVITE_CODE'] || 'AgUQrhjzvr').trim();
  const match = raw.match(/([A-Za-z0-9-]+)$/);
  return match ? match[1] : 'AgUQrhjzvr';
}

function getFreeInviteUrl(): string {
  return `https://discord.gg/${getFreeInviteCode()}`;
}

async function resolvePurrlixGuildId(): Promise<string> {
  const envGuildId = (process.env['DISCORD_GUILD_ID'] || '').trim();
  if (envGuildId) return envGuildId;

  const inviteCode = getFreeInviteCode();
  const cached = oauthGlobalStore.__purrlixCachedGuildId;
  if (cached && cached.code === inviteCode && Date.now() - cached.fetchedAt < 10 * 60 * 1000 && cached.guildId) {
    return cached.guildId;
  }

  try {
    const resp = await fetch(`https://discord.com/api/v10/invites/${encodeURIComponent(inviteCode)}`, {
      signal: AbortSignal.timeout(6000),
    });
    if (resp.ok) {
      const json = (await resp.json().catch(() => null)) as { guild?: { id?: string } } | null;
      const guildId = (json?.guild?.id || '').trim();
      if (guildId) {
        oauthGlobalStore.__purrlixCachedGuildId = { code: inviteCode, guildId, fetchedAt: Date.now() };
        return guildId;
      }
    }
  } catch {
    // Ignore transient invite lookup errors
  }
  return '';
}

async function joinPurrlixDiscordGuild(discordUserId: string, oauthAccessToken: string): Promise<{ joined: boolean; guildId: string; error: string }> {
  const botToken = (process.env['DISCORD_BOT_TOKEN'] || '').trim();
  const guildId = await resolvePurrlixGuildId();
  if (!botToken) {
    return { joined: false, guildId, error: 'DISCORD_BOT_TOKEN is not configured yet on the server.' };
  }
  if (!guildId) {
    return { joined: false, guildId: '', error: `Could not resolve Discord server ID for invite ${getFreeInviteUrl()}.` };
  }
  try {
    const resp = await fetch(
      `https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(discordUserId)}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bot ${botToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ access_token: oauthAccessToken }),
        signal: AbortSignal.timeout(7000),
      },
    );
    if (resp.status === 201 || resp.status === 204 || resp.ok) {
      return { joined: true, guildId, error: '' };
    }
    const errBody = await resp.text().catch(() => '');
    return { joined: false, guildId, error: `Discord guild join returned HTTP ${resp.status}: ${errBody.slice(0, 140)}` };
  } catch (err) {
    return { joined: false, guildId, error: err instanceof Error ? err.message : 'Failed to join Discord server.' };
  }
}

function buildDiscordAvatarUrl(id: string, avatarHash?: string | null): string {
  if (avatarHash) {
    const ext = avatarHash.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/avatars/${encodeURIComponent(id)}/${encodeURIComponent(avatarHash)}.${ext}?size=128`;
  }
  return '';
}

function renderDiscordOAuthCallbackHtml(success: boolean, errorMessage?: string): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS' }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || 'Authentication failed' };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Discord connected and Purrlix Discord joined. This window will close automatically.'
    : 'Discord authentication failed. You can close this window and try again.';

  return `<!doctype html>
<html>
  <head><meta charset="utf-8" /><title>Purrlix Discord OAuth</title></head>
  <body style="background:#0c0814;color:#f4effa;font-family:Inter,sans-serif;padding:24px;text-align:center">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.href = '/#free';
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}

function serializeFeedbackRow(row: {
  id: number;
  discord_id: string;
  discord_username: string;
  discord_avatar: string;
  author_name: string;
  rating: number;
  message: string;
  service: string;
  runtime: string;
  source: string;
  created_at: string;
}) {
  return {
    id: row.id,
    discordId: row.discord_id,
    discordUsername: row.discord_username,
    discordAvatar: row.discord_avatar,
    authorName: row.discord_username || row.author_name || 'Purrlix Member',
    rating: Math.max(1, Math.min(5, Number(row.rating) || 5)),
    message: row.message,
    service: row.service || 'Free Bot Hosting',
    runtime: row.runtime || '',
    source: row.source || 'site',
    createdAt: row.created_at,
  };
}

function parseRatingFromDiscordMessage(content: string): number {
  const numMatch = content.match(/\b([1-5])\s*\/\s*5\b/);
  if (numMatch) return Number(numMatch[1]);
  const starsCount = (content.match(/[★⭐]/g) || []).length;
  if (starsCount >= 1 && starsCount <= 5) return starsCount;
  return 5;
}

function getPurrlixFeedbackSiteUrl(): string {
  const configured = (process.env['PURRLIX_FEEDBACK_SITE_URL'] || 'https://purrlix.ai.studio').trim().replace(/\/+$/, '');
  return configured || 'https://purrlix.ai.studio';
}

async function syncPurrlixAiFeedbacks(force = false): Promise<void> {
  const siteUrl = getPurrlixFeedbackSiteUrl();
  if (!siteUrl) return;
  const now = Date.now();
  const lastExtSync = (oauthGlobalStore as { __purrlixLastExternalFeedbackSyncAt?: number }).__purrlixLastExternalFeedbackSyncAt || 0;
  if (!force && now - lastExtSync < 20_000) return;
  (oauthGlobalStore as { __purrlixLastExternalFeedbackSyncAt?: number }).__purrlixLastExternalFeedbackSyncAt = now;

  try {
    const resp = await fetch(`${siteUrl}/api/reviews`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(6000),
    });
    if (!resp.ok) return;
    const reviews = (await resp.json().catch(() => [])) as Array<{
      id?: string;
      discordId?: string;
      discordUsername?: string;
      displayName?: string;
      avatarUrl?: string;
      service?: string;
      rating?: number;
      quote?: string;
      authType?: string;
      createdAt?: string;
    }>;
    if (!Array.isArray(reviews)) return;

    const insertStmt = db.prepare(`
      INSERT OR IGNORE INTO feedbacks (
        discord_id, discord_username, discord_avatar, author_name, user_id,
        rating, message, service, runtime, source, discord_message_id, created_at
      ) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, '', 'purrlix.ai.studio', ?, ?)
    `);

    for (const rev of reviews) {
      if (!rev?.id) continue;
      const quote = String(rev.quote || '').trim();
      if (quote.length < 4) continue;
      const discordId = String(rev.discordId || '').trim();
      const rawUser = String(rev.discordUsername || '').trim();
      const displayName = String(rev.displayName || rawUser || 'Purrlix Member').trim().slice(0, 80);
      const discordTag = rawUser ? (displayName && displayName !== rawUser ? `${displayName} (@${rawUser})` : rawUser).slice(0, 80) : '';
      let avatar = String(rev.avatarUrl || '').trim();
      if (avatar.startsWith('/')) avatar = `${siteUrl}${avatar}`;
      const rating = Math.max(1, Math.min(5, Math.round(Number(rev.rating) || 5)));
      const service = String(rev.service || 'Purrlix Hosting').trim().slice(0, 50);
      const createdAt = rev.createdAt && !Number.isNaN(new Date(rev.createdAt).getTime())
        ? new Date(rev.createdAt).toISOString()
        : new Date().toISOString();

      insertStmt.run(
        discordId,
        discordTag,
        avatar,
        displayName,
        rating,
        quote.slice(0, 600),
        service,
        `purrlix_ai:${rev.id}`,
        createdAt,
      );
    }
  } catch (err) {
    console.warn('purrlix.ai.studio feedback sync failed:', err instanceof Error ? err.message : String(err));
  }
}

async function postFeedbackToPurrlixAiSite(params: {
  discordId?: string;
  discordUsername?: string;
  authorName: string;
  email?: string;
  rating: number;
  message: string;
  service: string;
  runtime?: string;
}): Promise<void> {
  const siteUrl = getPurrlixFeedbackSiteUrl();
  if (!siteUrl) return;
  try {
    const quoteText = (params.runtime ? `[${params.runtime}] ${params.message}` : params.message).trim().slice(0, 500);
    const serviceLabel = params.service.toLowerCase().includes('bot') ? 'Bot Hosting' : params.service.slice(0, 40);
    const hasDiscord = Boolean((params.discordId || '').trim() || (params.discordUsername || '').trim());
    const payload = hasDiscord
      ? {
          authMode: 'discord',
          discordUsername: (params.discordId || params.discordUsername || '').trim(),
          city: 'America',
          service: serviceLabel,
          rating: Math.max(1, Math.min(5, Math.round(params.rating))),
          quote: quoteText,
        }
      : params.email
        ? {
            authMode: 'gmail',
            displayName: params.authorName.slice(0, 60),
            email: params.email.trim().toLowerCase(),
            city: 'India',
            service: serviceLabel,
            rating: Math.max(1, Math.min(5, Math.round(params.rating))),
            quote: quoteText,
          }
        : null;
    if (!payload) return;

    const resp = await fetch(`${siteUrl}/api/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(6000),
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      console.warn('purrlix.ai.studio review push failed:', resp.status, errText.slice(0, 160));
    }
  } catch (err) {
    console.warn('purrlix.ai.studio review push error:', err instanceof Error ? err.message : String(err));
  }
}

async function syncDiscordFeedbackChannel(force = false): Promise<void> {
  await syncPurrlixAiFeedbacks(force);
  const botToken = (process.env['DISCORD_BOT_TOKEN'] || '').trim();
  const channelId = (process.env['DISCORD_FEEDBACK_CHANNEL_ID'] || '').trim();
  if (!botToken || !channelId) return;

  const now = Date.now();
  const lastSync = oauthGlobalStore.__purrlixLastFeedbackSyncAt || 0;
  if (!force && now - lastSync < 20_000) return;
  oauthGlobalStore.__purrlixLastFeedbackSyncAt = now;

  try {
    const resp = await fetch(`https://discord.com/api/v10/channels/${encodeURIComponent(channelId)}/messages?limit=50`, {
      headers: { Authorization: `Bot ${botToken}` },
      signal: AbortSignal.timeout(6000),
    });
    if (!resp.ok) return;
    const msgs = (await resp.json().catch(() => [])) as Array<{
      id?: string;
      content?: string;
      timestamp?: string;
      author?: { id?: string; username?: string; global_name?: string | null; avatar?: string | null; bot?: boolean };
    }>;
    if (!Array.isArray(msgs)) return;

    const insertStmt = db.prepare(`
      INSERT OR IGNORE INTO feedbacks (
        discord_id, discord_username, discord_avatar, author_name, user_id,
        rating, message, service, runtime, source, discord_message_id, created_at
      ) VALUES (?, ?, ?, ?, NULL, ?, ?, 'Free Bot Hosting', '', 'discord', ?, ?)
    `);
    for (const msg of msgs) {
      if (!msg?.id || msg.author?.bot || !msg.author?.id) continue;
      const cleanContent = String(msg.content || '').trim();
      if (cleanContent.length < 8) continue;
      const discordUsername = (msg.author.global_name || msg.author.username || 'Discord Member').slice(0, 80);
      const avatarUrl = buildDiscordAvatarUrl(msg.author.id, msg.author.avatar);
      const rating = parseRatingFromDiscordMessage(cleanContent);
      const createdAt = msg.timestamp && !Number.isNaN(new Date(msg.timestamp).getTime())
        ? new Date(msg.timestamp).toISOString()
        : new Date().toISOString();
      insertStmt.run(
        msg.author.id,
        discordUsername,
        avatarUrl,
        discordUsername,
        rating,
        cleanContent.slice(0, 600),
        msg.id,
        createdAt,
      );
    }
  } catch (err) {
    console.warn('Discord feedback channel sync failed:', err instanceof Error ? err.message : String(err));
  }
}

async function postFeedbackToDiscordChannel(feedbackId: number, authorName: string, discordId: string, rating: number, message: string, service: string) {
  const botToken = (process.env['DISCORD_BOT_TOKEN'] || '').trim();
  const channelId = (process.env['DISCORD_FEEDBACK_CHANNEL_ID'] || '').trim();
  if (!botToken || !channelId) return;
  try {
    const stars = '★'.repeat(Math.max(1, Math.min(5, rating))) + '☆'.repeat(Math.max(0, 5 - rating));
    const resp = await fetch(`https://discord.com/api/v10/channels/${encodeURIComponent(channelId)}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bot ${botToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        embeds: [
          {
            title: `Purrlix Community Feedback · ${stars} (${rating}/5)`,
            description: message.slice(0, 1000),
            color: 0xaf25ff,
            fields: [
              { name: 'Member', value: discordId ? `${authorName} (<@${discordId}>)` : authorName, inline: true },
              { name: 'Service', value: service, inline: true },
            ],
            timestamp: new Date().toISOString(),
            footer: { text: 'Submitted via Purrlix #feedback' },
          },
        ],
      }),
      signal: AbortSignal.timeout(6000),
    });
    if (resp.ok) {
      const posted = (await resp.json().catch(() => null)) as { id?: string } | null;
      if (posted?.id) {
        db.prepare('UPDATE feedbacks SET discord_message_id = ? WHERE id = ?').run(posted.id, feedbackId);
      }
    }
  } catch {
    // Non-fatal if Discord relay fails
  }
}

setInterval(() => {
  void syncDiscordFeedbackChannel(false);
}, 60_000);

function getDiscordOAuthCookieOptions(req: Request, pathScope: string, maxAge?: number) {
  const secure = isHttpsRequest(req) || Boolean((process.env['APP_URL'] || '').startsWith('https://'));
  return {
    httpOnly: true,
    secure,
    sameSite: (secure ? 'none' : 'lax') as 'none' | 'lax',
    path: pathScope,
    ...(typeof maxAge === 'number' ? { maxAge } : {}),
  };
}

app.get('/api/auth/url', (req, res) => {
  const clientId = (process.env['DISCORD_CLIENT_ID'] || '').trim();
  const clientSecret = (process.env['DISCORD_CLIENT_SECRET'] || '').trim();
  if (!clientId || !clientSecret) {
    res.status(500).json({ error: 'DISCORD_CLIENT_ID and DISCORD_CLIENT_SECRET must be set in Settings > Secrets (or .env).' });
    return;
  }

  const { state, nonce } = createDiscordOAuthState();
  res.cookie(DISCORD_STATE_COOKIE_NAME, nonce, getDiscordOAuthCookieOptions(req, '/auth/callback', 10 * 60 * 1000));

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getDiscordRedirectUri(req),
    response_type: 'code',
    scope: 'identify email guilds.join',
    state,
  });
  res.json({ url: `${DISCORD_OAUTH_AUTHORIZE_URL}?${params.toString()}` });
});

app.get(['/auth/callback', '/auth/callback/'], async (req, res) => {
  const errorParam = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[DISCORD_STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(DISCORD_STATE_COOKIE_NAME, getDiscordOAuthCookieOptions(req, '/auth/callback'));

  if (errorParam || !code || !consumeDiscordOAuthState(state, stateNonce)) {
    res.status(400).type('html').send(renderDiscordOAuthCallbackHtml(false, errorParam || 'Invalid or expired Discord OAuth state'));
    return;
  }

  try {
    const clientId = (process.env['DISCORD_CLIENT_ID'] || '').trim();
    const clientSecret = (process.env['DISCORD_CLIENT_SECRET'] || '').trim();
    const tokenResp = await fetch(DISCORD_OAUTH_TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: getDiscordRedirectUri(req),
      }),
      signal: AbortSignal.timeout(8000),
    });

    const tokenData = (await tokenResp.json().catch(() => null)) as { access_token?: string; error?: string; error_description?: string } | null;
    if (!tokenResp.ok || !tokenData?.access_token) {
      throw new Error(tokenData?.error_description || tokenData?.error || 'Discord token exchange failed');
    }

    const meResp = await fetch('https://discord.com/api/v10/users/@me', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
      signal: AbortSignal.timeout(7000),
    });
    const meJson = (await meResp.json().catch(() => null)) as {
      id?: string;
      username?: string;
      global_name?: string | null;
      avatar?: string | null;
      email?: string | null;
      verified?: boolean;
    } | null;

    if (!meResp.ok || !meJson?.id) {
      throw new Error('Could not load your Discord account profile.');
    }

    const discordUser: DiscordUserProfile = {
      id: meJson.id,
      username: meJson.username || `discord_${meJson.id}`,
      globalName: meJson.global_name || meJson.username || 'Discord Member',
      avatarUrl: buildDiscordAvatarUrl(meJson.id, meJson.avatar),
      email: (meJson.email || '').trim().toLowerCase(),
      verified: Boolean(meJson.verified),
    };

    const joinRes = await joinPurrlixDiscordGuild(discordUser.id, tokenData.access_token);
    const sessionId = crypto.randomBytes(32).toString('hex');
    saveDiscordOAuthSession(sessionId, {
      accessToken: tokenData.access_token,
      discordUser,
      joinedGuild: joinRes.joined,
      joinError: joinRes.error,
      guildId: joinRes.guildId,
    });

    res.cookie(DISCORD_SESSION_COOKIE_NAME, sessionId, getDiscordOAuthCookieOptions(req, '/', OAUTH_SESSION_TTL_MS));
    res.type('html').send(renderDiscordOAuthCallbackHtml(true));
  } catch (err) {
    console.error('Discord OAuth callback error:', err);
    res.status(500).type('html').send(renderDiscordOAuthCallbackHtml(false, err instanceof Error ? err.message : 'Discord login failed'));
  }
});

async function isDiscordUserBlacklisted(discordUserId: string): Promise<boolean> {
  const claim = db.prepare('SELECT is_blacklisted FROM free_bot_claims WHERE discord_id = ?').get(discordUserId) as
    | { is_blacklisted: number }
    | undefined;
  if (claim?.is_blacklisted) return true;

  const blacklistRoleId = (process.env['DISCORD_BLACKLIST_ROLE_ID'] || '').trim();
  const botToken = (process.env['DISCORD_BOT_TOKEN'] || '').trim();
  if (!blacklistRoleId || !botToken) return false;
  const guildId = await resolvePurrlixGuildId();
  if (!guildId) return false;
  try {
    const resp = await fetch(`https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(discordUserId)}`, {
      headers: { Authorization: `Bot ${botToken}` },
      signal: AbortSignal.timeout(5000),
    });
    if (!resp.ok) return false;
    const member = (await resp.json().catch(() => null)) as { roles?: string[] } | null;
    return Array.isArray(member?.roles) && member.roles.includes(blacklistRoleId);
  } catch {
    return false;
  }
}

async function assignDiscordBlacklistRole(discordUserId: string): Promise<boolean> {
  const blacklistRoleId = (process.env['DISCORD_BLACKLIST_ROLE_ID'] || '').trim();
  const botToken = (process.env['DISCORD_BOT_TOKEN'] || '').trim();
  if (!blacklistRoleId || !botToken) return false;
  const guildId = await resolvePurrlixGuildId();
  if (!guildId) return false;
  try {
    const resp = await fetch(
      `https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(discordUserId)}/roles/${encodeURIComponent(blacklistRoleId)}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bot ${botToken}`,
          'X-Audit-Log-Reason': 'Violated Purrlix Bot Hosting Rules',
        },
        signal: AbortSignal.timeout(6000),
      },
    );
    return resp.ok || resp.status === 204;
  } catch {
    return false;
  }
}

async function applyBlacklistAndDeleteServers(
  discordId: string,
  options: {
    email?: string;
    discordUsername?: string;
    discordAvatar?: string;
    reason?: string;
    assignRole?: boolean;
  } = {},
): Promise<{ deletedCount: number; roleAssigned: boolean }> {
  const reason = (options.reason || 'Violated Bot Hosting Rules (Blacklisted)').trim().slice(0, 200);
  const deletedCount = await deleteAllFreePanelServersForUser(discordId, options.email);
  const roleAssigned = options.assignRole ? await assignDiscordBlacklistRole(discordId) : false;

  const existing = db.prepare('SELECT id, order_id, server_id FROM free_bot_claims WHERE discord_id = ?').get(discordId) as
    | { id: number; order_id: number | null; server_id: number | null }
    | undefined;

  const nowIso = new Date().toISOString();
  if (existing) {
    db.prepare(`
      UPDATE free_bot_claims
      SET is_blacklisted = 1, blacklist_reason = ?, claim_status = 'Blacklisted · Server Deleted'
      WHERE id = ?
    `).run(reason, existing.id);
    if (existing.server_id) {
      db.prepare("UPDATE client_servers SET status = 'Deleted (Rule Violation)', credentials_note = ? WHERE id = ?")
        .run(`Server deleted (${reason}).`, existing.server_id);
    }
    if (existing.order_id) {
      db.prepare("UPDATE client_servers SET status = 'Deleted (Rule Violation)', credentials_note = ? WHERE order_id = ?")
        .run(`Server deleted (${reason}).`, existing.order_id);
    }
  } else {
    db.prepare(`
      INSERT OR IGNORE INTO free_bot_claims (
        discord_id, discord_username, discord_avatar, email, user_id, order_id, server_id,
        runtime, server_name, panel_username, joined_guild, feedback_id, panel_url, server_address, source,
        is_blacklisted, blacklist_reason, claim_status, created_at
      ) VALUES (?, ?, ?, ?, NULL, NULL, NULL, 'Node.js', 'Blacklisted Account', '', 1, NULL, ?, '', 'blacklist_enforcement', 1, ?, 'Blacklisted · Server Deleted', ?)
    `).run(
      discordId,
      options.discordUsername || discordId,
      options.discordAvatar || '',
      options.email || `${discordId}@${getFreePanelConfig().emailDomain}`,
      getFreePanelConfig().url ? `${getFreePanelConfig().url}/` : '',
      reason,
      nowIso,
    );
  }
  return { deletedCount, roleAssigned };
}

async function enforceBlacklistOnDiscordMember(
  discordId: string,
  discordUser?: { email?: string; username?: string; globalName?: string; avatarUrl?: string },
): Promise<{ blacklisted: boolean; reason: string }> {
  const claimRow = db.prepare('SELECT is_blacklisted, blacklist_reason FROM free_bot_claims WHERE discord_id = ?').get(discordId) as
    | { is_blacklisted: number; blacklist_reason: string }
    | undefined;
  const roleBlacklisted = await isDiscordUserBlacklisted(discordId);
  if (!roleBlacklisted && !claimRow?.is_blacklisted) {
    return { blacklisted: false, reason: '' };
  }
  const reason = claimRow?.blacklist_reason || 'Violated Bot Hosting Rules (Blacklisted)';
  await applyBlacklistAndDeleteServers(discordId, {
    email: discordUser?.email,
    discordUsername: discordUser ? `${discordUser.globalName || discordUser.username} (@${discordUser.username})`.slice(0, 80) : discordId,
    discordAvatar: discordUser?.avatarUrl || '',
    reason,
    assignRole: false,
  });
  return { blacklisted: true, reason };
}

async function syncBlacklistedGuildClaims(force = false): Promise<void> {
  const blacklistRoleId = (process.env['DISCORD_BLACKLIST_ROLE_ID'] || '').trim();
  const botToken = (process.env['DISCORD_BOT_TOKEN'] || '').trim();
  if (!blacklistRoleId || !botToken) return;

  const now = Date.now();
  const store = oauthGlobalStore as { __purrlixLastBlacklistSweepAt?: number };
  if (!force && store.__purrlixLastBlacklistSweepAt && now - store.__purrlixLastBlacklistSweepAt < 180_000) return;
  store.__purrlixLastBlacklistSweepAt = now;

  const guildId = await resolvePurrlixGuildId();
  if (!guildId) return;

  const rows = db
    .prepare("SELECT discord_id, email, discord_username, discord_avatar FROM free_bot_claims WHERE is_blacklisted = 0 AND claim_status != 'Blacklisted · Server Deleted' LIMIT 150")
    .all() as Array<{ discord_id: string; email: string; discord_username: string; discord_avatar: string }>;

  for (const row of rows) {
    try {
      const resp = await fetch(`https://discord.com/api/v10/guilds/${encodeURIComponent(guildId)}/members/${encodeURIComponent(row.discord_id)}`, {
        headers: { Authorization: `Bot ${botToken}` },
        signal: AbortSignal.timeout(4000),
      });
      if (resp.status === 429) break;
      if (!resp.ok) continue;
      const member = (await resp.json().catch(() => null)) as { roles?: string[] } | null;
      if (Array.isArray(member?.roles) && member.roles.includes(blacklistRoleId)) {
        await applyBlacklistAndDeleteServers(row.discord_id, {
          email: row.email,
          discordUsername: row.discord_username,
          discordAvatar: row.discord_avatar,
          reason: 'Discord Blacklist Role · Violated Bot Hosting Rules',
          assignRole: false,
        });
      }
    } catch {
      // Non-fatal check
    }
  }
}

app.get('/api/auth/status', async (req, res) => {
  await Promise.all([syncDiscordFeedbackChannel(false), syncExistingFreePanelClaims(false)]);
  const sid = req.cookies?.[DISCORD_SESSION_COOKIE_NAME] as string | undefined;
  const session = getDiscordOAuthSession(sid);
  const configured = Boolean((process.env['DISCORD_CLIENT_ID'] || '').trim() && (process.env['DISCORD_CLIENT_SECRET'] || '').trim());
  const botConfigured = Boolean((process.env['DISCORD_BOT_TOKEN'] || '').trim());

  if (!session) {
    res.json({
      connected: false,
      configured,
      botConfigured,
      guildInviteUrl: getFreeInviteUrl(),
    });
    return;
  }

  const blacklistCheck = await enforceBlacklistOnDiscordMember(session.discordUser.id, session.discordUser);

  let existingClaim = db
    .prepare(`
      SELECT c.*, o.order_no, cs.address, cs.node_name, cs.panel_url AS srv_panel_url, cs.panel_username AS server_panel_username, cs.status AS server_status
      FROM free_bot_claims c
      LEFT JOIN orders o ON o.id = c.order_id
      LEFT JOIN client_servers cs ON cs.id = c.server_id
      WHERE c.discord_id = ?
    `)
    .get(session.discordUser.id) as {
    id: number;
    discord_id: string;
    discord_username: string;
    email: string;
    runtime: string;
    server_name: string;
    panel_username: string;
    joined_guild: number;
    panel_url: string;
    server_address: string;
    source: string;
    is_blacklisted: number;
    blacklist_reason: string;
    claim_status: string;
    created_at: string;
    order_no: string | null;
    address: string | null;
    node_name: string | null;
    srv_panel_url: string | null;
    server_panel_username: string | null;
    server_status: string | null;
  } | undefined;

  if (!existingClaim) {
    const liveFreePanel = await lookupLiveFreePanelExistingServer(session.discordUser.id, session.discordUser.email);
    if (liveFreePanel) {
      const discordTag = `${session.discordUser.globalName} (@${session.discordUser.username})`.slice(0, 80);
      db.prepare(`
        INSERT OR IGNORE INTO free_bot_claims (
          discord_id, discord_username, discord_avatar, email, user_id, order_id, server_id,
          runtime, server_name, panel_username, joined_guild, feedback_id, panel_url, server_address, source,
          is_blacklisted, blacklist_reason, claim_status, created_at
        ) VALUES (?, ?, ?, ?, NULL, NULL, NULL, ?, ?, ?, 1, NULL, ?, ?, 'discord_bot_panel', 0, '', ?, ?)
      `).run(
        session.discordUser.id,
        discordTag,
        session.discordUser.avatarUrl,
        session.discordUser.email || `${session.discordUser.id}@${getFreePanelConfig().emailDomain}`,
        liveFreePanel.runtime,
        liveFreePanel.serverName,
        liveFreePanel.panelUsername,
        liveFreePanel.panelUrl,
        liveFreePanel.serverAddress,
        liveFreePanel.status,
        liveFreePanel.createdAt,
      );
      existingClaim = db
        .prepare(`
          SELECT c.*, o.order_no, cs.address, cs.node_name, cs.panel_url AS srv_panel_url, cs.panel_username AS server_panel_username, cs.status AS server_status
          FROM free_bot_claims c
          LEFT JOIN orders o ON o.id = c.order_id
          LEFT JOIN client_servers cs ON cs.id = c.server_id
          WHERE c.discord_id = ?
        `)
        .get(session.discordUser.id) as typeof existingClaim;
    }
  }

  const existingFeedback = db
    .prepare('SELECT id, discord_id, discord_username, discord_avatar, author_name, rating, message, service, runtime, source, created_at FROM feedbacks WHERE discord_id = ? ORDER BY id DESC LIMIT 1')
    .get(session.discordUser.id) as {
    id: number; discord_id: string; discord_username: string; discord_avatar: string; author_name: string;
    rating: number; message: string; service: string; runtime: string; source: string; created_at: string;
  } | undefined;

  const freeCfg = getFreePanelConfig();
  const defaultFreePanelUrl = freeCfg.url ? `${freeCfg.url}/` : (process.env['PANEL_URL'] || 'https://panel.purrlix.online/');

  res.json({
    connected: true,
    configured,
    botConfigured,
    guildInviteUrl: getFreeInviteUrl(),
    discord: session.discordUser,
    joinedGuild: session.joinedGuild,
    joinError: session.joinError,
    blacklisted: blacklistCheck.blacklisted || Boolean(existingClaim?.is_blacklisted),
    blacklistReason: blacklistCheck.reason || existingClaim?.blacklist_reason || '',
    existingClaim: existingClaim
      ? {
          id: existingClaim.id,
          runtime: existingClaim.runtime,
          serverName: existingClaim.server_name,
          orderNo: existingClaim.order_no || (existingClaim.source === 'discord_bot_panel' ? 'Discord Bot Claim' : ''),
          address: existingClaim.address || existingClaim.server_address || '',
          nodeName: existingClaim.node_name || '',
          panelUrl: existingClaim.srv_panel_url || existingClaim.panel_url || defaultFreePanelUrl,
          panelUsername: existingClaim.server_panel_username || existingClaim.panel_username || '',
          status: existingClaim.is_blacklisted
            ? 'Blacklisted · Server Deleted'
            : (existingClaim.server_status || existingClaim.claim_status || 'Active'),
          isBlacklisted: Boolean(existingClaim.is_blacklisted),
          blacklistReason: existingClaim.blacklist_reason || '',
          createdAt: existingClaim.created_at,
        }
      : null,
    existingFeedback: existingFeedback ? serializeFeedbackRow(existingFeedback) : null,
  });
});

app.post('/api/discord/logout', (req, res) => {
  if (!isAllowedDiscordOAuthOrigin(req)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[DISCORD_SESSION_COOKIE_NAME] as string | undefined;
  if (sid) discordOAuthSessions.delete(sid);
  res.clearCookie(DISCORD_SESSION_COOKIE_NAME, getDiscordOAuthCookieOptions(req, '/'));
  res.json({ ok: true });
});

app.get('/api/feedback', async (_req, res) => {
  await syncDiscordFeedbackChannel(false);
  const rows = db
    .prepare('SELECT id, discord_id, discord_username, discord_avatar, author_name, rating, message, service, runtime, source, created_at FROM feedbacks ORDER BY id DESC LIMIT 80')
    .all() as Array<{
    id: number; discord_id: string; discord_username: string; discord_avatar: string; author_name: string;
    rating: number; message: string; service: string; runtime: string; source: string; created_at: string;
  }>;
  const totalCount = rows.length;
  const averageRating = totalCount
    ? Number((rows.reduce((sum, r) => sum + Math.max(1, Math.min(5, Number(r.rating) || 5)), 0) / totalCount).toFixed(1))
    : 5.0;
  res.json({
    feedbacks: rows.map(serializeFeedbackRow),
    averageRating,
    totalCount,
    discordFeedbackChannelConfigured: Boolean((process.env['DISCORD_BOT_TOKEN'] || '').trim() && (process.env['DISCORD_FEEDBACK_CHANNEL_ID'] || '').trim()),
  });
});

app.post('/api/feedback', sameOrigin, limitPublicOrders, async (req, res) => {
  const sid = req.cookies?.[DISCORD_SESSION_COOKIE_NAME] as string | undefined;
  const discordSession = getDiscordOAuthSession(sid);
  const websiteUser = sessionUser(req);

  if (sid && !isAllowedDiscordOAuthOrigin(req)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }

  if (!discordSession && !websiteUser) {
    res.status(401).json({ error: 'Connect Discord (or sign in) first to post verified feedback.' });
    return;
  }

  const rating = Math.max(1, Math.min(5, Math.round(Number(req.body?.rating) || 0)));
  const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 600) : '';
  const service = typeof req.body?.service === 'string' && req.body.service.trim()
    ? req.body.service.trim().slice(0, 50)
    : 'Free Bot Hosting';
  const runtime = typeof req.body?.runtime === 'string' ? req.body.runtime.trim().slice(0, 20) : '';

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    res.status(400).json({ error: 'Select a star rating between 1 and 5.' });
    return;
  }
  if (message.length < 10) {
    res.status(400).json({ error: 'Feedback message must be at least 10 characters.' });
    return;
  }

  const discordId = discordSession?.discordUser.id || '';
  const discordUsername = discordSession ? `${discordSession.discordUser.globalName} (@${discordSession.discordUser.username})`.slice(0, 80) : '';
  const discordAvatar = discordSession?.discordUser.avatarUrl || '';
  const authorName = discordSession?.discordUser.globalName || websiteUser?.name || websiteUser?.email.split('@')[0] || 'Purrlix Member';
  const createdAt = new Date().toISOString();

  const insertRes = db
    .prepare(`
      INSERT INTO feedbacks (
        discord_id, discord_username, discord_avatar, author_name, user_id,
        rating, message, service, runtime, source, discord_message_id, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'site', '', ?)
    `)
    .run(discordId, discordUsername, discordAvatar, authorName, websiteUser?.id ?? null, rating, message, service, runtime, createdAt);

  const feedbackId = Number(insertRes.lastInsertRowid);
  const createdRow = db
    .prepare('SELECT id, discord_id, discord_username, discord_avatar, author_name, rating, message, service, runtime, source, created_at FROM feedbacks WHERE id = ?')
    .get(feedbackId) as {
    id: number; discord_id: string; discord_username: string; discord_avatar: string; author_name: string;
    rating: number; message: string; service: string; runtime: string; source: string; created_at: string;
  };

  void postFeedbackToDiscordChannel(feedbackId, discordUsername || authorName, discordId, rating, message, service);
  void postFeedbackToPurrlixAiSite({
    discordId,
    discordUsername: discordSession?.discordUser.username,
    authorName,
    email: discordSession?.discordUser.email || websiteUser?.email,
    rating,
    message,
    service,
    runtime,
  });
  res.status(201).json({ ok: true, feedback: serializeFeedbackRow(createdRow) });
});

app.post('/api/free-hosting/create', sameOrigin, limitPublicOrders, async (req, res) => {
  if (!isAllowedDiscordOAuthOrigin(req)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const sid = req.cookies?.[DISCORD_SESSION_COOKIE_NAME] as string | undefined;
  const discordSession = getDiscordOAuthSession(sid);
  if (!discordSession) {
    res.status(401).json({ error: 'Connect and authorize with Discord first to create your free bot server.' });
    return;
  }

  const discordUser = discordSession.discordUser;
  if (activeFreeBotClaims.has(discordUser.id)) {
    res.status(409).json({ error: 'Your free server creation is already in progress.' });
    return;
  }
  activeFreeBotClaims.add(discordUser.id);

  try {
    await syncExistingFreePanelClaims(false);
    const blacklistCheck = await enforceBlacklistOnDiscordMember(discordUser.id, discordUser);
    if (blacklistCheck.blacklisted) {
      res.status(403).json({
        error: 'This Discord account is blacklisted for breaking Purrlix Bot Hosting Rules. Any existing server has been deleted and you cannot create a free server again.',
      });
      return;
    }

    if (req.body?.rulesAccepted !== true) {
      res.status(400).json({ error: 'You must read and agree to the Bot Hosting Rules and Discord Terms of Service before creating a server.' });
      return;
    }

    const existingClaim = db.prepare('SELECT id, runtime, server_name, is_blacklisted, claim_status, created_at FROM free_bot_claims WHERE discord_id = ?').get(discordUser.id) as
      | { id: number; runtime: string; server_name: string; is_blacklisted: number; claim_status: string; created_at: string }
      | undefined;
    if (existingClaim) {
      res.status(409).json({
        error: existingClaim.is_blacklisted
          ? 'This Discord account is blacklisted for breaking Bot Hosting Rules and cannot create a free server again.'
          : `This Discord account (@${discordUser.username}) has already claimed a free server (${existingClaim.server_name} · ${existingClaim.runtime}). Only 1 free server per Discord account is allowed — even if an earlier bot server was deleted.`,
        existingClaim,
      });
      return;
    }

    const rawRuntime = typeof req.body?.runtime === 'string' ? req.body.runtime.trim() : '';
    if (rawRuntime !== 'Node.js' && rawRuntime !== 'Python') {
      res.status(400).json({ error: 'Free Bot Hosting supports only Node.js or Python.' });
      return;
    }
    const runtime: BotRuntime = rawRuntime;

    const rawServerName = typeof req.body?.serverName === 'string' ? req.body.serverName.trim().slice(0, 40) : '';
    const serverName = rawServerName.length >= 3 ? rawServerName : `${discordUser.username.slice(0, 20)} Free Bot`;

    const rawPanelUsername = typeof req.body?.panelUsername === 'string' ? req.body.panelUsername.trim().toLowerCase() : '';
    const rawPanelPassword = typeof req.body?.panelPassword === 'string' ? req.body.panelPassword : '';
    if (rawPanelUsername && !/^[a-z0-9._-]{3,32}$/.test(rawPanelUsername)) {
      res.status(400).json({ error: 'Panel ID (username) must be 3–32 characters using letters, numbers, dots, dashes, or underscores.' });
      return;
    }
    if (rawPanelPassword && (rawPanelPassword.length < 8 || rawPanelPassword.length > 72)) {
      res.status(400).json({ error: 'Panel password must be 8–72 characters long.' });
      return;
    }

    const websiteUser = sessionUser(req);
    const bodyEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 254) : '';
    const customerEmail = discordUser.email || websiteUser?.email || bodyEmail;
    if (!customerEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      res.status(400).json({ error: 'A valid email address is required (from Discord or entered below) to create your control panel login.' });
      return;
    }

    const liveFreePanel = await lookupLiveFreePanelExistingServer(discordUser.id, customerEmail);
    if (liveFreePanel) {
      const discordTag = `${discordUser.globalName} (@${discordUser.username})`.slice(0, 80);
      db.prepare(`
        INSERT OR IGNORE INTO free_bot_claims (
          discord_id, discord_username, discord_avatar, email, user_id, order_id, server_id,
          runtime, server_name, panel_username, joined_guild, feedback_id, panel_url, server_address, source,
          is_blacklisted, blacklist_reason, claim_status, created_at
        ) VALUES (?, ?, ?, ?, NULL, NULL, NULL, ?, ?, ?, 1, NULL, ?, ?, 'discord_bot_panel', 0, '', ?, ?)
      `).run(
        discordUser.id,
        discordTag,
        discordUser.avatarUrl,
        customerEmail,
        liveFreePanel.runtime,
        liveFreePanel.serverName,
        liveFreePanel.panelUsername,
        liveFreePanel.panelUrl,
        liveFreePanel.serverAddress,
        liveFreePanel.status,
        liveFreePanel.createdAt,
      );
      res.status(409).json({
        error: `A free server claim (${liveFreePanel.serverName} · ${liveFreePanel.runtime}) already exists for your Discord account on the Free Panel. Only 1 free server per person is allowed.`,
        existingClaim: {
          id: 0,
          runtime: liveFreePanel.runtime,
          serverName: liveFreePanel.serverName,
          orderNo: 'Discord Bot Claim',
          address: liveFreePanel.serverAddress,
          nodeName: '',
          panelUrl: liveFreePanel.panelUrl,
          panelUsername: liveFreePanel.panelUsername,
          status: liveFreePanel.status,
          createdAt: liveFreePanel.createdAt,
        },
      });
      return;
    }

    // Ensure user is added to Purrlix Discord server (https://discord.gg/AgUQrhjzvr)
    let joinedGuild = discordSession.joinedGuild;
    if (!joinedGuild) {
      const joinAttempt = await joinPurrlixDiscordGuild(discordUser.id, discordSession.accessToken);
      joinedGuild = joinAttempt.joined;
      discordSession.joinedGuild = joinedGuild;
      discordSession.joinError = joinAttempt.error;
      if ((process.env['DISCORD_BOT_TOKEN'] || '').trim() && !joinedGuild) {
        res.status(400).json({
          error: `Could not auto-join you to ${getFreeInviteUrl()} (${joinAttempt.error || 'guilds.join failed'}). Reconnect Discord with "Join servers for you" permission.`,
        });
        return;
      }
    }

    // Enforce mandatory feedback: either newly submitted or already present for this Discord ID (via #feedback or Discord sync)
    await syncDiscordFeedbackChannel(false);
    let existingFeedback = db
      .prepare('SELECT id, discord_id, discord_username, discord_avatar, author_name, rating, message, service, runtime, source, created_at FROM feedbacks WHERE discord_id = ? ORDER BY id DESC LIMIT 1')
      .get(discordUser.id) as {
      id: number; discord_id: string; discord_username: string; discord_avatar: string; author_name: string;
      rating: number; message: string; service: string; runtime: string; source: string; created_at: string;
    } | undefined;

    const feedbackRatingRaw = Number(req.body?.feedbackRating || 0);
    const feedbackMessageRaw = typeof req.body?.feedbackMessage === 'string' ? req.body.feedbackMessage.trim().slice(0, 600) : '';

    if (!existingFeedback && (!Number.isInteger(feedbackRatingRaw) || feedbackRatingRaw < 1 || feedbackRatingRaw > 5 || feedbackMessageRaw.length < 10)) {
      res.status(400).json({
        error: 'Mandatory feedback required: write at least 10 characters and choose a star rating (or submit on #feedback / Discord first).',
      });
      return;
    }

    const freeItem: OrderLineItem = {
      id: 'bot-free',
      service: 'Bot Hosting · Free',
      title: 'Free 1 GB Bot',
      customName: serverName,
      location: 'America',
      runtime,
      priceInr: 0,
      ram: '1 GB',
      cpu: '100%',
      storage: '5 GB SSD',
      quantity: 1,
    };

    const orderNo = `PX-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const invoiceNo = `INV-PX-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const createdAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
    const encryptedPanelPassword = rawPanelPassword ? encryptPanelSecret(rawPanelPassword) : '';
    const publicBaseUrl = resolvePublicBaseUrl(req);
    const emailOwner = findUserByEmailStmt.get(customerEmail) as UserRow | undefined;
    const orderUserId = websiteUser?.id ?? emailOwner?.id ?? null;
    const discordTag = `${discordUser.globalName} (@${discordUser.username})`.slice(0, 80);

    let createdOrderId = 0;
    let feedbackId = existingFeedback?.id || 0;
    let claimId = 0;

    runTransaction(() => {
      if (feedbackMessageRaw.length >= 10 && feedbackRatingRaw >= 1 && feedbackRatingRaw <= 5) {
        const fbRes = db
          .prepare(`
            INSERT INTO feedbacks (
              discord_id, discord_username, discord_avatar, author_name, user_id,
              rating, message, service, runtime, source, discord_message_id, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Free Bot Hosting', ?, 'free-hosting', '', ?)
          `)
          .run(discordUser.id, discordTag, discordUser.avatarUrl, discordUser.globalName, orderUserId, feedbackRatingRaw, feedbackMessageRaw, runtime, createdAt);
        feedbackId = Number(fbRes.lastInsertRowid);
      }

      const ordRes = db
        .prepare(`
          INSERT INTO orders (
            order_no, user_id, customer_name, customer_email, discord_username,
            items_json, description, base_amount_inr, paise_tag, exact_amount_inr,
            payment_method, crypto_coin, crypto_amount, crypto_address, crypto_rate_inr,
            payram_payment_id, upi_uri, panel_username, panel_password_enc, public_base_url,
            coupon_code, discount_inr, status, expires_at, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 'FREE_BOT', '', '', '', 0, '', '', ?, ?, ?, 'FREE-DISCORD', 0, 'PENDING_PAYMENT', ?, ?)
        `)
        .run(
          orderNo,
          orderUserId,
          discordUser.globalName,
          customerEmail,
          discordTag,
          JSON.stringify([freeItem]),
          `Free Bot Hosting · ${serverName} (${runtime})`,
          rawPanelUsername,
          encryptedPanelPassword,
          publicBaseUrl,
          expiresAt,
          createdAt,
        );
      createdOrderId = Number(ordRes.lastInsertRowid);

      db.prepare(`
        INSERT INTO client_invoices (
          user_id, order_id, invoice_no, description, amount, currency,
          method, status, reference, customer_name, customer_email, created_at
        ) VALUES (?, ?, ?, ?, 0, 'INR', 'Free Discord Claim', 'PENDING', '', ?, ?, ?)
      `).run(orderUserId, createdOrderId, invoiceNo, `Free Bot Hosting · ${serverName} (${runtime})`, discordUser.globalName, customerEmail, createdAt);

      const claimRes = db
        .prepare(`
          INSERT INTO free_bot_claims (
            discord_id, discord_username, discord_avatar, email, user_id, order_id,
            runtime, server_name, panel_username, joined_guild, feedback_id, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `)
        .run(
          discordUser.id,
          discordTag,
          discordUser.avatarUrl,
          customerEmail,
          orderUserId,
          createdOrderId,
          runtime,
          serverName,
          rawPanelUsername,
          joinedGuild ? 1 : 0,
          feedbackId || null,
          createdAt,
        );
      claimId = Number(claimRes.lastInsertRowid);
    });

    if (feedbackId && !existingFeedback) {
      const fbRow = db
        .prepare('SELECT id, discord_id, discord_username, discord_avatar, author_name, rating, message, service, runtime, source, created_at FROM feedbacks WHERE id = ?')
        .get(feedbackId) as {
        id: number; discord_id: string; discord_username: string; discord_avatar: string; author_name: string;
        rating: number; message: string; service: string; runtime: string; source: string; created_at: string;
      } | undefined;
      if (fbRow) {
        existingFeedback = fbRow;
        void postFeedbackToDiscordChannel(fbRow.id, discordTag, discordUser.id, fbRow.rating, fbRow.message, `Free Bot Hosting (${runtime})`);
        void postFeedbackToPurrlixAiSite({
          discordId: discordUser.id,
          discordUsername: discordUser.username,
          authorName: discordUser.globalName,
          email: customerEmail,
          rating: fbRow.rating,
          message: fbRow.message,
          service: 'Bot Hosting',
          runtime,
        });
      }
    }

    const fulfillment = await confirmAndFulfillOrder(
      createdOrderId,
      [`FREE-DISCORD-${discordUser.id}`],
      'DISCORD_FREE_BOT',
      `discord=${discordTag}; runtime=${runtime}`,
    );

    if (!fulfillment.ok || !fulfillment.order) {
      db.prepare('DELETE FROM free_bot_claims WHERE id = ?').run(claimId);
      db.prepare('DELETE FROM orders WHERE id = ?').run(createdOrderId);
      res.status(500).json({ error: fulfillment.reason || 'Could not provision free bot server right now.' });
      return;
    }

    const createdServer = db
      .prepare('SELECT id, panel_username, address, node_name, panel_url, status FROM client_servers WHERE order_id = ? ORDER BY id DESC LIMIT 1')
      .get(createdOrderId) as {
      id: number; panel_username: string; address: string; node_name: string; panel_url: string; status: string;
    } | undefined;

    db.prepare('UPDATE free_bot_claims SET user_id = ?, server_id = ?, panel_username = ?, panel_url = ?, server_address = ? WHERE id = ?')
      .run(
        fulfillment.order.user_id ?? null,
        createdServer?.id ?? null,
        createdServer?.panel_username || rawPanelUsername,
        createdServer?.panel_url || '',
        createdServer?.address || '',
        claimId,
      );

    // Issue Purrlix Client Area session automatically when Discord verified this email (so My Servers opens immediately)
    let issuedToken: string | undefined;
    let issuedUser: ReturnType<typeof publicUser> | undefined;
    if (!websiteUser && discordUser.verified && fulfillment.order.user_id) {
      const accountRow = db
        .prepare(`
          SELECT id, email, created_at AS createdAt, display_name AS name, avatar,
            discord_name AS discordName, billing_email AS billingEmail, currency,
            renewal_reminders AS renewalReminders, order_notifications AS orderNotifications,
            two_factor AS twoFactor, is_admin AS isAdmin, email_verified AS emailVerified
          FROM users WHERE id = ?
        `)
        .get(fulfillment.order.user_id) as UserRow | undefined;
      if (accountRow) {
        issuedToken = issueSession(req, res, accountRow.id);
        issuedUser = publicUser(accountRow);
      }
    }

    const freeCfg = getFreePanelConfig();
    const defaultFreePanelUrl = freeCfg.url ? `${freeCfg.url}/` : (process.env['PANEL_URL'] || 'https://panel.purrlix.online/');
    const orderPayload = await buildOrderCheckoutPayload(fulfillment.order, true);
    res.status(201).json({
      ok: true,
      order: orderPayload,
      claim: {
        id: claimId,
        runtime,
        serverName,
        orderNo: fulfillment.order.order_no,
        address: createdServer?.address || '',
        nodeName: createdServer?.node_name || '',
        panelUrl: createdServer?.panel_url || defaultFreePanelUrl,
        panelUsername: createdServer?.panel_username || rawPanelUsername,
        status: createdServer?.status || 'Active',
        createdAt,
      },
      feedback: existingFeedback ? serializeFeedbackRow(existingFeedback) : null,
      ...(issuedUser && issuedToken ? { user: issuedUser, sessionToken: issuedToken } : {}),
    });
  } catch (err) {
    if (err instanceof Error && /UNIQUE constraint failed: free_bot_claims\.discord_id/i.test(err.message)) {
      res.status(409).json({ error: 'This Discord account has already created a free server. Only 1 free server per Discord account is allowed.' });
      return;
    }
    throw err;
  } finally {
    activeFreeBotClaims.delete(discordUser.id);
  }
});

app.get('/api/admin/free-claims', requireAdmin, async (_req, res) => {
  await Promise.all([syncDiscordFeedbackChannel(false), syncExistingFreePanelClaims(false)]);
  await syncBlacklistedGuildClaims(false);
  const claims = db
    .prepare(`
      SELECT
        c.*,
        o.order_no,
        o.status AS order_status,
        cs.address AS server_address_live,
        cs.node_name AS server_node,
        cs.panel_url AS server_panel_url_live,
        cs.panel_username AS server_panel_username,
        cs.status AS server_status,
        f.rating AS feedback_rating,
        f.message AS feedback_message,
        f.source AS feedback_source
      FROM free_bot_claims c
      LEFT JOIN orders o ON o.id = c.order_id
      LEFT JOIN client_servers cs ON cs.id = c.server_id
      LEFT JOIN feedbacks f ON f.id = c.feedback_id
      ORDER BY c.id DESC
      LIMIT 250
    `)
    .all() as Array<{
    id: number;
    discord_id: string;
    discord_username: string;
    discord_avatar: string;
    email: string;
    runtime: string;
    server_name: string;
    panel_username: string;
    joined_guild: number;
    panel_url: string;
    server_address: string;
    source: string;
    is_blacklisted: number;
    blacklist_reason: string;
    claim_status: string;
    created_at: string;
    order_no: string | null;
    order_status: string | null;
    server_address_live: string | null;
    server_node: string | null;
    server_panel_url_live: string | null;
    server_panel_username: string | null;
    server_status: string | null;
    feedback_rating: number | null;
    feedback_message: string | null;
    feedback_source: string | null;
  }>;

  const feedbacks = db
    .prepare('SELECT id, discord_id, discord_username, discord_avatar, author_name, rating, message, service, runtime, source, created_at FROM feedbacks ORDER BY id DESC LIMIT 100')
    .all() as Array<{
    id: number; discord_id: string; discord_username: string; discord_avatar: string; author_name: string;
    rating: number; message: string; service: string; runtime: string; source: string; created_at: string;
  }>;

  res.json({
    claims: claims.map((c) => ({
      id: c.id,
      discordId: c.discord_id,
      discordUsername: c.discord_username,
      discordAvatar: c.discord_avatar,
      email: c.email,
      runtime: c.runtime,
      serverName: c.server_name,
      orderNo: c.order_no || (c.source === 'discord_bot_panel' ? 'Discord Bot Claim' : ''),
      orderStatus: c.order_status || (c.source === 'discord_bot_panel' ? 'ACTIVE' : ''),
      serverAddress: c.server_address_live || c.server_address || '',
      serverNode: c.server_node || '',
      panelUrl: c.server_panel_url_live || c.panel_url || '',
      panelUsername: c.server_panel_username || c.panel_username || '',
      serverStatus: c.is_blacklisted
        ? 'Blacklisted · Server Deleted'
        : (c.server_status || c.claim_status || (c.source === 'discord_bot_panel' ? 'Active' : 'Provisioning')),
      isBlacklisted: Boolean(c.is_blacklisted),
      blacklistReason: c.blacklist_reason || '',
      joinedGuild: Boolean(c.joined_guild),
      feedbackRating: c.feedback_rating ?? null,
      feedbackMessage: c.feedback_message || '',
      feedbackSource: c.feedback_source || '',
      createdAt: c.created_at,
    })),
    feedbacks: feedbacks.map(serializeFeedbackRow),
  });
});

app.post('/api/admin/free-claims/:id/blacklist', sameOrigin, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid free claim ID.' });
    return;
  }
  const claim = db.prepare('SELECT * FROM free_bot_claims WHERE id = ?').get(id) as {
    id: number; discord_id: string; discord_username: string; discord_avatar: string; email: string;
  } | undefined;
  if (!claim) {
    res.status(404).json({ error: 'Free claim record not found.' });
    return;
  }

  const reason = typeof req.body?.reason === 'string' && req.body.reason.trim()
    ? req.body.reason.trim().slice(0, 180)
    : 'Violated Purrlix Bot Hosting Rules';

  const result = await applyBlacklistAndDeleteServers(claim.discord_id, {
    email: claim.email,
    discordUsername: claim.discord_username,
    discordAvatar: claim.discord_avatar,
    reason,
    assignRole: true,
  });

  res.json({
    ok: true,
    deletedServersCount: result.deletedCount,
    discordRoleAssigned: result.roleAssigned,
    reason,
  });
});

app.delete('/api/admin/feedback/:id', sameOrigin, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid feedback ID.' });
    return;
  }
  runTransaction(() => {
    db.prepare('UPDATE free_bot_claims SET feedback_id = NULL WHERE feedback_id = ?').run(id);
    db.prepare('DELETE FROM feedbacks WHERE id = ?').run(id);
  });
  res.json({ ok: true });
});

app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

if (!apiOnly) {
  if (isProduction) {
    const dist = path.join(root, 'dist');
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.get(/.*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, host: '0.0.0.0', allowedHosts: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }
}

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Purrlix request failed:', error instanceof Error ? error.message : error);
  if (!res.headersSent) res.status(500).json({ error: 'Something went wrong. Please try again.' });
});

app.listen(port, '0.0.0.0', () => {
  console.log(`Purrlix ${apiOnly ? 'auth & billing API' : 'site and billing API'} listening on port ${port}`);
  setTimeout(() => {
    void syncExistingFreePanelClaims(false).then(() => syncBlacklistedGuildClaims(false));
  }, 4_000);
  setInterval(() => {
    void syncExistingFreePanelClaims(false).then(() => syncBlacklistedGuildClaims(false));
  }, 5 * 60 * 1000);
});

