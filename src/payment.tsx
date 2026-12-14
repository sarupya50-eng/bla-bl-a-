import { useEffect, useMemo, useState } from 'react';
import {
  Activity, ArrowRight, Bot, Check, CheckCircle2, Clock, Copy, CreditCard,
  Download, ExternalLink, FileText, KeyRound, Link2, Lock, MessageSquare,
  Plus, RefreshCw, Search, Server, ShieldCheck, Shuffle, Smartphone, Sparkles,
  Star, Tag, Terminal, Trash2, UserCheck, X,
} from 'lucide-react';

const SESSION_KEY = 'purrlix-sid-token';
export function getPurrlixSessionToken(): string {
  try {
    return window.sessionStorage.getItem(SESSION_KEY) || '';
  } catch {
    return '';
  }
}
export function setPurrlixSessionToken(token?: string | null) {
  try {
    if (token) window.sessionStorage.setItem(SESSION_KEY, token);
    else window.sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // Ignore storage unavailability
  }
}
export function purrlixAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = getPurrlixSessionToken();
  return token ? { ...(extra || {}), 'X-Purrlix-Session': token } : { ...(extra || {}) };
}

export type OrderItemSummary = {
  id: string;
  service: string;
  title: string;
  location: string;
  runtime?: string;
  priceInr: number;
  ram: string;
  cpu: string;
  storage: string;
  quantity: number;
};

export type ProvisionedServerInfo = {
  id: number;
  service: string;
  name: string;
  plan: string;
  location: string;
  ram: string;
  cpu: string;
  storage: string;
  status: string;
  renewalAt: string;
  address?: string;
  nodeName?: string;
  panelUrl?: string;
  panelUsername?: string;
  credentialsNote?: string;
};

export type OrderCheckoutPayload = {
  orderNo: string;
  invoiceNo: string;
  status: 'PENDING_PAYMENT' | 'PAYMENT_CONFIRMED' | 'PROVISIONING' | 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | string;
  paymentMethod: 'UPI' | 'CRYPTO' | string;
  customerName: string;
  customerEmailMasked: string;
  description: string;
  baseAmountInr: number;
  couponCode?: string;
  discountInr?: number;
  paiseTag: number;
  exactAmountInr: number;
  upiUri: string;
  upiAppLinks: {
    gpay: string;
    phonepe: string;
    paytm: string;
    bhim: string;
    fampay: string;
    generic: string;
  } | null;
  upiConfigured: boolean;
  cryptoCoin: string;
  cryptoAmount: string;
  cryptoAddress: string;
  cryptoRateInr: number;
  cryptoUri: string;
  qrDataUrl: string;
  expiresAt: string;
  paidAt: string;
  provisionedAt: string;
  createdAt: string;
  paymentRef: string;
  payLink: string;
  items: OrderItemSummary[];
  servers: ProvisionedServerInfo[];
};

export type PaymentOrderPayload = OrderCheckoutPayload;

export const CHECKOUT_ADDONS = [
  { id: 'addon-dedicated-ip', title: 'Dedicated IPv4 Address', priceInr: 149, note: 'Static IPv4 assignment' },
  { id: 'addon-extra-backups', title: 'Extra Daily Backups (+3 slots)', priceInr: 79, note: 'Automated snapshot retention' },
  { id: 'addon-priority-setup', title: 'Priority Setup & Optimization', priceInr: 99, note: 'Assisted initial configuration' },
] as const;

export const SUPPORTED_CRYPTO_COINS = ['LTC', 'BTC', 'SOL', 'ETH', 'BNB', 'POL'] as const;
export const COINS = SUPPORTED_CRYPTO_COINS;
export type CryptoCoin = (typeof SUPPORTED_CRYPTO_COINS)[number];

const COIN_LABELS: Record<CryptoCoin, { name: string; network: string }> = {
  LTC: { name: 'Litecoin', network: 'Litecoin Network' },
  BTC: { name: 'Bitcoin', network: 'Bitcoin Network' },
  SOL: { name: 'Solana', network: 'Solana Mainnet' },
  ETH: { name: 'Ethereum', network: 'Ethereum ERC-20' },
  BNB: { name: 'BNB', network: 'BNB Smart Chain' },
  POL: { name: 'Polygon', network: 'Polygon PoS' },
};

export function formatInrExact(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function downloadTaxInvoiceHtml(params: {
  invoiceNo: string;
  createdAt: string;
  customerName: string;
  customerEmail: string;
  description: string;
  method: string;
  status: string;
  amount: number;
  currency?: string;
  reference?: string;
}) {
  const safeDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(params.createdAt),
  );
  const amountFormatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: params.currency || 'INR',
    minimumFractionDigits: params.amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(params.amount);

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(params.invoiceNo)} · Purrlix Tax Invoice</title>
<style>
  body { font-family: 'Plus Jakarta Sans', Arial, sans-serif; max-width: 780px; margin: 44px auto; padding: 0 20px; color: #191321; background: #fff; }
  .head { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #ece6f5; padding-bottom: 20px; }
  .brand { font-size: 24px; font-weight: 800; letter-spacing: .04em; color: #5b189a; }
  .meta { text-align: right; font-size: 13px; color: #595066; }
  .badge { display: inline-block; margin-top: 6px; padding: 4px 10px; border-radius: 6px; font-size: 11px; font-weight: 700; background: ${params.status === 'PAID' ? '#dcfce7' : '#fef3c7'}; color: ${params.status === 'PAID' ? '#166534' : '#92400e'}; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin: 28px 0; font-size: 14px; }
  .box { padding: 16px; border: 1px solid #ece6f5; border-radius: 10px; background: #faf8fd; }
  .box small { display: block; font-size: 11px; letter-spacing: .08em; color: #756b85; text-transform: uppercase; margin-bottom: 6px; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; }
  th { text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: #756b85; padding: 10px 8px; border-bottom: 1px solid #ece6f5; }
  td { padding: 14px 8px; border-bottom: 1px solid #f1ecf8; font-size: 14px; }
  .total { display: flex; justify-content: space-between; align-items: center; margin-top: 22px; padding: 18px; border-radius: 10px; background: #181022; color: #fff; }
  .total strong { font-size: 22px; }
  .foot { margin-top: 26px; font-size: 12px; color: #6e647d; }
</style>
</head>
<body>
  <div class="head">
    <div>
      <div class="brand">PURRLIX HOSTING</div>
      <div style="font-size:13px;color:#595066;margin-top:4px;">Automated Billing &amp; Cloud Services</div>
    </div>
    <div class="meta">
      <div><strong>${escapeHtml(params.invoiceNo)}</strong></div>
      <div>Issued: ${escapeHtml(safeDate)}</div>
      <span class="badge">${escapeHtml(params.status)}</span>
    </div>
  </div>
  <div class="grid">
    <div class="box">
      <small>Billed To</small>
      <div><strong>${escapeHtml(params.customerName)}</strong></div>
      <div>${escapeHtml(params.customerEmail)}</div>
    </div>
    <div class="box">
      <small>Payment Details</small>
      <div><strong>Method:</strong> ${escapeHtml(params.method)}</div>
      <div><strong>Reference:</strong> ${escapeHtml(params.reference || 'Pending confirmation')}</div>
    </div>
  </div>
  <table>
    <thead><tr><th>Description</th><th>Billing Cycle</th><th style="text-align:right">Amount</th></tr></thead>
    <tbody>
      <tr>
        <td>${escapeHtml(params.description)}</td>
        <td>Monthly</td>
        <td style="text-align:right"><strong>${escapeHtml(amountFormatted)}</strong></td>
      </tr>
    </tbody>
  </table>
  <div class="total">
    <span>Total (${escapeHtml(params.status)})</span>
    <strong>${escapeHtml(amountFormatted)}</strong>
  </div>
  <p class="foot">Thank you for choosing Purrlix Hosting. Keep this tax invoice for your records.</p>
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${params.invoiceNo}.html`;
  a.click();
  URL.revokeObjectURL(url);
}

function useCountdown(expiresAt: string) {
  const [remainingMs, setRemainingMs] = useState(() => Math.max(0, new Date(expiresAt).getTime() - Date.now()));
  useEffect(() => {
    const update = () => setRemainingMs(Math.max(0, new Date(expiresAt).getTime() - Date.now()));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);

  const totalSec = Math.floor(remainingMs / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return {
    expired: remainingMs <= 0,
    formatted: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
  };
}

function CopyButton({ value, label = 'Copy' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };
  return (
    <button type="button" className="px-copy-btn" onClick={handleCopy} disabled={!value}>
      {copied ? <Check size={13} /> : <Copy size={13} />}
      <span>{copied ? 'Copied' : label}</span>
    </button>
  );
}

export function PaymentExperience({
  initialOrder,
  onOrderUpdated,
  onClose,
  onOpenAccount,
  onTrackOrder,
  isStandalone = false,
}: {
  initialOrder: OrderCheckoutPayload;
  onOrderUpdated?: (next: OrderCheckoutPayload) => void;
  onClose?: () => void;
  onOpenAccount?: () => void;
  onTrackOrder?: (orderNo: string) => void;
  isStandalone?: boolean;
}) {
  const [order, setOrder] = useState<OrderCheckoutPayload>(initialOrder);
  const [switching, setSwitching] = useState(false);
  const [switchError, setSwitchError] = useState('');
  const countdown = useCountdown(order.expiresAt);

  useEffect(() => {
    setOrder(initialOrder);
  }, [initialOrder.orderNo]);

  // Live automatic polling while payment is pending or provisioning
  useEffect(() => {
    if (order.status !== 'PENDING_PAYMENT' && order.status !== 'PROVISIONING' && order.status !== 'PAYMENT_CONFIRMED') {
      return;
    }
    let active = true;
    const poll = async () => {
      try {
        const resp = await fetch(`/api/orders/${encodeURIComponent(order.orderNo)}/status`, {
          credentials: 'same-origin',
        });
        if (!resp.ok) return;
        const fresh = (await resp.json()) as OrderCheckoutPayload;
        if (active) {
          setOrder(fresh);
          onOrderUpdated?.(fresh);
        }
      } catch {
        // Retry on next cycle
      }
    };
    const interval = window.setInterval(poll, 3500);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [order.orderNo, order.status]);

  const switchPayment = async (paymentMethod: 'UPI' | 'CRYPTO', cryptoCoin?: CryptoCoin) => {
    if (order.status !== 'PENDING_PAYMENT' || switching) return;
    setSwitching(true);
    setSwitchError('');
    try {
      const resp = await fetch(`/api/orders/${encodeURIComponent(order.orderNo)}/switch-method`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ paymentMethod, cryptoCoin: cryptoCoin || order.cryptoCoin || 'LTC' }),
      });
      const result = (await resp.json()) as OrderCheckoutPayload & { error?: string };
      if (!resp.ok) throw new Error(result.error || 'Could not switch payment method.');
      setOrder(result);
      onOrderUpdated?.(result);
    } catch (err) {
      setSwitchError(err instanceof Error ? err.message : 'Unable to switch payment method.');
    } finally {
      setSwitching(false);
    }
  };

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return order.payLink;
    return `${window.location.origin}${order.payLink}`;
  }, [order.payLink]);

  const isPaid = order.status === 'ACTIVE' || order.status === 'PAYMENT_CONFIRMED' || order.status === 'PROVISIONING';
  const isActive = order.status === 'ACTIVE';
  const isExpired = order.status === 'EXPIRED' || (order.status === 'PENDING_PAYMENT' && countdown.expired);
  const hasManualPending = isPaid && order.servers.some((srv) => srv.status !== 'Active');

  const stageIndex =
    order.status === 'ACTIVE'
      ? 4
      : order.status === 'PROVISIONING'
        ? 3
        : order.status === 'PAYMENT_CONFIRMED'
          ? 2
          : 1;

  return (
    <div className={isStandalone ? 'px-pay-card px-pay-standalone' : 'px-pay-card'}>
      <div className="px-pay-head">
        <div>
          <span className="section-kicker">PURRLIX CHECKOUT · {order.orderNo}</span>
          <h2>
            {isActive
              ? 'Payment confirmed & active'
              : hasManualPending
                ? 'Payment confirmed — deployment queued'
                : isPaid
                  ? 'Confirming & provisioning your bot'
                  : isExpired
                    ? 'Payment window expired'
                    : 'Complete your payment'}
          </h2>
        </div>
        <div className="px-pay-head-actions">
          <CopyButton value={shareUrl} label="Copy pay link" />
          {onClose && (
            <button type="button" className="px-close-btn" onClick={onClose} aria-label="Close checkout modal">
              <X size={18} />
            </button>
          )}
        </div>
      </div>

      {/* 4-stage live progress bar */}
      <div className="order-progress px-order-progress">
        {['Order placed', 'Payment confirmed', 'Provisioning', 'Active & ready'].map((label, idx) => (
          <div key={label} className={idx < stageIndex ? 'done' : ''}>
            <i>{idx < stageIndex ? <Check size={12} /> : idx + 1}</i>
            <span>{label}</span>
          </div>
        ))}
      </div>

      {isPaid ? (
        <div className="px-confirmed-box">
          <div className="px-confirmed-banner">
            <CheckCircle2 size={28} />
            <div>
              <strong>
                {isActive
                  ? 'Your bot service is live!'
                  : hasManualPending
                    ? 'Payment verified — team deployment in progress'
                    : 'Payment verified — activating services…'}
              </strong>
              <p>
                Invoice <b>{order.invoiceNo}</b> · Reference <code>{order.paymentRef || 'Verified'}</code> ·{' '}
                {formatInrExact(order.exactAmountInr)}
              </p>
            </div>
          </div>

          {order.servers.length > 0 && (
            <div className="px-provisioned-list">
              <span className="section-kicker">SERVICES IN THIS ORDER</span>
              {order.servers.map((srv) => (
                <article key={srv.id} className="px-provisioned-item">
                  <div className="px-prov-top">
                    <div>
                      <small>{srv.service} · {srv.plan} · {srv.location}</small>
                      <h4>{srv.name}</h4>
                    </div>
                    <span className={`client-status ${srv.status === 'Active' ? 'good' : 'waiting'}`}><i />{srv.status}</span>
                  </div>
                  <div className="px-prov-specs">
                    <span><b>{srv.ram}</b><small>RAM</small></span>
                    <span><b>{srv.cpu}</b><small>CPU</small></span>
                    <span><b>{srv.storage}</b><small>Storage</small></span>
                  </div>
                  {srv.address && (
                    <div className="px-prov-creds">
                      <div>
                        <small>CONNECTION ADDRESS</small>
                        <code>{srv.address}</code>
                      </div>
                      <CopyButton value={srv.address} label="Copy IP" />
                    </div>
                  )}
                  {srv.nodeName && (
                    <div className="px-prov-meta">
                      <span>Node: <b>{srv.nodeName}</b></span>
                      {srv.panelUsername && <span>Panel user: <b>{srv.panelUsername}</b></span>}
                    </div>
                  )}
                  {srv.status !== 'Active' && (
                    <p className="client-muted" style={{ margin: 0, fontSize: 12 }}>
                      {srv.credentialsNote || 'Payment confirmed. Only Bot Hosting auto-creates instantly; Minecraft and Cloud VPS servers are configured by our team and credentials will appear here and in your email.'}
                    </p>
                  )}
                  {srv.panelUrl && srv.status === 'Active' && (
                    <a className="button button-outline" href={srv.panelUrl} target="_blank" rel="noreferrer">
                      Open Control Panel <ExternalLink size={14} />
                    </a>
                  )}
                </article>
              ))}
            </div>
          )}

          <div className="px-confirmed-actions">
            <button
              type="button"
              className="button button-outline"
              onClick={() =>
                downloadTaxInvoiceHtml({
                  invoiceNo: order.invoiceNo,
                  createdAt: order.createdAt,
                  customerName: order.customerName,
                  customerEmail: order.customerEmailMasked,
                  description: order.description,
                  method: order.paymentMethod === 'COUPON' ? '100% Coupon' : order.paymentMethod === 'CRYPTO' ? `Crypto (${order.cryptoCoin})` : 'UPI',
                  status: 'PAID',
                  amount: order.exactAmountInr,
                  reference: order.paymentRef,
                })
              }
            >
              <Download size={15} /> Download Tax Invoice ({order.invoiceNo})
            </button>
            {onOpenAccount && (
              <button type="button" className="button button-fire" onClick={onOpenAccount}>
                Open Customer Console <ArrowRight size={15} />
              </button>
            )}
          </div>
        </div>
      ) : isExpired ? (
        <div className="px-expired-box">
          <Clock size={26} />
          <h3>This payment window has expired.</h3>
          <p>Create a fresh checkout order from your cart or contact support with Order ID <b>{order.orderNo}</b>.</p>
          {onTrackOrder && (
            <button type="button" className="button button-outline" onClick={() => onTrackOrder(order.orderNo)}>
              View in Order Tracker <ArrowRight size={14} />
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Method tabs */}
          <div className="px-method-tabs" role="tablist" aria-label="Choose payment method">
            <button
              type="button"
              role="tab"
              aria-selected={order.paymentMethod === 'UPI'}
              className={order.paymentMethod === 'UPI' ? 'active' : ''}
              disabled={switching}
              onClick={() => switchPayment('UPI')}
            >
              <Smartphone size={16} />
              <span>
                <strong>Automatic UPI (INR)</strong>
                <small>GPay · PhonePe · Paytm · BHIM · FamPay</small>
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={order.paymentMethod === 'CRYPTO'}
              className={order.paymentMethod === 'CRYPTO' ? 'active' : ''}
              disabled={switching}
              onClick={() => switchPayment('CRYPTO', (order.cryptoCoin || 'LTC') as CryptoCoin)}
            >
              <CreditCard size={16} />
              <span>
                <strong>Automatic Crypto</strong>
                <small>LTC · BTC · SOL · ETH · BNB · POL</small>
              </span>
            </button>
          </div>

          {switchError && <p className="auth-error">{switchError}</p>}

          {order.paymentMethod === 'UPI' ? (
            <div className="px-pay-body">
              <div className="px-qr-column">
                <div className="px-qr-frame">
                  {order.qrDataUrl ? (
                    <img src={order.qrDataUrl} alt={`UPI QR code for ${order.orderNo}`} />
                  ) : (
                    <div className="px-qr-placeholder">Generating QR…</div>
                  )}
                </div>
                <div className="px-timer-pill">
                  <Clock size={14} />
                  <span>Expires in <b>{countdown.formatted}</b></span>
                </div>
                <div className="px-live-status">
                  <i className="online-dot" />
                  <span>Listening for exact payment automatically…</span>
                </div>
              </div>

              <div className="px-details-column">
                <div className="px-exact-box">
                  <span className="section-kicker">AMOUNT TO PAY (UPI)</span>
                  <div className="px-exact-row">
                    <strong>₹{Number.isInteger(order.exactAmountInr) ? order.exactAmountInr.toFixed(0) : order.exactAmountInr.toFixed(2)}</strong>
                    <CopyButton value={Number.isInteger(order.exactAmountInr) ? order.exactAmountInr.toFixed(0) : order.exactAmountInr.toFixed(2)} label="Copy amount" />
                  </div>
                  <small>
                    Pay ₹{Number.isInteger(order.exactAmountInr) ? order.exactAmountInr.toFixed(0) : order.exactAmountInr.toFixed(2)} via QR or UPI app for automatic confirmation (usually 1–3 minutes).
                  </small>
                </div>

                {!order.upiConfigured && (
                  <p className="px-config-note">
                    Receiving VPA is in preview mode. Configure merchant UPI settings on the server for live settlement.
                  </p>
                )}

                {order.upiAppLinks && (
                  <div className="px-upi-apps">
                    <span className="section-kicker">PAY WITH UPI APP</span>
                    <div className="px-upi-app-grid">
                      <a className="px-upi-app-btn" href={order.upiAppLinks.gpay}>GPay</a>
                      <a className="px-upi-app-btn" href={order.upiAppLinks.phonepe}>PhonePe</a>
                      <a className="px-upi-app-btn" href={order.upiAppLinks.paytm}>Paytm</a>
                      <a className="px-upi-app-btn" href={order.upiAppLinks.bhim}>BHIM</a>
                      <a className="px-upi-app-btn" href={order.upiAppLinks.fampay}>FamPay</a>
                    </div>
                  </div>
                )}

                <div className="px-order-mini-summary">
                  <div><small>ORDER</small><b>{order.orderNo}</b></div>
                  <div><small>INVOICE</small><b>{order.invoiceNo}</b></div>
                  <div><small>{order.couponCode ? `COUPON (${order.couponCode})` : 'ITEMS'}</small><b>{order.couponCode ? `-₹${Number(order.discountInr || 0).toFixed(0)} · ${order.description}` : order.description}</b></div>
                </div>
              </div>
            </div>
          ) : (
            <div className="px-pay-body">
              <div className="px-qr-column">
                <div className="px-qr-frame">
                  {order.qrDataUrl ? (
                    <img src={order.qrDataUrl} alt={`${order.cryptoCoin} QR code for ${order.orderNo}`} />
                  ) : (
                    <div className="px-qr-placeholder">Address pending configuration</div>
                  )}
                </div>
                <div className="px-timer-pill">
                  <Clock size={14} />
                  <span>Rate locked · <b>{countdown.formatted}</b></span>
                </div>
                <div className="px-live-status">
                  <i className="online-dot" />
                  <span>Checking blockchain confirmations automatically…</span>
                </div>
              </div>

              <div className="px-details-column">
                <div className="px-coin-grid" role="group" aria-label="Choose cryptocurrency">
                  {SUPPORTED_CRYPTO_COINS.map((coin) => (
                    <button
                      key={coin}
                      type="button"
                      disabled={switching}
                      className={order.cryptoCoin === coin ? 'px-coin-pill active' : 'px-coin-pill'}
                      onClick={() => switchPayment('CRYPTO', coin)}
                    >
                      <b>{coin}</b>
                      <small>{COIN_LABELS[coin].name}</small>
                    </button>
                  ))}
                </div>

                <div className="px-exact-box">
                  <span className="section-kicker">
                    SEND EXACT {order.cryptoCoin} ({COIN_LABELS[(order.cryptoCoin as CryptoCoin) || 'LTC']?.network})
                  </span>
                  <div className="px-exact-row">
                    <strong>{order.cryptoAmount} {order.cryptoCoin}</strong>
                    <CopyButton value={order.cryptoAmount} label="Copy amount" />
                  </div>
                  <small>
                    Equivalent to ₹{order.baseAmountInr.toFixed(0)} INR (1 {order.cryptoCoin} ≈ ₹
                    {Math.round(order.cryptoRateInr).toLocaleString('en-IN')}).
                  </small>
                </div>

                <div className="px-address-box">
                  <span className="section-kicker">DEPOSIT ADDRESS</span>
                  <div className="px-address-row">
                    <code>{order.cryptoAddress || 'Deposit wallet not yet configured on server'}</code>
                    {order.cryptoAddress && <CopyButton value={order.cryptoAddress} label="Copy address" />}
                  </div>
                </div>

                <div className="px-order-mini-summary">
                  <div><small>ORDER</small><b>{order.orderNo}</b></div>
                  <div><small>INVOICE</small><b>{order.invoiceNo}</b></div>
                  <div><small>{order.couponCode ? `COUPON (${order.couponCode})` : 'ITEMS'}</small><b>{order.couponCode ? `-₹${Number(order.discountInr || 0).toFixed(0)} · ${order.description}` : order.description}</b></div>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function CheckoutModal({
  order,
  onClose,
  onOrderUpdated,
  onOpenAccount,
  onTrackOrder,
}: {
  order: OrderCheckoutPayload | null;
  onClose: () => void;
  onOrderUpdated?: (next: OrderCheckoutPayload) => void;
  onOpenAccount?: () => void;
  onTrackOrder?: (orderNo: string) => void;
}) {
  if (!order) return null;
  return (
    <div className="px-modal-backdrop" onClick={onClose}>
      <div className="px-modal-shell" role="dialog" aria-modal="true" aria-label={`Checkout ${order.orderNo}`} onClick={(e) => e.stopPropagation()}>
        <PaymentExperience
          initialOrder={order}
          onOrderUpdated={onOrderUpdated}
          onClose={onClose}
          onOpenAccount={onOpenAccount}
          onTrackOrder={onTrackOrder}
        />
      </div>
    </div>
  );
}

export function PaymentLinkPage({
  orderNo,
  onBackHome,
  onOpenAccount,
  onTrackOrder,
}: {
  orderNo: string;
  onBackHome: () => void;
  onOpenAccount: () => void;
  onTrackOrder: (orderNo: string) => void;
}) {
  const [order, setOrder] = useState<OrderCheckoutPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    fetch(`/api/payment-links/${encodeURIComponent(orderNo)}`, { credentials: 'same-origin' })
      .then(async (resp) => {
        const data = (await resp.json()) as OrderCheckoutPayload & { error?: string };
        if (!resp.ok) throw new Error(data.error || 'Payment link not found.');
        if (active) setOrder(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load payment link.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderNo]);

  return (
    <section className="px-standalone-page page-width">
      <div className="px-standalone-topbar">
        <button type="button" className="back-link" onClick={onBackHome}>
          <ArrowRight className="back-arrow" style={{ transform: 'rotate(180deg)' }} /> Back to Purrlix
        </button>
        <span className="px-secure-chip"><ShieldCheck size={14} /> Encrypted Checkout Session</span>
      </div>
      {loading && <div className="client-loading"><i /> Loading payment invoice {orderNo}…</div>}
      {error && (
        <div className="px-error-panel">
          <h2>Payment link unavailable</h2>
          <p>{error}</p>
          <button type="button" className="button button-fire" onClick={onBackHome}>
            Browse hosting plans <ArrowRight size={15} />
          </button>
        </div>
      )}
      {order && (
        <PaymentExperience
          initialOrder={order}
          onOrderUpdated={setOrder}
          onOpenAccount={onOpenAccount}
          onTrackOrder={onTrackOrder}
          isStandalone
        />
      )}
    </section>
  );
}

export function TrackOrderPage({
  initialOrderNo = '',
  onResumePayment,
  onBrowsePlans,
}: {
  initialOrderNo?: string;
  onResumePayment: (orderNo: string) => void;
  onBrowsePlans: () => void;
}) {
  const [query, setQuery] = useState(initialOrderNo);
  const [order, setOrder] = useState<OrderCheckoutPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const lookup = async (targetId: string) => {
    const clean = targetId.trim().toUpperCase();
    if (!clean) {
      setError('Enter your Order ID (for example, PX-482910).');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const resp = await fetch(`/api/orders/${encodeURIComponent(clean)}/status`, {
        credentials: 'same-origin',
      });
      const data = (await resp.json()) as OrderCheckoutPayload & { error?: string };
      if (!resp.ok) throw new Error(data.error || 'Order not found.');
      setOrder(data);
    } catch (err) {
      setOrder(null);
      setError(err instanceof Error ? err.message : 'Unable to find that order.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrderNo) {
      setQuery(initialOrderNo);
      void lookup(initialOrderNo);
    }
  }, [initialOrderNo]);

  // Auto-refresh while pending or provisioning
  useEffect(() => {
    if (!order || (order.status !== 'PENDING_PAYMENT' && order.status !== 'PROVISIONING' && order.status !== 'PAYMENT_CONFIRMED')) {
      return;
    }
    const timer = window.setInterval(() => {
      void fetch(`/api/orders/${encodeURIComponent(order.orderNo)}/status`, { credentials: 'same-origin' })
        .then((r) => (r.ok ? r.json() : null))
        .then((fresh: OrderCheckoutPayload | null) => {
          if (fresh) setOrder(fresh);
        })
        .catch(() => {});
    }, 4500);
    return () => window.clearInterval(timer);
  }, [order?.orderNo, order?.status]);

  const stage =
    order?.status === 'ACTIVE'
      ? 4
      : order?.status === 'PROVISIONING'
        ? 3
        : order?.status === 'PAYMENT_CONFIRMED'
          ? 2
          : 1;

  return (
    <section className="px-track-page page-width">
      <div className="service-hero px-track-hero">
        <div className="eyebrow"><span className="pulse" /> PURRLIX <span className="eyebrow-divider">/</span> ORDER STATUS</div>
        <h1>Order &amp; <span className="fire-text">payment status.</span></h1>
        <p>Enter your Order ID to inspect payment status and invoice records.</p>
      </div>

      <form
        className="px-track-search"
        onSubmit={(e) => {
          e.preventDefault();
          void lookup(query);
        }}
      >
        <label>
          <Search size={17} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Enter Order ID (e.g. PX-123456)"
            aria-label="Order ID"
          />
        </label>
        <button type="submit" className="button button-fire button-large" disabled={loading}>
          {loading ? 'Checking…' : 'Track order'} <ArrowRight size={16} />
        </button>
      </form>

      {error && <p className="auth-error px-track-error">{error}</p>}

      {order ? (
        <article className="client-card px-track-result">
          <div className="client-card-head">
            <div>
              <span className="section-kicker">
                {order.orderNo} · {order.invoiceNo} · {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(order.createdAt))}
              </span>
              <h3>{order.description}</h3>
              <small className="px-track-customer">Customer: {order.customerName} ({order.customerEmailMasked})</small>
            </div>
            <span className={`client-status ${order.status === 'ACTIVE' ? 'good' : order.status === 'EXPIRED' ? 'bad' : 'waiting'}`}>
              <i />{order.status.replace(/_/g, ' ')}
            </span>
          </div>

          <div className="order-progress px-order-progress">
            {['Order placed', 'Payment confirmed', 'Server provisioning', 'Active & ready'].map((label, idx) => (
              <div key={label} className={idx < stage ? 'done' : ''}>
                <i>{idx < stage ? <Check size={12} /> : idx + 1}</i>
                <span>{label}</span>
              </div>
            ))}
          </div>

          <div className="px-track-facts">
            <div><small>PAYMENT METHOD</small><b>{order.paymentMethod === 'COUPON' ? '100% Coupon' : order.paymentMethod === 'CRYPTO' ? `Crypto (${order.cryptoCoin})` : 'UPI (INR)'}</b></div>
            <div><small>EXACT AMOUNT</small><b>{order.paymentMethod === 'CRYPTO' && order.cryptoAmount ? `${order.cryptoAmount} ${order.cryptoCoin} (₹${order.baseAmountInr})` : `₹${order.exactAmountInr.toFixed(2)}`}</b></div>
            <div><small>REFERENCE</small><b>{order.paymentRef || 'Awaiting payment'}</b></div>
          </div>

          {order.status === 'PENDING_PAYMENT' && (
            <div className="px-track-actions">
              <button type="button" className="button button-fire" onClick={() => onResumePayment(order.orderNo)}>
                Complete payment now <ArrowRight size={15} />
              </button>
            </div>
          )}

          {order.servers.length > 0 && (
            <div className="px-track-servers">
              <span className="section-kicker">SERVICES IN THIS ORDER</span>
              {order.servers.map((srv) => (
                <div key={srv.id} className="px-track-server-row">
                  <div>
                    <b>{srv.name}</b>
                    <small>{srv.location} · {srv.ram} · {srv.cpu} · {srv.storage}</small>
                  </div>
                  <span className={`client-status ${srv.status === 'Active' ? 'good' : 'waiting'}`}><i />{srv.status}</span>
                </div>
              ))}
            </div>
          )}
        </article>
      ) : (
        <div className="px-track-hint-card">
          <Activity size={22} />
          <div>
            <h3>Real-time order updates</h3>
            <p>Payments confirm automatically within 1–3 minutes. You can also bookmark your shareable payment link to check activation anytime.</p>
          </div>
          <button type="button" className="button button-outline" onClick={onBrowsePlans}>
            Browse plans <ArrowRight size={14} />
          </button>
        </div>
      )}
    </section>
  );
}

type AdminOrderRecord = {
  id: number;
  orderNo: string;
  invoiceNo: string;
  customerName: string;
  customerEmail: string;
  discordUsername: string;
  description: string;
  baseAmountInr: number;
  couponCode?: string;
  discountInr?: number;
  exactAmountInr: number;
  paiseTag: number;
  paymentMethod: string;
  cryptoCoin: string;
  cryptoAmount: string;
  status: string;
  paymentRef: string;
  verifiedBy: string;
  isCustom: boolean;
  payLink: string;
  expiresAt: string;
  paidAt: string;
  createdAt: string;
  servers: Array<{
    id: number;
    service: string;
    name: string;
    plan: string;
    location: string;
    ram: string;
    cpu: string;
    storage: string;
    address: string;
    node_name: string;
    panel_url: string;
    panel_username: string;
    credentials_note: string;
    status: string;
  }>;
};

export type FreeClaimRecord = {
  id: number;
  discordId: string;
  discordUsername: string;
  discordAvatar: string;
  email: string;
  runtime: string;
  serverName: string;
  orderNo: string;
  orderStatus: string;
  serverAddress: string;
  serverNode: string;
  panelUrl: string;
  panelUsername: string;
  serverStatus: string;
  isBlacklisted?: boolean;
  blacklistReason?: string;
  joinedGuild: boolean;
  feedbackRating: number | null;
  feedbackMessage: string;
  feedbackSource: string;
  createdAt: string;
};

export type FeedbackRecord = {
  id: number;
  discordId: string;
  discordUsername: string;
  discordAvatar: string;
  authorName: string;
  rating: number;
  message: string;
  service: string;
  runtime: string;
  source: string;
  createdAt: string;
};

export function AdminQueuePage({
  isSignedIn,
  onRequireLogin,
  onOpenPayLink,
  embedded = false,
}: {
  isSignedIn: boolean;
  onRequireLogin: () => void;
  onOpenPayLink: (orderNo: string) => void;
  embedded?: boolean;
}) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [isAllowed, setIsAllowed] = useState(true);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const [authError, setAuthError] = useState('');
  const [orders, setOrders] = useState<AdminOrderRecord[]>([]);
  const [filter, setFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [busyOrder, setBusyOrder] = useState('');
  const [banner, setBanner] = useState('');
  const [editingServer, setEditingServer] = useState<AdminOrderRecord['servers'][number] | null>(null);
  const [customForm, setCustomForm] = useState({
    customerName: '',
    customerEmail: '',
    service: 'Cloud VPS',
    description: '',
    amountInr: '700',
    paymentMethod: 'UPI' as 'UPI' | 'CRYPTO',
    cryptoCoin: 'LTC' as CryptoCoin,
    expiryMinutes: '60',
  });
  const [createdCustomLink, setCreatedCustomLink] = useState('');
  const [coupons, setCoupons] = useState<Array<{
    id: number;
    code: string;
    discountType: 'PERCENT' | 'FLAT_INR';
    discountValue: number;
    appliesTo: 'ALL' | 'BOTS' | 'MINECRAFT' | 'VPS';
    targetPlan: string;
    targetPlanLabel: string;
    minOrderInr: number;
    maxDiscountInr: number;
    maxUses: number;
    usedCount: number;
    isActive: boolean;
    isExpired: boolean;
    exhausted: boolean;
    expiresAt: string;
    createdAt: string;
  }>>([]);
  const [couponPlans, setCouponPlans] = useState<Array<{
    planKey: string;
    scope: 'BOTS' | 'MINECRAFT' | 'VPS';
    service: string;
    title: string;
    label: string;
    priceInr: number;
    ram: string;
    cpu: string;
    storage: string;
  }>>([]);
  const [couponForm, setCouponForm] = useState({
    code: '',
    discountType: 'PERCENT' as 'PERCENT' | 'FLAT_INR',
    discountValue: '20',
    appliesTo: 'ALL' as 'ALL' | 'BOTS' | 'MINECRAFT' | 'VPS',
    targetPlan: '',
    minOrderInr: '0',
    maxDiscountInr: '0',
    maxUses: '0',
    expiryDays: '30',
  });
  const [couponBusy, setCouponBusy] = useState(false);
  const [lastCreatedCoupon, setLastCreatedCoupon] = useState('');
  const [freeClaims, setFreeClaims] = useState<FreeClaimRecord[]>([]);
  const [adminFeedbacks, setAdminFeedbacks] = useState<FeedbackRecord[]>([]);
  const [freeClaimsSearch, setFreeClaimsSearch] = useState('');
  const [confirmBlacklistId, setConfirmBlacklistId] = useState<number | null>(null);
  const [blacklistingId, setBlacklistingId] = useState<number | null>(null);

  const loadFreeClaims = async () => {
    try {
      const resp = await fetch('/api/admin/free-claims', { credentials: 'same-origin', headers: purrlixAuthHeaders() });
      if (!resp.ok) return;
      const data = (await resp.json()) as { claims?: FreeClaimRecord[]; feedbacks?: FeedbackRecord[] };
      setFreeClaims(data.claims || []);
      setAdminFeedbacks(data.feedbacks || []);
    } catch {
      // Ignore transient error
    }
  };

  const loadCoupons = async () => {
    try {
      const resp = await fetch('/api/admin/coupons', { credentials: 'same-origin', headers: purrlixAuthHeaders() });
      if (!resp.ok) return;
      const data = (await resp.json()) as { coupons?: typeof coupons; plans?: typeof couponPlans };
      setCoupons(data.coupons || []);
      if (data.plans) setCouponPlans(data.plans);
    } catch {
      // Ignore transient error
    }
  };

  const loadStatus = async () => {
    if (!isSignedIn) {
      setStatusLoading(false);
      return;
    }
    setStatusLoading(true);
    try {
      const resp = await fetch('/api/admin/status', { credentials: 'same-origin', headers: purrlixAuthHeaders() });
      const data = (await resp.json()) as { isAllowed?: boolean; isUnlocked: boolean; needsSetup: boolean };
      setIsAllowed(data.isAllowed !== false);
      setIsUnlocked(Boolean(data.isUnlocked));
      setNeedsSetup(Boolean(data.needsSetup));
      if (data.isAllowed !== false && data.isUnlocked) {
        void loadOrders();
        void loadCoupons();
        void loadFreeClaims();
      }
    } catch {
      setAuthError('Could not check admin status.');
    } finally {
      setStatusLoading(false);
    }
  };

  const loadOrders = async () => {
    try {
      const resp = await fetch('/api/admin/orders', { credentials: 'same-origin', headers: purrlixAuthHeaders() });
      if (!resp.ok) return;
      const data = (await resp.json()) as { orders: AdminOrderRecord[] };
      setOrders(data.orders || []);
    } catch {
      // Ignore transient error
    }
  };

  useEffect(() => {
    void loadStatus();
  }, [isSignedIn]);

  const handleUnlockOrSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      const endpoint = needsSetup ? '/api/admin/setup' : '/api/admin/unlock';
      const body = needsSetup ? { passcode: tokenInput } : { token: tokenInput };
      const resp = await fetch(endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: purrlixAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(body),
      });
      const data = (await resp.json()) as { ok?: boolean; error?: string };
      if (!resp.ok) throw new Error(data.error || 'Verification failed.');
      setTokenInput('');
      setIsUnlocked(true);
      setNeedsSetup(false);
      void loadOrders();
      void loadCoupons();
      void loadFreeClaims();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to unlock Admin Queue.');
    }
  };

  const approveOrder = async (orderNo: string) => {
    setBusyOrder(orderNo);
    setBanner('');
    try {
      const resp = await fetch(`/api/admin/orders/${encodeURIComponent(orderNo)}/approve`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: purrlixAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({}),
      });
      const data = (await resp.json()) as { order?: OrderCheckoutPayload; error?: string };
      if (!resp.ok) throw new Error(data.error || 'Approval failed.');
      const nextStatus = data.order?.status || '';
      setBanner(
        nextStatus === 'ACTIVE'
          ? `Order ${orderNo} approved, invoice unlocked, and Bot server auto-created.`
          : `Order ${orderNo} approved & invoice unlocked — queued for manual server credentials.`,
      );
      void loadOrders();
    } catch (err) {
      setBanner(err instanceof Error ? err.message : 'Could not approve order.');
    } finally {
      setBusyOrder('');
    }
  };

  const randomizeCouponCode = () => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let suffix = '';
    for (let i = 0; i < 6; i += 1) {
      suffix += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    setCouponForm((prev) => ({ ...prev, code: `PURR-${suffix}` }));
  };

  const createCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner('');
    setLastCreatedCoupon('');
    setCouponBusy(true);
    try {
      const resp = await fetch('/api/admin/coupons', {
        method: 'POST',
        credentials: 'same-origin',
        headers: purrlixAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          code: couponForm.code.trim(),
          discountType: couponForm.discountType,
          discountValue: Number(couponForm.discountValue),
          appliesTo: couponForm.appliesTo,
          targetPlan: couponForm.targetPlan || undefined,
          minOrderInr: Number(couponForm.minOrderInr) || 0,
          maxDiscountInr: Number(couponForm.maxDiscountInr) || 0,
          maxUses: Number(couponForm.maxUses) || 0,
          expiryDays: Number(couponForm.expiryDays) || 0,
        }),
      });
      const data = (await resp.json()) as { coupon?: (typeof coupons)[number]; error?: string };
      if (!resp.ok || !data.coupon) throw new Error(data.error || 'Could not generate coupon.');
      setLastCreatedCoupon(data.coupon.code);
      setCouponForm((prev) => ({ ...prev, code: '' }));
      setBanner(
        `Generated coupon ${data.coupon.code} (${data.coupon.discountType === 'FLAT_INR' ? `₹${data.coupon.discountValue} OFF` : `${data.coupon.discountValue}% OFF`}${data.coupon.targetPlanLabel ? ` · ${data.coupon.targetPlanLabel}` : ''}).`,
      );
      void loadCoupons();
    } catch (err) {
      setBanner(err instanceof Error ? err.message : 'Failed to generate coupon.');
    } finally {
      setCouponBusy(false);
    }
  };

  const toggleCoupon = async (couponId: number, currentActive: boolean) => {
    setBanner('');
    try {
      const resp = await fetch(`/api/admin/coupons/${couponId}`, {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: purrlixAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ isActive: !currentActive }),
      });
      const data = (await resp.json()) as { coupon?: (typeof coupons)[number]; error?: string };
      if (!resp.ok || !data.coupon) throw new Error(data.error || 'Could not update coupon.');
      setCoupons((prev) => prev.map((c) => (c.id === couponId ? data.coupon! : c)));
    } catch (err) {
      setBanner(err instanceof Error ? err.message : 'Could not toggle coupon.');
    }
  };

  const deleteCoupon = async (couponId: number, code: string) => {
    setBanner('');
    try {
      const resp = await fetch(`/api/admin/coupons/${couponId}`, {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: purrlixAuthHeaders(),
      });
      const data = (await resp.json()) as { ok?: boolean; error?: string };
      if (!resp.ok) throw new Error(data.error || 'Could not delete coupon.');
      setCoupons((prev) => prev.filter((c) => c.id !== couponId));
      setBanner(`Deleted coupon ${code}.`);
    } catch (err) {
      setBanner(err instanceof Error ? err.message : 'Could not delete coupon.');
    }
  };

  const deleteFeedback = async (feedbackId: number) => {
    setBanner('');
    try {
      const resp = await fetch(`/api/admin/feedback/${feedbackId}`, {
        method: 'DELETE',
        credentials: 'same-origin',
        headers: purrlixAuthHeaders(),
      });
      const data = (await resp.json()) as { ok?: boolean; error?: string };
      if (!resp.ok) throw new Error(data.error || 'Could not delete feedback.');
      setAdminFeedbacks((prev) => prev.filter((f) => f.id !== feedbackId));
      setBanner('Feedback entry removed.');
    } catch (err) {
      setBanner(err instanceof Error ? err.message : 'Could not remove feedback.');
    }
  };

  const blacklistFreeClaim = async (claim: FreeClaimRecord) => {
    setBanner('');
    setBlacklistingId(claim.id);
    try {
      const resp = await fetch(`/api/admin/free-claims/${claim.id}/blacklist`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: purrlixAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ reason: 'Violated Purrlix Bot Hosting Rules' }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        deletedServersCount?: number;
        discordRoleAssigned?: boolean;
        error?: string;
      };
      if (!resp.ok) throw new Error(data.error || 'Failed to blacklist creator.');
      setConfirmBlacklistId(null);
      setBanner(
        `Blacklisted ${claim.discordUsername}: deleted ${data.deletedServersCount || 0} server(s) on Free Panel${data.discordRoleAssigned ? ' & added Discord Blacklist role' : ''}.`,
      );
      void loadFreeClaims();
    } catch (err) {
      setBanner(err instanceof Error ? err.message : 'Could not enforce blacklist.');
    } finally {
      setBlacklistingId(null);
    }
  };

  const createCustomLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setBanner('');
    setCreatedCustomLink('');
    try {
      const resp = await fetch('/api/admin/orders/custom-link', {
        method: 'POST',
        credentials: 'same-origin',
        headers: purrlixAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          ...customForm,
          amountInr: Number(customForm.amountInr),
          expiryMinutes: Number(customForm.expiryMinutes),
        }),
      });
      const data = (await resp.json()) as OrderCheckoutPayload & { error?: string };
      if (!resp.ok) throw new Error(data.error || 'Could not create payment link.');
      const fullLink = `${window.location.origin}${data.payLink}`;
      setCreatedCustomLink(fullLink);
      setBanner(`Created shareable payment link for ${data.orderNo} (₹${data.exactAmountInr.toFixed(2)}).`);
      void loadOrders();
    } catch (err) {
      setBanner(err instanceof Error ? err.message : 'Failed to create custom link.');
    }
  };

  const saveServerCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingServer) return;
    try {
      const resp = await fetch(`/api/admin/servers/${editingServer.id}/credentials`, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: purrlixAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          address: editingServer.address,
          nodeName: editingServer.node_name,
          panelUrl: editingServer.panel_url,
          panelUsername: editingServer.panel_username,
          credentialsNote: editingServer.credentials_note,
          status: editingServer.status,
        }),
      });
      const data = (await resp.json()) as { error?: string };
      if (!resp.ok) throw new Error(data.error || 'Failed to update credentials.');
      setBanner(`Updated server credentials for ${editingServer.name}.`);
      setEditingServer(null);
      void loadOrders();
    } catch (err) {
      setBanner(err instanceof Error ? err.message : 'Could not save server credentials.');
    }
  };

  if (!isSignedIn) {
    return (
      <section className="auth-page page-width">
        <div className="auth-card">
          <span className="section-kicker">ADMIN QUEUE</span>
          <h1>Sign in required.</h1>
          <p>Sign in to your Purrlix session first, then verify your Admin Token to manage orders and provisioning.</p>
          <button type="button" className="button button-fire auth-submit" style={{ marginTop: 20 }} onClick={onRequireLogin}>
            Sign in to continue <ArrowRight size={15} />
          </button>
        </div>
      </section>
    );
  }

  if (statusLoading) {
    return <section className="page-width" style={{ padding: '80px 0' }}><div className="client-loading"><i /> Verifying admin session…</div></section>;
  }

  if (!isAllowed) {
    return (
      <section className="auth-page page-width">
        <div className="auth-card">
          <div className="account-mark"><Lock size={22} /></div>
          <span className="section-kicker">RESTRICTED ADMIN QUEUE</span>
          <h1>Admin Gmail required.</h1>
          <p>Admin Queue access is locked to the authorized Purrlix admin Gmail account.</p>
          <button type="button" className="button button-outline auth-submit" style={{ marginTop: 18 }} onClick={onRequireLogin}>
            Switch account <ArrowRight size={15} />
          </button>
        </div>
      </section>
    );
  }

  if (!isUnlocked) {
    return (
      <section className="auth-page page-width">
        <div className="auth-card">
          <div className="account-mark"><Lock size={22} /></div>
          <span className="section-kicker">PROTECTED ADMIN QUEUE</span>
          <h1>{needsSetup ? 'Set admin passcode.' : 'Verify admin token.'}</h1>
          <p>
            {needsSetup
              ? 'First-run setup: create an admin passcode (at least 10 characters) to lock this queue, or set ADMIN_TOKEN in your server environment.'
              : 'Enter the server ADMIN_TOKEN (or your claimed admin passcode) to inspect orders, create payment links, and manage provisioning.'}
          </p>
          <form className="auth-form" onSubmit={handleUnlockOrSetup}>
            <label>
              {needsSetup ? 'Create admin passcode' : 'Admin token'}
              <input
                type="password"
                required
                minLength={needsSetup ? 10 : 1}
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder={needsSetup ? 'Minimum 10 characters' : 'Enter ADMIN_TOKEN'}
              />
            </label>
            {authError && <p className="auth-error">{authError}</p>}
            <button type="submit" className="button button-fire auth-submit">
              <KeyRound size={15} /> {needsSetup ? 'Save & Unlock Admin Queue' : 'Unlock Admin Queue'}
            </button>
          </form>
        </div>
      </section>
    );
  }

  const filtered = orders.filter((o) => {
    const matchesFilter = filter === 'ALL' || o.status === filter;
    const matchesSearch = `${o.orderNo} ${o.invoiceNo} ${o.customerName} ${o.customerEmail} ${o.description}`
      .toLowerCase()
      .includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  return (
    <section className={embedded ? 'px-admin-page px-admin-embedded' : 'px-admin-page page-width'}>
      <div className="client-heading">
        <div>
          <span className="section-kicker">PURRLIX OPERATIONS · ADMIN QUEUE</span>
          <h1>Orders, payment links &amp; provisioning.</h1>
          <p>Monitor incoming UPI &amp; crypto orders, generate shareable checkout links, and update server credentials.</p>
        </div>
        <button type="button" className="button button-outline" onClick={() => { void loadOrders(); void loadCoupons(); void loadFreeClaims(); }}>
          <RefreshCw size={14} /> Refresh queue
        </button>
      </div>

      {banner && (
        <div className="client-alert success">
          <CheckCircle2 size={16} />
          <span>{banner}</span>
          <button type="button" onClick={() => setBanner('')}><X size={14} /></button>
        </div>
      )}

      <div className="px-admin-grid">
        <form className="client-card px-custom-link-form" onSubmit={createCustomLink}>
          <div className="client-card-head">
            <div>
              <span className="section-kicker">CUSTOM INVOICE</span>
              <h3>Create shareable /?pay=... link</h3>
            </div>
            <Link2 size={18} />
          </div>
          <div className="px-form-two">
            <label>Customer name<input required value={customForm.customerName} onChange={(e) => setCustomForm({ ...customForm, customerName: e.target.value })} placeholder="Alex Rivera" /></label>
            <label>Customer email<input required type="email" value={customForm.customerEmail} onChange={(e) => setCustomForm({ ...customForm, customerEmail: e.target.value })} placeholder="alex@example.com" /></label>
          </div>
          <div className="px-form-two">
            <label>Service<input required value={customForm.service} onChange={(e) => setCustomForm({ ...customForm, service: e.target.value })} /></label>
            <label>Base INR amount<input required type="number" min={1} max={500000} value={customForm.amountInr} onChange={(e) => setCustomForm({ ...customForm, amountInr: e.target.value })} /></label>
          </div>
          <label>Plan / custom description<input required value={customForm.description} onChange={(e) => setCustomForm({ ...customForm, description: e.target.value })} placeholder="Custom Dedicated Node · 32 GB RAM" /></label>
          <div className="px-form-two">
            <label>Payment method
              <select value={customForm.paymentMethod} onChange={(e) => setCustomForm({ ...customForm, paymentMethod: e.target.value as 'UPI' | 'CRYPTO' })}>
                <option value="UPI">UPI (Unique Paise)</option>
                <option value="CRYPTO">Crypto</option>
              </select>
            </label>
            <label>Expiry (minutes)<input type="number" min={5} max={10080} value={customForm.expiryMinutes} onChange={(e) => setCustomForm({ ...customForm, expiryMinutes: e.target.value })} /></label>
          </div>
          {customForm.paymentMethod === 'CRYPTO' && (
            <label>Coin
              <select value={customForm.cryptoCoin} onChange={(e) => setCustomForm({ ...customForm, cryptoCoin: e.target.value as CryptoCoin })}>
                {SUPPORTED_CRYPTO_COINS.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </label>
          )}
          <button type="submit" className="button button-fire"><Plus size={14} /> Generate payment link</button>
          {createdCustomLink && (
            <div className="px-created-link">
              <code>{createdCustomLink}</code>
              <CopyButton value={createdCustomLink} label="Copy link" />
            </div>
          )}
        </form>

        <div className="client-card px-admin-stats">
          <span className="section-kicker">QUEUE SNAPSHOT</span>
          <h3>Live totals</h3>
          <div className="px-admin-kpi-grid">
            <div><small>PENDING PAY</small><strong>{orders.filter((o) => o.status === 'PENDING_PAYMENT').length}</strong></div>
            <div><small>MANUAL QUEUE</small><strong>{orders.filter((o) => o.status === 'PROVISIONING').length}</strong></div>
            <div><small>ACTIVE</small><strong>{orders.filter((o) => o.status === 'ACTIVE').length}</strong></div>
            <div><small>COUPONS LIVE</small><strong>{coupons.filter((c) => c.isActive && !c.isExpired && !c.exhausted).length}</strong></div>
          </div>
          <p className="client-muted">
            Automatic UPI &amp; crypto verifiers protect against duplicate transaction references and unlock invoices immediately. Bot Hosting auto-creates on payment; Minecraft &amp; Cloud VPS queue here for manual setup.
          </p>
        </div>
      </div>

      <div className="px-admin-grid px-coupon-admin-grid">
        <form className="client-card px-custom-link-form" onSubmit={createCoupon}>
          <div className="client-card-head">
            <div>
              <span className="section-kicker">PROMO &amp; DISCOUNT ENGINE</span>
              <h3>Coupon Generator</h3>
            </div>
            <Tag size={18} />
          </div>
          <label>Coupon code (leave blank to auto-generate)
            <div className="px-coupon-code-input-row">
              <input
                value={couponForm.code}
                maxLength={24}
                onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24) })}
                placeholder="e.g. PURR-LAUNCH20 (or blank)"
              />
              <button type="button" className="button button-outline px-otp-send-btn" onClick={randomizeCouponCode}>
                <Shuffle size={14} /> Random
              </button>
            </div>
          </label>
          <label>Make coupon for specific plan (auto-selects exact plan price)
            <select
              value={couponForm.targetPlan}
              onChange={(e) => {
                const chosenKey = e.target.value;
                const chosen = couponPlans.find((p) => p.planKey === chosenKey);
                if (!chosen) {
                  setCouponForm((prev) => ({ ...prev, targetPlan: '' }));
                  return;
                }
                setCouponForm((prev) => ({
                  ...prev,
                  targetPlan: chosen.planKey,
                  appliesTo: chosen.scope,
                  discountType: 'FLAT_INR',
                  discountValue: String(chosen.priceInr),
                  minOrderInr: '0',
                }));
              }}
            >
              <option value="">Any plan in selected scope (general coupon)</option>
              {(['BOTS', 'MINECRAFT', 'VPS'] as const).map((scopeKey) => {
                const group = couponPlans.filter((p) => p.scope === scopeKey);
                if (!group.length) return null;
                const groupLabel = scopeKey === 'BOTS' ? 'Bot Hosting' : scopeKey === 'MINECRAFT' ? 'Minecraft Hosting' : 'Cloud VPS';
                return (
                  <optgroup key={scopeKey} label={groupLabel}>
                    {group.map((p) => (
                      <option key={p.planKey} value={p.planKey}>
                        {p.label} — ₹{p.priceInr}/mo ({p.ram} · {p.storage})
                      </option>
                    ))}
                  </optgroup>
                );
              })}
            </select>
          </label>
          {(() => {
            const selectedPlan = couponPlans.find((p) => p.planKey === couponForm.targetPlan);
            if (!selectedPlan) return null;
            return (
              <div className="px-plan-price-bar">
                <span>
                  <b>{selectedPlan.label}</b> costs <strong>₹{selectedPlan.priceInr}</strong>
                </span>
                <div className="px-plan-price-pills">
                  <button
                    type="button"
                    className="button button-outline px-coupon-mini-btn"
                    onClick={() => setCouponForm((prev) => ({ ...prev, discountType: 'FLAT_INR', discountValue: String(selectedPlan.priceInr) }))}
                  >
                    Free (₹{selectedPlan.priceInr} off)
                  </button>
                  <button
                    type="button"
                    className="button button-outline px-coupon-mini-btn"
                    onClick={() => setCouponForm((prev) => ({ ...prev, discountType: 'FLAT_INR', discountValue: String(Math.max(1, Math.round(selectedPlan.priceInr / 2))) }))}
                  >
                    50% (₹{Math.max(1, Math.round(selectedPlan.priceInr / 2))} off)
                  </button>
                </div>
              </div>
            );
          })()}
          <div className="px-form-two">
            <label>Discount type
              <select
                value={couponForm.discountType}
                onChange={(e) => setCouponForm({ ...couponForm, discountType: e.target.value as 'PERCENT' | 'FLAT_INR' })}
              >
                <option value="PERCENT">Percentage (% OFF)</option>
                <option value="FLAT_INR">Flat INR (₹ OFF)</option>
              </select>
            </label>
            <label>{couponForm.discountType === 'PERCENT' ? 'Discount (%)' : 'Discount (₹ INR)'}
              <input
                type="number"
                required
                min={1}
                max={couponForm.discountType === 'PERCENT' ? 100 : 100000}
                value={couponForm.discountValue}
                onChange={(e) => setCouponForm({ ...couponForm, discountValue: e.target.value })}
              />
            </label>
          </div>
          <div className="px-form-two">
            <label>Applies to
              <select
                disabled={Boolean(couponForm.targetPlan)}
                value={couponForm.appliesTo}
                onChange={(e) => setCouponForm({ ...couponForm, appliesTo: e.target.value as 'ALL' | 'BOTS' | 'MINECRAFT' | 'VPS' })}
              >
                <option value="ALL">All Hosting Plans</option>
                <option value="BOTS">Bot Hosting Only</option>
                <option value="MINECRAFT">Minecraft Hosting Only</option>
                <option value="VPS">Cloud VPS Only</option>
              </select>
            </label>
            <label>Max redemptions (0 = unlimited)
              <input
                type="number"
                min={0}
                max={100000}
                value={couponForm.maxUses}
                onChange={(e) => setCouponForm({ ...couponForm, maxUses: e.target.value })}
              />
            </label>
          </div>
          <div className="px-form-two">
            <label>Min order ₹ (0 = none)
              <input
                type="number"
                min={0}
                max={500000}
                value={couponForm.minOrderInr}
                onChange={(e) => setCouponForm({ ...couponForm, minOrderInr: e.target.value })}
              />
            </label>
            {couponForm.discountType === 'PERCENT' ? (
              <label>Max discount cap ₹ (0 = no cap)
                <input
                  type="number"
                  min={0}
                  max={500000}
                  value={couponForm.maxDiscountInr}
                  onChange={(e) => setCouponForm({ ...couponForm, maxDiscountInr: e.target.value })}
                />
              </label>
            ) : (
              <label>Expires in days (0 = never)
                <input
                  type="number"
                  min={0}
                  max={3650}
                  value={couponForm.expiryDays}
                  onChange={(e) => setCouponForm({ ...couponForm, expiryDays: e.target.value })}
                />
              </label>
            )}
          </div>
          {couponForm.discountType === 'PERCENT' && (
            <label>Expires in days (0 = never)
              <input
                type="number"
                min={0}
                max={3650}
                value={couponForm.expiryDays}
                onChange={(e) => setCouponForm({ ...couponForm, expiryDays: e.target.value })}
              />
            </label>
          )}
          <button type="submit" className="button button-fire" disabled={couponBusy}>
            <Plus size={14} /> {couponBusy ? 'Generating…' : 'Generate Coupon Code'}
          </button>
          {lastCreatedCoupon && (
            <div className="px-created-link">
              <code>{lastCreatedCoupon}</code>
              <CopyButton value={lastCreatedCoupon} label="Copy code" />
            </div>
          )}
        </form>

        <div className="client-card px-coupon-list-card">
          <div className="client-card-head">
            <div>
              <span className="section-kicker">GENERATED COUPONS</span>
              <h3>Active &amp; archived codes ({coupons.length})</h3>
            </div>
            <button type="button" className="client-text-button" onClick={loadCoupons}>
              <RefreshCw size={13} /> Refresh
            </button>
          </div>
          {coupons.length === 0 ? (
            <p className="client-muted">No coupons created yet. Use the Coupon Generator to issue your first promo code.</p>
          ) : (
            <div className="px-coupon-list">
              {coupons.map((c) => {
                const statusLabel = c.isExpired ? 'EXPIRED' : c.exhausted ? 'MAXED' : c.isActive ? 'ACTIVE' : 'PAUSED';
                const statusClass = statusLabel === 'ACTIVE' ? 'good' : statusLabel === 'PAUSED' ? 'waiting' : 'bad';
                return (
                  <article key={c.id} className="px-coupon-item">
                    <div className="px-coupon-item-top">
                      <div>
                        <code>{c.code}</code>
                        <span className="px-coupon-offer">
                          {c.discountType === 'FLAT_INR' ? `₹${c.discountValue} OFF` : `${c.discountValue}% OFF`}
                        </span>
                      </div>
                      <span className={`client-status ${statusClass}`}><i />{statusLabel}</span>
                    </div>
                    <div className="px-coupon-item-meta">
                      <span>{c.targetPlanLabel ? 'Plan' : 'Scope'}: <b>{c.targetPlanLabel || c.appliesTo}</b></span>
                      <span>Used: <b>{c.usedCount}{c.maxUses > 0 ? ` / ${c.maxUses}` : ' / ∞'}</b></span>
                      {c.minOrderInr > 0 && <span>Min: <b>₹{c.minOrderInr}</b></span>}
                      {c.maxDiscountInr > 0 && <span>Cap: <b>₹{c.maxDiscountInr}</b></span>}
                      {c.expiresAt && <span>Exp: <b>{new Date(c.expiresAt).toLocaleDateString()}</b></span>}
                    </div>
                    <div className="px-coupon-item-actions">
                      <CopyButton value={c.code} label="Copy" />
                      <button
                        type="button"
                        className="button button-outline px-coupon-mini-btn"
                        onClick={() => void toggleCoupon(c.id, c.isActive)}
                      >
                        {c.isActive ? 'Pause' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        className="button button-outline px-coupon-mini-btn px-coupon-del-btn"
                        aria-label={`Delete coupon ${c.code}`}
                        onClick={() => void deleteCoupon(c.id, c.code)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="px-admin-grid px-coupon-admin-grid">
        <div className="client-card px-coupon-list-card">
          <div className="client-card-head">
            <div>
              <span className="section-kicker">FREE BOT SERVER CREATORS (1 PER DISCORD)</span>
              <h3>Discord Claims ({freeClaims.length})</h3>
            </div>
            <button type="button" className="client-text-button" onClick={loadFreeClaims}>
              <RefreshCw size={13} /> Refresh
            </button>
          </div>
          <label className="client-search">
            <Search />
            <input
              value={freeClaimsSearch}
              onChange={(e) => setFreeClaimsSearch(e.target.value)}
              placeholder="Search Discord username, ID, email, server name"
            />
          </label>
          {freeClaims.length === 0 ? (
            <p className="client-muted">No Discord Free Bot claims recorded yet.</p>
          ) : (
            <div className="px-coupon-list">
              {freeClaims
                .filter((c) =>
                  `${c.discordUsername} ${c.discordId} ${c.email} ${c.serverName} ${c.runtime} ${c.orderNo}`
                    .toLowerCase()
                    .includes(freeClaimsSearch.toLowerCase()),
                )
                .map((claim) => (
                  <article key={claim.id} className="px-coupon-item px-free-claim-admin-item">
                    <div className="px-coupon-item-top">
                      <div className="px-admin-claim-user">
                        {claim.discordAvatar ? (
                          <img className="px-admin-discord-avatar" src={claim.discordAvatar} alt="" />
                        ) : (
                          <span className="px-admin-discord-fallback"><Bot size={14} /></span>
                        )}
                        <div>
                          <strong>{claim.discordUsername}</strong>
                          <small className="px-admin-claim-sub">Discord ID: <code>{claim.discordId}</code> · {claim.email}</small>
                        </div>
                      </div>
                      <span className={`client-status ${claim.isBlacklisted ? 'bad' : claim.serverStatus === 'Active' ? 'good' : 'waiting'}`}>
                        <i />{claim.serverStatus}
                      </span>
                    </div>
                    <div className="px-coupon-item-meta">
                      <span>Server: <b>{claim.serverName}</b></span>
                      <span>Runtime: <b>{claim.runtime}</b></span>
                      <span>Order: <b>{claim.orderNo || '—'}</b></span>
                      {claim.serverAddress && <span>Address: <code>{claim.serverAddress}</code></span>}
                      {claim.panelUsername && <span>Panel ID: <b>{claim.panelUsername}</b></span>}
                      <span>
                        <UserCheck size={12} style={{ verticalAlign: '-2px', marginRight: 3 }} />
                        Guild Join: <b>{claim.joinedGuild ? 'Verified' : 'Pending'}</b>
                      </span>
                    </div>
                    {claim.feedbackMessage && (
                      <div className="px-admin-claim-feedback">
                        <span>★ {claim.feedbackRating || 5}/5 ({claim.feedbackSource || 'site'}):</span> {claim.feedbackMessage}
                      </div>
                    )}
                    <div className="px-coupon-item-actions">
                      {claim.isBlacklisted ? (
                        <small className="px-admin-claim-sub">Blacklisted: {claim.blacklistReason || 'Violated Bot Hosting Rules'}</small>
                      ) : confirmBlacklistId === claim.id ? (
                        <>
                          <button
                            type="button"
                            className="button button-outline px-coupon-mini-btn px-coupon-del-btn"
                            disabled={blacklistingId === claim.id}
                            onClick={() => void blacklistFreeClaim(claim)}
                          >
                            <Trash2 size={12} /> {blacklistingId === claim.id ? 'Deleting & Blacklisting…' : 'Confirm Delete Server & Blacklist'}
                          </button>
                          <button
                            type="button"
                            className="button button-outline px-coupon-mini-btn"
                            onClick={() => setConfirmBlacklistId(null)}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="button button-outline px-coupon-mini-btn px-coupon-del-btn"
                          onClick={() => setConfirmBlacklistId(claim.id)}
                        >
                          <Lock size={12} /> Delete Server &amp; Blacklist
                        </button>
                      )}
                    </div>
                  </article>
                ))}
            </div>
          )}
        </div>

        <div className="client-card px-coupon-list-card">
          <div className="client-card-head">
            <div>
              <span className="section-kicker">VERIFIED #FEEDBACK STREAM</span>
              <h3>Community Feedback ({adminFeedbacks.length})</h3>
            </div>
            <MessageSquare size={18} />
          </div>
          {adminFeedbacks.length === 0 ? (
            <p className="client-muted">No feedback submitted on #feedback or synced from Discord yet.</p>
          ) : (
            <div className="px-coupon-list">
              {adminFeedbacks.map((fb) => (
                <article key={fb.id} className="px-coupon-item">
                  <div className="px-coupon-item-top">
                    <div className="px-admin-claim-user">
                      {fb.discordAvatar ? (
                        <img className="px-admin-discord-avatar" src={fb.discordAvatar} alt="" />
                      ) : (
                        <span className="px-admin-discord-fallback"><Star size={13} /></span>
                      )}
                      <div>
                        <strong>{fb.authorName}</strong>
                        <small className="px-admin-claim-sub">
                          {'★'.repeat(fb.rating)}{'☆'.repeat(Math.max(0, 5 - fb.rating))} · {fb.service}{fb.runtime ? ` (${fb.runtime})` : ''} · {fb.source}
                        </small>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="button button-outline px-coupon-mini-btn px-coupon-del-btn"
                      aria-label={`Remove feedback from ${fb.authorName}`}
                      onClick={() => void deleteFeedback(fb.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <p className="px-admin-feedback-body">{fb.message}</p>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="client-toolbar" style={{ marginTop: 22 }}>
        <div className="client-filter-pills">
          {['ALL', 'PENDING_PAYMENT', 'PROVISIONING', 'ACTIVE', 'EXPIRED'].map((st) => (
            <button key={st} type="button" className={filter === st ? 'selected' : ''} onClick={() => setFilter(st)}>
              {st.replace(/_/g, ' ')}
            </button>
          ))}
        </div>
        <label className="client-search">
          <Search />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search order, customer, email" />
        </label>
      </div>

      <div className="px-admin-orders">
        {filtered.map((ord) => (
          <article key={ord.id} className="client-card px-admin-order-card">
            <div className="px-admin-order-top">
              <div>
                <span className="section-kicker">{ord.orderNo} · {ord.invoiceNo} · {ord.paymentMethod === 'COUPON' ? '100% COUPON' : ord.paymentMethod === 'CRYPTO' ? `CRYPTO (${ord.cryptoCoin})` : 'UPI'}</span>
                <h3>{ord.description}</h3>
                <small>{ord.customerName} · {ord.customerEmail}{ord.discordUsername ? ` · Discord: ${ord.discordUsername}` : ''}</small>
              </div>
              <div className="px-admin-order-right">
                <strong>₹{ord.exactAmountInr.toFixed(2)}</strong>
                {ord.couponCode && Number(ord.discountInr || 0) > 0 && (
                  <small className="px-order-coupon-note">Coupon {ord.couponCode}: -₹{Number(ord.discountInr).toFixed(0)}</small>
                )}
                <span className={`client-status ${ord.status === 'ACTIVE' ? 'good' : ord.status === 'EXPIRED' ? 'bad' : 'waiting'}`}>
                  <i />{ord.status.replace(/_/g, ' ')}
                </span>
              </div>
            </div>

            <div className="px-admin-order-meta">
              <span>Ref: <code>{ord.paymentRef || '—'}</code></span>
              <span>Verified via: <b>{ord.verifiedBy || 'Awaiting'}</b></span>
              <span>Link: <button type="button" className="client-text-button" onClick={() => onOpenPayLink(ord.orderNo)}>{ord.payLink}</button></span>
            </div>

            <div className="px-admin-order-actions">
              <CopyButton value={`${window.location.origin}${ord.payLink}`} label="Copy pay link" />
              {(ord.status === 'PENDING_PAYMENT' || ord.status === 'EXPIRED') && (
                <button
                  type="button"
                  className="button button-fire"
                  disabled={busyOrder === ord.orderNo}
                  onClick={() => approveOrder(ord.orderNo)}
                >
                  <Sparkles size={14} /> {busyOrder === ord.orderNo ? 'Approving…' : 'Approve & Provision'}
                </button>
              )}
              {ord.servers.map((srv) => (
                <button key={srv.id} type="button" className="button button-outline" onClick={() => setEditingServer({ ...srv })}>
                  <Terminal size={14} /> Credentials: {srv.name}
                </button>
              ))}
            </div>
          </article>
        ))}
        {filtered.length === 0 && (
          <div className="client-card">
            <p className="client-muted">No matching orders in the queue.</p>
          </div>
        )}
      </div>

      {editingServer && (
        <div className="client-modal-backdrop" onClick={() => setEditingServer(null)}>
          <form className="client-modal" onSubmit={saveServerCredentials} onClick={(e) => e.stopPropagation()}>
            <div className="client-modal-head">
              <div>
                <span className="section-kicker">SERVER CREDENTIALS</span>
                <h2>{editingServer.name}</h2>
              </div>
              <button type="button" onClick={() => setEditingServer(null)}><X /></button>
            </div>
            <label className="client-modal-label">Connection IP / Host:Port
              <input value={editingServer.address} onChange={(e) => setEditingServer({ ...editingServer, address: e.target.value })} placeholder="in-bom-01.purrlix.node:25565" />
            </label>
            <label className="client-modal-label">Node Name
              <input value={editingServer.node_name} onChange={(e) => setEditingServer({ ...editingServer, node_name: e.target.value })} placeholder="in-bom-01.purrlix.node" />
            </label>
            <label className="client-modal-label">Panel URL
              <input type="url" value={editingServer.panel_url} onChange={(e) => setEditingServer({ ...editingServer, panel_url: e.target.value })} placeholder="https://panel.purrlix.online/" />
            </label>
            <label className="client-modal-label">Panel Username
              <input value={editingServer.panel_username} onChange={(e) => setEditingServer({ ...editingServer, panel_username: e.target.value })} />
            </label>
            <label className="client-modal-label">Credentials / Setup Note
              <textarea rows={3} value={editingServer.credentials_note} onChange={(e) => setEditingServer({ ...editingServer, credentials_note: e.target.value })} />
            </label>
            <label className="client-modal-label">Status
              <select value={editingServer.status} onChange={(e) => setEditingServer({ ...editingServer, status: e.target.value })}>
                <option value="Provisioning">Provisioning</option>
                <option value="Active">Active</option>
                <option value="Suspended">Suspended</option>
              </select>
            </label>
            <button type="submit" className="button button-fire button-large">Save server credentials</button>
          </form>
        </div>
      )}
    </section>
  );
}
