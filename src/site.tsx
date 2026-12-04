import { useEffect, useMemo, useState } from 'react';
import {
  Activity, ArrowDown, ArrowRight, ArrowUpRight, BadgeCheck, Bot, Check, ChevronDown,
  CircleHelp, Command, Cpu, Database, FileCode2, Gamepad2, Globe2, HardDrive, Layers3, MapPin,
  Menu, Minus, Network, Package, PanelTop, Play, Plus, Power, RefreshCw, RotateCw, Save,
  Search, Server, Settings2, Shield, ShoppingCart, Sparkles, Terminal, Trash2, Upload, UserRound, Users, X, Zap,
  BadgeDollarSign, Bell, CalendarDays, CheckCircle2, ChevronRight, CircleUserRound, ClipboardList,
  CreditCard, Download, FileText, Headphones, KeyRound, LogOut, Pencil, PlusCircle, SearchCheck, Tag, Ticket, Eye, EyeOff, Lock,
} from 'lucide-react';
import {
  AdminQueuePage, CheckoutModal, COINS, type CryptoCoin,
  downloadTaxInvoiceHtml, type PaymentOrderPayload, PaymentLinkPage,
  purrlixAuthHeaders, setPurrlixSessionToken, TrackOrderPage,
} from './payment';

const DISCORD = 'https://discord.gg/2D8Q9WTzTT';
const EXCHANGE_DATE = '25 Nov 2026';

type View = 'home' | 'minecraft' | 'vps' | 'bots' | 'free' | 'checkout' | 'track-order' | 'login' | 'register' | 'account' | 'admin' | 'set-password';
type AuthUser = { id: number; email: string; createdAt: string; name?: string; avatar?: string; discordName?: string; billingEmail?: string; currency?: string; renewalReminders?: boolean; orderNotifications?: boolean; twoFactor?: boolean; isAdmin?: boolean; emailVerified?: boolean };
type ClientServer = { id: number; service: string; name: string; plan: string; location: string; ram: string; cpu: string; storage: string; address: string; nodeName?: string; panelUrl?: string; panelUsername?: string; credentialsNote?: string; status: string; renewalAt: string; createdAt: string };
type ClientInvoice = { id: number; invoiceNo: string; orderNo?: string; description: string; amount: number; currency: string; method: string; status: string; reference: string; createdAt: string; paidAt?: string; serverId?: number };
type ClientOrder = { id: number; orderNo: string; description: string; amount: number; currency: string; paymentMethod?: string; cryptoCoin?: string; status: string; paymentRef?: string; expiresAt?: string; createdAt: string };
type ClientTicket = { id: number; ticketNo: string; subject: string; category: string; serverName: string; details: string; status: string; createdAt: string };
type ClientData = { user: AuthUser; servers: ClientServer[]; invoices: ClientInvoice[]; orders: ClientOrder[]; tickets: ClientTicket[] };
type ClientSection = 'Overview' | 'My Servers' | 'Invoices' | 'Order Tracker' | 'Support Tickets' | 'Profile Settings' | 'Admin Queue';
type MinecraftTier = 'budget' | 'performance' | 'deluxe';
type VpsTier = 'premium' | 'budget';
type CartCurrency = 'USD' | 'INR';
type DisplayCurrency = 'USD' | 'INR' | 'EUR' | 'GBP' | 'CAD' | 'AUD' | 'SGD' | 'THB' | 'JPY';
type BillingMonths = 1;
type BotRuntime = 'Node.js' | 'Python' | 'Java' | 'Go' | 'Bun';
type CartLine = { key: string; catalogKey?: string; runtime?: BotRuntime; title: string; service: string; price: number; currency: CartCurrency; location: string; term: BillingMonths; options?: string[]; quantity: number };
type CartSelection = Omit<CartLine, 'quantity'>;

const currencyOptions: Array<{ code: DisplayCurrency; country: string; flag: string }> = [
  { code: 'USD', country: 'United States', flag: '🇺🇸' },
  { code: 'INR', country: 'India', flag: '🇮🇳' },
  { code: 'EUR', country: 'Euro area', flag: '🇪🇺' },
  { code: 'GBP', country: 'United Kingdom', flag: '🇬🇧' },
  { code: 'CAD', country: 'Canada', flag: '🇨🇦' },
  { code: 'AUD', country: 'Australia', flag: '🇦🇺' },
  { code: 'SGD', country: 'Singapore', flag: '🇸🇬' },
  { code: 'THB', country: 'Thailand', flag: '🇹🇭' },
  { code: 'JPY', country: 'Japan', flag: '🇯🇵' },
];

// ECB reference rates per EUR, for approximate display conversion only (25 Nov 2026).
const ratesPerEur: Record<DisplayCurrency, number> = { EUR: 1, USD: 1.0935, INR: 100.859, GBP: 0.8373, CAD: 1.5591, AUD: 1.6644, SGD: 1.4129, THB: 37.321, JPY: 174.22 };

function CountryFlag({ code }: { code: DisplayCurrency }) {
  const common = { width: 28, height: 20, viewBox: '0 0 28 20', role: 'img', 'aria-hidden': true as const };
  const circle = (cx: number, cy: number, r: number, fill: string) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill={fill} />;
  let art;
  switch (code) {
    case 'USD': art = <><rect width="28" height="20" fill="#fff" />{Array.from({ length: 7 }, (_, i) => <rect key={i} y={i * 3} width="28" height="1.55" fill="#c83b55" />)}<rect width="12" height="10.5" fill="#253c78" />{Array.from({ length: 3 }, (_, row) => Array.from({ length: 4 }, (_, col) => circle(1.4 + col * 2.5, 1.3 + row * 3.2, 0.45, '#fff')))}</>; break;
    case 'INR': art = <><rect width="28" height="6.67" fill="#f49b38" /><rect y="6.67" width="28" height="6.66" fill="#fff" /><rect y="13.33" width="28" height="6.67" fill="#18864b" /><circle cx="14" cy="10" r="2.35" fill="none" stroke="#2855a5" strokeWidth=".7" />{circle(14, 10, .55, '#2855a5')}</>; break;
    case 'EUR': art = <><rect width="28" height="20" fill="#2447a5" />{Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return circle(14 + Math.cos(a) * 5.1, 10 + Math.sin(a) * 5.1, .55, '#ffd84a'); })}</>; break;
    case 'GBP': art = <><rect width="28" height="20" fill="#25366c" /><path d="M0 0 28 20M28 0 0 20" stroke="#fff" strokeWidth="5" /><path d="M0 0 28 20M28 0 0 20" stroke="#c93454" strokeWidth="2" /><path d="M14 0v20M0 10h28" stroke="#fff" strokeWidth="7" /><path d="M14 0v20M0 10h28" stroke="#c93454" strokeWidth="3" /></>; break;
    case 'CAD': art = <><rect width="7" height="20" fill="#d83a4b" /><rect x="21" width="7" height="20" fill="#d83a4b" /><rect x="7" width="14" height="20" fill="#fff" /><path d="m14 4 1.1 2.6 2-.8-1 2 2.4 1.1-2.4 1.1 1 2-2-.8L14 16l-1.1-2.8-2 .8 1-2-2.4-1.1 2.4-1.1-1-2 2 .8z" fill="#d83a4b" /></>; break;
    case 'AUD': art = <><rect width="28" height="20" fill="#24458a" /><path d="M0 0 12 8M12 0 0 8" stroke="#fff" strokeWidth="2.6" /><path d="M0 0 12 8M12 0 0 8" stroke="#c83c50" strokeWidth="1" /><path d="M6 0v8M0 4h12" stroke="#fff" strokeWidth="3" /><path d="M6 0v8M0 4h12" stroke="#c83c50" strokeWidth="1.3" />{circle(19, 5, .9, '#fff')}{circle(23, 10, .7, '#fff')}{circle(18, 15, .8, '#fff')}{circle(14, 11, .6, '#fff')}</>; break;
    case 'SGD': art = <><rect width="28" height="10" fill="#d83b50" /><rect y="10" width="28" height="10" fill="#fff" /><circle cx="9" cy="5.2" r="3" fill="#fff" /><circle cx="10" cy="4.5" r="2.5" fill="#d83b50" />{Array.from({ length: 5 }, (_, i) => { const a = (i * 72 - 90) * Math.PI / 180; return circle(13.5 + Math.cos(a) * 4, 5.1 + Math.sin(a) * 4, .55, '#fff'); })}</>; break;
    case 'THB': art = <><rect width="28" height="3.3" fill="#c83a50" /><rect y="3.3" width="28" height="3.3" fill="#fff" /><rect y="6.6" width="28" height="6.8" fill="#263c78" /><rect y="13.4" width="28" height="3.3" fill="#fff" /><rect y="16.7" width="28" height="3.3" fill="#c83a50" /></>; break;
    case 'JPY': art = <><rect width="28" height="20" fill="#fff" />{circle(14, 10, 5.1, '#c93b53')}</>; break;
  }
  return <svg className="currency-flag-art" {...common}>{art}</svg>;
}

const minecraftPlans = {
  budget: {
    label: 'Budget', summary: 'Best value', cpu: 'Intel Xeon E5-2697 v4', locations: ['Ghaziabad, India', 'Narasapuram, India'], start: '$0.99',
    prices: [0.99, 1.99, 3.99, 6.99, 9.99, 12.99], names: ['Moss', 'Cave', 'Grove', 'Summit', 'Aurora', 'Ender'],
  },
  performance: {
    label: 'Performance', summary: 'Faster CPUs', cpu: 'AMD EPYC 7K62', locations: ['Noida, India'], start: '$1.49',
    prices: [1.49, 2.99, 5.99, 9.99, 14.99], names: ['Breeze', 'Current', 'Surge', 'Tempest', 'Stratos'],
  },
  deluxe: {
    label: 'Deluxe', summary: 'Top-end Ryzen', cpu: 'Top-end Ryzen', locations: ['USA', 'Netherlands'], start: '$1.99',
    prices: [1.99, 3.99, 7.99, 13.99, 19.99, 25.99], names: ['Cobalt', 'Violet', 'Prism', 'Nebula', 'Supernova', 'Cosmos'],
  },
} satisfies Record<MinecraftTier, {
  label: string; summary: string; cpu: string; locations: string[]; start: string; prices: number[]; names: string[];
}>;

const mcResources = [[4, 150, 20], [8, 250, 35], [12, 350, 50], [24, 600, 100], [32, 800, 150], [48, 1200, 200]];

const vpsPlans = [
  { name: 'Core', ram: 12, cores: 2, disk: 120, regular: 700, budget: 550 },
  { name: 'Vector', ram: 16, cores: 4, disk: 160, regular: 900, budget: 700 },
  { name: 'Vertex', ram: 24, cores: 4, disk: 250, regular: 1100, budget: 870 },
  { name: 'Apex', ram: 32, cores: 4, disk: 320, regular: 1300, budget: 950 },
  { name: 'Titan', ram: 48, cores: 6, disk: 480, regular: 1500, budget: 1150 },
  { name: 'Hyperion', ram: 64, cores: 8, disk: 640, regular: 1700, budget: 1350 },
];

const botPlans = [
  { name: 'Starter', ram: 4, cpu: 150, disk: 10, price: 59 },
  { name: 'Standard', ram: 8, cpu: 200, disk: 20, price: 129 },
  { name: 'Advanced', ram: 24, cpu: 300, disk: 50, price: 239 },
  { name: 'Performance', ram: 32, cpu: 800, disk: 100, price: 350 },
];

const botRuntimes: Array<{ id: BotRuntime; label: string; detail: string }> = [
  { id: 'Node.js', label: 'Node.js', detail: 'discord.js · TypeScript' },
  { id: 'Python', label: 'Python', detail: 'discord.py · Pycord' },
  { id: 'Java', label: 'Java', detail: 'JDA · OpenJDK 17' },
  { id: 'Go', label: 'Go', detail: 'discordgo · Go 1.22' },
  { id: 'Bun', label: 'Bun', detail: 'Bun · Native TS' },
];

const titles: Record<View, { title: string; description: string }> = {
  home: { title: 'Purrlix — Hosting, Built to Rise', description: 'Minecraft, VPS and bot hosting from Purrlix. Claim free 1 GB RAM bot hosting through Discord.' },
  minecraft: { title: 'Minecraft Server Hosting Plans | Purrlix', description: 'Compare Purrlix reseller Minecraft plans by node tier, location, RAM, CPU and storage. Order via Discord.' },
  vps: { title: 'VPS Hosting — India, USA & Mumbai | Purrlix', description: 'Compare Premium VPS plans in Mumbai (Intel Xeon Gold 6138) and Budget VPS plans in India (Intel Xeon v2) and USA (Intel Platinum 8160). Thailand is out of stock. Order via Discord.' },
  bots: { title: 'Discord Bot Hosting | Purrlix', description: 'America-based Intel Platinum 8160 bot hosting plans from Purrlix.' },
  free: { title: 'Free Bot Hosting — 1 GB RAM | Purrlix', description: 'Claim free 1 GB RAM bot hosting through Purrlix Discord. Node.js, Python and Java support.' },
  checkout: { title: 'Checkout | Purrlix', description: 'Complete your Purrlix hosting order with automated UPI or Crypto payment.' },
  'track-order': { title: 'Track Order | Purrlix', description: 'Check live payment confirmation and server provisioning status.' },
  login: { title: 'Log in | Purrlix', description: 'Log in to your Purrlix hosting account.' },
  register: { title: 'Create account | Purrlix', description: 'Create a Purrlix hosting account.' },
  account: { title: 'Your Account | Purrlix', description: 'Manage your Purrlix account.' },
  admin: { title: 'Admin Queue | Purrlix', description: 'Manage orders, payment links, and server credentials.' },
  'set-password': { title: 'Set Your Password | Purrlix', description: 'Set your Purrlix Client Area password from your email link.' },
};

function getPayParam(): string {
  try {
    return (new URLSearchParams(window.location.search).get('pay') || '').trim().toUpperCase();
  } catch {
    return '';
  }
}

function getSetPasswordParams(): { token: string; email: string } | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const token = (params.get('set_password') || '').trim();
    const email = (params.get('email') || '').trim().toLowerCase();
    return token && email ? { token, email } : null;
  } catch {
    return null;
  }
}

function getView(): View {
  const key = window.location.hash.replace(/^#\/?/, '').split('/')[0];
  return (['minecraft', 'vps', 'bots', 'free', 'checkout', 'track-order', 'login', 'register', 'account', 'admin', 'set-password'].includes(key) ? key : 'home') as View;
}

function LocationFlag({ place }: { place: string }) {
  const normalized = place.toLowerCase();
  let artwork;
  if (/india|mumbai|ghaziabad|narasapuram|noida/.test(normalized)) {
    artwork = <><rect width="36" height="8" fill="#f28c28"/><rect y="8" width="36" height="8" fill="#fff"/><rect y="16" width="36" height="8" fill="#168447"/><circle cx="18" cy="12" r="3" fill="none" stroke="#2855a5" strokeWidth=".8"/><circle cx="18" cy="12" r=".8" fill="#2855a5"/></>;
  } else if (/usa|america/.test(normalized)) {
    artwork = <><rect width="36" height="24" fill="#fff"/>{Array.from({ length: 6 }, (_, i) => <rect key={i} y={i * 4} width="36" height="2" fill="#c83b55"/>)}<rect width="16" height="13" fill="#253c78"/>{Array.from({ length: 3 }, (_, row) => Array.from({ length: 4 }, (_, col) => <circle key={`${row}-${col}`} cx={2 + col * 3.4} cy={2 + row * 4} r=".65" fill="#fff"/>))}</>;
  } else if (/netherlands/.test(normalized)) {
    artwork = <><rect width="36" height="8" fill="#c83b55"/><rect y="8" width="36" height="8" fill="#fff"/><rect y="16" width="36" height="8" fill="#24458a"/></>;
  } else if (/thailand/.test(normalized)) {
    artwork = <><rect width="36" height="4" fill="#c83b55"/><rect y="4" width="36" height="4" fill="#fff"/><rect y="8" width="36" height="8" fill="#253c78"/><rect y="16" width="36" height="4" fill="#fff"/><rect y="20" width="36" height="4" fill="#c83b55"/></>;
  } else {
    artwork = <><rect width="36" height="24" fill="#665475"/><circle cx="18" cy="12" r="7" fill="none" stroke="#fff" strokeWidth="1.5"/><path d="M11 12h14M18 5v14" stroke="#fff" strokeWidth="1"/></>;
  }
  return <svg className="location-flag-art" viewBox="0 0 36 24" role="img" aria-label={`${place} flag`}>{artwork}</svg>;
}

function locationPresentation(place: string, fallback = 'Available location') {
  const parts = place.split(',').map((part) => part.trim());
  if (parts.length > 1) return { country: parts.slice(1).join(', '), detail: parts[0] };
  const country = place === 'USA' ? 'United States' : place;
  const detail = place === 'America' ? 'Intel Platinum 8160 nodes' : fallback;
  return { country, detail };
}

function EmberField() {
  useEffect(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#ember-field');
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0, height = 0, frame = 0;
    const dots = Array.from({ length: 56 }, () => ({
      x: Math.random(), y: Math.random(), r: Math.random() * 1.8 + 0.4,
      speed: Math.random() * 0.00075 + 0.0002, drift: (Math.random() - 0.5) * 0.0005,
      alpha: Math.random() * 0.48 + 0.18,
    }));
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth; height = window.innerHeight;
      canvas.width = width * dpr; canvas.height = height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      dots.forEach((d) => {
        ctx.beginPath(); ctx.arc(d.x * width, d.y * height, d.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(190, 48, 255, ${d.alpha})`; ctx.fill();
        if (!reduceMotion) { d.y -= d.speed; d.x += d.drift; if (d.y < -0.02) { d.y = 1.02; d.x = Math.random(); } }
      });
      if (!reduceMotion) frame = requestAnimationFrame(draw);
    };
    resize(); draw(); window.addEventListener('resize', resize);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', resize); };
  }, []);
  return <canvas id="ember-field" aria-hidden="true" />;
}

function Brand() {
  return <a className="brand" href="#home" aria-label="Purrlix home"><img src="./purrlix-logo.png" alt="" /><span>PURRLIX</span></a>;
}

function Nav({ view, navigate, cartCount, displayCurrency, setDisplayCurrency, openCart, openPalette, user, authReady, onLogout }: { view: View; navigate: (v: View) => void; cartCount: number; displayCurrency: DisplayCurrency; setDisplayCurrency: (currency: DisplayCurrency) => void; openCart: () => void; openPalette: () => void; user: AuthUser | null; authReady: boolean; onLogout: () => void }) {
  const [open, setOpen] = useState(false);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const selectedCurrency = currencyOptions.find((option) => option.code === displayCurrency) ?? currencyOptions[0];
  const items: Array<[View, string]> = [['home', 'Home'], ['minecraft', 'Minecraft'], ['vps', 'VPS'], ['bots', 'Bot Hosting'], ['free', 'Free Hosting'], [user ? 'account' : authReady ? 'login' : 'account', user ? 'Account' : authReady ? 'Log in' : 'Account']];
  return <header className="topbar"><div className="nav-wrap"><Brand />
    <nav className={open ? 'nav-links nav-open' : 'nav-links'} aria-label="Main navigation">
      {items.map(([id, label]) => <a key={id} href={`#${id}`} className={view === id ? 'nav-active' : ''} onClick={() => { navigate(id); setOpen(false); }}>{label}</a>)}
    </nav>
    <div className="nav-cta"><div className="currency-picker" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setCurrencyOpen(false); }}><button type="button" className="currency-current" aria-label={`Display prices in ${selectedCurrency.country} ${displayCurrency}`} aria-expanded={currencyOpen} onClick={() => setCurrencyOpen((value) => !value)}><span className="currency-flag"><CountryFlag code={displayCurrency} /></span><b>{displayCurrency}</b><ChevronDown size={13} /></button>{currencyOpen && <div className="currency-menu" role="group" aria-label="Choose a currency"><div className="currency-menu-title"><span>REGION &amp; CURRENCY</span><small>Display prices in</small></div>{currencyOptions.map((option) => <button type="button" key={option.code} className={option.code === displayCurrency ? 'currency-option currency-option-active' : 'currency-option'} aria-pressed={option.code === displayCurrency} onClick={() => { setDisplayCurrency(option.code); setCurrencyOpen(false); }}><span className="currency-flag"><CountryFlag code={option.code} /></span><span className="currency-country"><b>{option.country}</b><small>{option.code}</small></span>{option.code === displayCurrency && <Check size={14} />}</button>)}<div className="currency-rate-note">Approximate display rates · ECB · {EXCHANGE_DATE}</div></div>}</div><button className="nav-search-trigger" onClick={openPalette}><Search size={14} /><span>Search</span><kbd>⌘K</kbd></button><button className="nav-cart-trigger" onClick={openCart} aria-label={`Open cart, ${cartCount} items`}><ShoppingCart size={16} /><span>{cartCount}</span></button>{user ? <div className="nav-account-wrap"><button className="nav-account-button" aria-expanded={accountOpen} onClick={() => setAccountOpen((value) => !value)}><Avatar user={user} size="small" /><span>{user.name || user.email.split('@')[0]}</span><ChevronDown size={13} /></button>{accountOpen && <div className="nav-account-menu">{(['Overview', 'My Servers', 'Invoices', 'Support Tickets', 'Profile Settings', ...(user.isAdmin ? ['Admin Queue'] : [])] as ClientSection[]).map((item) => <button key={item} onClick={() => { setAccountOpen(false); navigate('account'); window.setTimeout(() => window.dispatchEvent(new CustomEvent('client:navigate', { detail: item })), 80); }}><ChevronRight size={13} />{item}</button>)}<button onClick={onLogout}><LogOut size={13} />Log out</button></div>}</div> : <a className="button button-fire" href={authReady ? '#login' : '#register'}>{authReady ? 'Sign in' : 'Get started'} <ArrowUpRight size={15} /></a>}</div>
    <button className="menu-button" onClick={() => setOpen(!open)} aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open}>{open ? <X /> : <Menu />}</button>
  </div></header>;
}

function QuickBuilder({ addToCart, displayCurrency }: { addToCart: (line: CartSelection) => void; displayCurrency: DisplayCurrency }) {
  const [service, setService] = useState<'Minecraft' | 'Bot Hosting' | 'Cloud VPS'>('Minecraft');
  const [tier, setTier] = useState('Moss');
  const [node, setNode] = useState<MinecraftTier>('budget');
  const [location, setLocation] = useState(minecraftPlans.budget.locations[0]);
  const [vpsGroup, setVpsGroup] = useState<VpsTier>('premium');
  const [botRuntime, setBotRuntime] = useState<BotRuntime>('Node.js');
  const minecraft = minecraftPlans[node];
  const mcIndex = Math.max(0, minecraft.names.indexOf(tier));
  const vps = vpsPlans.find((plan) => plan.name === tier) ?? vpsPlans[0];
  const mcResource = mcResources[mcIndex];
  const botPlan = botPlans.find((plan) => plan.name === tier) ?? botPlans[0];
  const onServiceChange = (value: 'Minecraft' | 'Bot Hosting' | 'Cloud VPS') => {
    setService(value);
    setTier(value === 'Minecraft' ? 'Moss' : value === 'Cloud VPS' ? 'Core' : 'Starter');
    if (value === 'Minecraft') { setNode('budget'); setLocation(minecraftPlans.budget.locations[0]); }
    if (value === 'Cloud VPS') { setVpsGroup('premium'); setLocation('Mumbai, India'); }
  };
  const selectNode = (value: MinecraftTier) => { setNode(value); setTier(minecraftPlans[value].names[0]); setLocation(minecraftPlans[value].locations[0]); };
  const placeOptions = service === 'Minecraft' ? minecraft.locations : vpsGroup === 'budget' ? ['India', 'USA'] : ['Mumbai, India'];
  const vpsCpuLabel = vpsGroup === 'premium' ? 'Intel Xeon Gold 6138' : location === 'USA' ? 'Intel Platinum 8160' : 'Intel Xeon v2';
  const minecraftFee = node === 'deluxe' ? 100 : 50;
  const price = service === 'Minecraft' ? minecraftPriceInr(minecraft.prices[mcIndex], minecraftFee) : service === 'Cloud VPS' ? (vpsGroup === 'budget' ? vps.budget : vps.regular) : botPlan.price;
  const sourceCurrency: CartCurrency = 'INR';
  const botRuntimeSlug = botRuntime.toLowerCase().replace(/[^a-z0-9]/g, '');
  const selection: CartSelection = service === 'Bot Hosting'
    ? {
        key: `builder-Bot Hosting-${tier}-America-${botRuntimeSlug}`,
        catalogKey: `builder-Bot Hosting-${tier}-America`,
        runtime: botRuntime,
        options: [`Runtime: ${botRuntime}`],
        title: `Bot ${tier}`,
        service,
        price,
        currency: sourceCurrency,
        location: 'America',
        term: 1,
      }
    : {
        key: `builder-${service}-${tier}-${location}`,
        title: service === 'Cloud VPS' ? `VPS ${tier}` : tier,
        service,
        price,
        currency: sourceCurrency,
        location,
        term: 1,
      };
  return <div className="quick-builder"><div className="qb-head"><div><span className="section-kicker">QUICK CONFIGURE</span><h2>Build your server.</h2></div><span className="qb-step">01 <i>/</i> 03</span></div><label className="qb-label">Service<select value={service} onChange={(e) => onServiceChange(e.target.value as typeof service)}><option>Minecraft</option><option>Bot Hosting</option><option>Cloud VPS</option></select></label>
    {service === 'Minecraft' && <><div className="qb-segment" aria-label="Minecraft node tier">{(Object.keys(minecraftPlans) as MinecraftTier[]).map((key) => <button className={node === key ? 'selected' : ''} key={key} onClick={() => selectNode(key)}>{minecraftPlans[key].label}</button>)}</div><label className="qb-label">Plan<select value={tier} onChange={(e) => setTier(e.target.value)}>{minecraft.names.map((name) => <option key={name}>{name}</option>)}</select></label><label className="qb-label">Location<select value={location} onChange={(e) => setLocation(e.target.value)}>{minecraft.locations.map((place) => <option key={place} value={place}>{place}</option>)}</select></label></>}
    {service === 'Cloud VPS' && <><div className="qb-segment" aria-label="VPS plan group"><button className={vpsGroup === 'premium' ? 'selected' : ''} onClick={() => { setVpsGroup('premium'); setTier('Core'); setLocation('Mumbai, India'); }}>Premium VPS</button><button className={vpsGroup === 'budget' ? 'selected' : ''} onClick={() => { setVpsGroup('budget'); setTier('Core'); setLocation('India'); }}>Budget VPS</button></div><label className="qb-label">Plan<select value={tier} onChange={(e) => setTier(e.target.value)}>{vpsPlans.map((plan) => <option key={plan.name}>{plan.name}</option>)}</select></label><label className="qb-label">Location<select value={location} onChange={(e) => setLocation(e.target.value)}>{placeOptions.map((place) => <option key={place} value={place}>{place}</option>)}</select></label></>}
    {service === 'Bot Hosting' && <><label className="qb-label">Plan<select value={tier} onChange={(e) => setTier(e.target.value)}>{botPlans.map((plan) => <option key={plan.name}>{plan.name}</option>)}</select></label><label className="qb-label">Bot runtime / language<select value={botRuntime} onChange={(e) => setBotRuntime(e.target.value as BotRuntime)}>{botRuntimes.map((rt) => <option key={rt.id} value={rt.id}>{rt.label} ({rt.detail})</option>)}</select></label><div className="qb-hardware"><Cpu size={14} /> <LocationFlag place="America" /> America <span>·</span> {botRuntime} <span>·</span> Intel Platinum 8160</div><div className="qb-spec-grid"><span><b>{botPlan.ram} GB</b><small>MEMORY</small></span><span><b>{botPlan.cpu}%</b><small>CPU</small></span><span><b>{botPlan.disk} GB</b><small>STORAGE</small></span></div></>}
    {service === 'Minecraft' && <><div className="qb-hardware"><MapPin size={14} /> <LocationFlag place={location} /> {location}<span>·</span>{minecraft.cpu}</div><div className="qb-spec-grid"><span><b>{mcResource[0]} GB</b><small>MEMORY</small></span><span><b>{mcResource[1]}%</b><small>CPU</small></span><span><b>{mcResource[2]} GB</b><small>STORAGE</small></span></div></>}
    {service === 'Cloud VPS' && <><div className="qb-hardware"><MapPin size={14} /> <LocationFlag place={location} /> {location}<span>·</span>{vpsCpuLabel}<span>·</span>{vps.ram} GB NVMe</div><div className="qb-spec-grid"><span><b>{vps.ram} GB</b><small>MEMORY</small></span><span><b>{vps.cores}</b><small>CPU CORES</small></span><span><b>{vps.disk} GB</b><small>NVMe</small></span></div></>}
    <div className="qb-footer"><div><small>MONTHLY PRICE</small><strong>{money(displayCurrency, convertAmount(price, sourceCurrency, displayCurrency))}<span>/mo</span></strong></div>{service === 'Bot Hosting' ? <button className="button button-fire" onClick={() => addToCart(selection)}><Plus size={15} /> Add to cart</button> : <a className="button button-fire" href={DISCORD} target="_blank" rel="noreferrer">Order on Discord <ArrowUpRight size={15} /></a>}</div>
  </div>;
}

function Hero({ navigate, addToCart, displayCurrency }: { navigate: (v: View) => void; addToCart: (line: CartSelection) => void; displayCurrency: DisplayCurrency }) {
  const logs = ['> purrlixctl boot --service bot', '> checking server config… OK', '> allocating resources… OK', '> deployment ready ✓'];
  return <>
    <section className="hero page-width" id="home">
      <div className="hero-copy reveal">
        <div className="eyebrow"><span className="pulse" /> PURRLIX <span className="eyebrow-divider">/</span> HOSTING NETWORK</div>
        <h1>Build your world.<br /><span className="fire-text">Keep it online.</span></h1>
        <p className="hero-lede">Minecraft servers, cloud VPS, and bot hosting—plus a free 1 GB RAM bot plan to get started.</p>
        <div className="hero-actions"><a href="#free" onClick={() => navigate('free')} className="button button-fire button-large">Get Free Hosting <ArrowRight size={17} /></a><a href="#minecraft" onClick={() => navigate('minecraft')} className="button button-outline button-large">Explore Hosting <ArrowDown size={16} /></a></div>
        <div className="hero-proof"><span><Shield size={14} /> DDoS protection on listed Minecraft plans</span><span><Zap size={14} /> NVMe on listed Minecraft and VPS plans</span></div>
      </div>
      <div className="hero-workbench"><QuickBuilder addToCart={addToCart} displayCurrency={displayCurrency} /><div className="workbench-terminal"><div className="console-top"><div className="window-dots"><i /><i /><i /></div><span>purrlix / sample output</span><span className="console-status">EXAMPLE</span></div><div className="console-logs">{logs.map((line, i) => <div key={line} className={i === logs.length - 1 ? 'log-success' : ''}><span className="log-time">[0{i + 1}:24]</span> {line}</div>)}</div></div></div>
      <div className="hero-glow" aria-hidden="true" />
    </section>
    <div className="ticker"><div className="ticker-track"><span>FREE 1 GB BOT HOSTING</span><b>✦</b><span>MINECRAFT · VPS · DISCORD BOTS</span><b>✦</b><span>500+ COMMUNITY MEMBERS</span><b>✦</b><span>MONTHLY PLAN PRICING</span><b>✦</b><span>FREE 1 GB BOT HOSTING</span><b>✦</b><span>MINECRAFT · VPS · DISCORD BOTS</span><b>✦</b></div></div>
  </>;
}

function Stats() {
  return <section className="stats page-width" aria-label="Purrlix community and services">
    <div className="stat"><span className="stat-icon"><Globe2 /></span><strong>500+</strong><small>Discord community</small></div>
    <div className="stat"><span className="stat-icon"><Layers3 /></span><strong>3 services</strong><small>Game · VPS · bot hosting</small></div>
    <div className="stat"><span className="stat-icon"><GiftIcon /></span><strong>1 GB free</strong><small>Bot hosting offer</small></div>
    <div className="stat"><span className="stat-icon"><ShoppingCart /></span><strong>Monthly plans</strong><small>Clear prices · no billing cycles</small></div>
  </section>;
}

function GiftIcon() { return <Sparkles />; }

function SectionHeading({ eyebrow, title, note }: { eyebrow: string; title: string; note?: string }) {
  return <div className="section-heading reveal"><div><div className="section-kicker">{eyebrow}</div><h2>{title}</h2></div>{note && <p>{note}</p>}</div>;
}

function Home({ navigate, addToCart, displayCurrency }: { navigate: (v: View) => void; addToCart: (line: CartSelection) => void; displayCurrency: DisplayCurrency }) {
  return <>
    <Hero navigate={navigate} addToCart={addToCart} displayCurrency={displayCurrency} />
    <Stats />
    <section className="section page-width" id="services"><SectionHeading eyebrow="PURRLIX HOSTING GRID" title="Choose what you’re building on." note="Select a service card to open its plans, locations, and specifications." />
      <div className="service-index">
        <ServiceRow index="01" accent="game" icon={<Gamepad2 />} label="GAME SERVERS" title="Minecraft hosting" copy="Budget, Performance and Deluxe reseller plans — compare specs here and order through Discord." from={`${money(displayCurrency, convertAmount(minecraftPriceInr(0.99, 50), 'INR', displayCurrency))} / month`} action="Compare Minecraft plans" onClick={() => navigate('minecraft')} />
        <ServiceRow index="02" accent="compute" icon={<ServerIcon />} label="VIRTUAL MACHINES" title="Premium & Budget VPS" copy="Premium hardware in Mumbai, or Budget VPS in India (Intel Xeon v2) and USA (Intel Platinum 8160) — Thailand out of stock. Order via Discord." from={`${money(displayCurrency, convertAmount(550, 'INR', displayCurrency))} / month`} action="Explore VPS regions" onClick={() => navigate('vps')} />
        <ServiceRow index="03" accent="bots" icon={<Bot />} label="DISCORD AUTOMATION" title="Bot hosting" copy="America-based Intel Platinum 8160 hosting with clear monthly plans and resources." from={`${money(displayCurrency, convertAmount(59, 'INR', displayCurrency))} / month`} action="See bot hosting" onClick={() => navigate('bots')} />
      </div>
    </section>
    <section className="section section-compact page-width" id="free"><div className="free-banner reveal"><div className="free-orb"><Sparkles size={30} /></div><div className="free-copy"><span className="section-kicker">NO COST TO START</span><h2>Free 1 GB RAM bot hosting.</h2><p>1 GB RAM bot hosting with Node.js, Python, and Java support. Claim it through Discord.</p></div><a className="button button-fire button-large" href={DISCORD} target="_blank" rel="noreferrer">Claim Free Server <ArrowUpRight size={16} /></a></div></section>
    <Features />
    <LocationLab />
    <Steps />
    <Faq />
    <DiscordBanner />
  </>;
}

function ServerIcon() { return <Cpu />; }

function ServiceRow({ index, accent, icon, label, title, copy, from, action, onClick }: { index: string; accent: 'game' | 'compute' | 'bots'; icon: React.ReactNode; label: string; title: string; copy: string; from: string; action: string; onClick: () => void }) {
  return <article className={`service-row service-row-${accent} reveal`}><span className="service-index-number">{index}<i> / 03</i></span><span className="service-row-icon">{icon}</span><div className="service-row-copy"><span className="service-row-label">{label}</span><h3>{title}</h3><p>{copy}</p></div><div className="service-row-action"><span>FROM</span><strong>{from}</strong><a href="#services" onClick={(e) => { e.preventDefault(); onClick(); }}>{action}<ArrowRight size={15} /></a></div></article>;
}

function Features() {
  const items = [
    [<MapPin />, 'Regions with clear labels', 'See each plan’s stated country or city before adding it to your order.'],
    [<Cpu />, 'Specs at a glance', 'Compare memory, CPU allocation, and storage on every listed plan.'],
    [<Layers3 />, 'Three Minecraft tiers', 'Choose Budget, Performance, or Deluxe and browse the matching locations.'],
    [<FileCode2 />, 'Bot-ready resources', 'Compare memory, CPU, and storage across America-based Intel Platinum 8160 plans.'],
    [<ShoppingCart />, 'Monthly pricing only', 'Every plan is shown with a monthly price and no cycle toggle.'],
    [<BadgeCheck />, 'Reseller details upfront', 'Minecraft plans are identified as resold service before you choose one.'],
  ] as const;
  return <section className="section page-width" id="features"><SectionHeading eyebrow="THE PURRLIX ADVANTAGE" title="Choose with clarity. Build with confidence." note="A sharper view of the plans, locations, and resources you’re actually selecting." /><div className="feature-grid">{items.map(([icon, title, copy], i) => <article className="feature reveal" key={title} style={{ transitionDelay: `${i * 45}ms` }}><span className="feature-icon">{icon}</span><h3>{title}</h3><p>{copy}</p></article>)}</div></section>;
}

function LocationLab() {
  const profiles = [
    { id: 'mc-budget', label: 'Minecraft · Budget', location: 'Ghaziabad, India', processor: 'Intel Xeon E5-2697 v4', network: 'Not specified' },
    { id: 'mc-performance', label: 'Minecraft · Performance', location: 'Noida, India', processor: 'AMD EPYC 7K62', network: 'Not specified' },
    { id: 'mc-deluxe', label: 'Minecraft · Deluxe', location: 'USA · Netherlands', processor: 'Top-end Ryzen', network: 'Not specified' },
    { id: 'vps-mumbai', label: 'Premium VPS · Mumbai', location: 'Mumbai, India', processor: 'Intel Xeon Gold 6138', network: '1 Gbps' },
    { id: 'vps-budget-india', label: 'Budget VPS · India', location: 'India', processor: 'Intel Xeon v2', network: '200 Mbps to 1 Gbps' },
    { id: 'vps-budget-usa', label: 'Budget VPS · USA', location: 'USA', processor: 'Intel Platinum 8160', network: '200 Mbps to 1 Gbps' },
    { id: 'bots', label: 'Bot Hosting', location: 'America', processor: 'Intel Platinum 8160', network: 'Not specified' },
  ];
  const [active, setActive] = useState(profiles[0].id);
  const [copied, setCopied] = useState(false);
  const profile = profiles.find((item) => item.id === active) ?? profiles[0];
  const copyProfile = async () => {
    const text = `service=${profile.label}\nlocation=${profile.location}\nprocessor=${profile.processor}\nnetwork=${profile.network}`;
    try { await navigator.clipboard.writeText(text); setCopied(true); window.setTimeout(() => setCopied(false), 1600); } catch { setCopied(false); }
  };
  return <section className="section page-width" id="locations"><SectionHeading eyebrow="LOCATION & CONFIG LAB" title="Choose a region with the facts in view." note="Select an offered location to see the listed hardware and network details." /><div className="location-lab reveal"><div className="location-lab-controls"><label>Service region<select value={active} onChange={(event) => setActive(event.target.value)}>{profiles.map((item) => <option key={item.id} value={item.id}>{item.location.split(/·|\/|,/).map((part) => part.trim()).join(' · ')} · {item.label}</option>)}</select></label><div className="location-map" aria-hidden="true"><div className="map-orbit orbit-one" /><div className="map-orbit orbit-two" /><span className="map-point"><i /></span><span className="map-coordinate">{profile.location.toUpperCase()}</span><span className="map-lines" /></div></div><div className="location-lab-data"><span className="section-kicker">SELECTED CONFIGURATION</span><h3><LocationFlag place={profile.location} /> {profile.location}</h3><div className="location-facts"><div><small>PROCESSOR</small><strong>{profile.processor}</strong></div><div><small>NETWORK</small><strong>{profile.network}</strong></div><div><small>LIVE RTT</small><strong className="muted-value">Not measured</strong></div></div><p className="location-hint">Latency varies by your network provider. No measured ping results were supplied, so this preview does not estimate them.</p><button className="button button-outline copy-config" onClick={copyProfile}><FileCode2 size={15} /> {copied ? 'Configuration copied' : 'Copy config summary'} {copied && <Check size={14} />}</button></div></div></section>;
}

function Steps() {
  const steps = [['01', 'Pick a service', 'Compare the Minecraft, VPS, and bot hosting plans.'], ['02', 'Configure your plan', 'Choose a location, then review the listed resources and price.'], ['03', 'Order on-site or Discord', 'Buy Bot Hosting directly on-site, or open a Discord ticket for Minecraft and VPS plans.']];
  return <section className="section page-width"><SectionHeading eyebrow="GET STARTED" title="From plan to deployment." /><div className="step-grid">{steps.map(([no, title, copy], i) => <article className="step reveal" key={no}><div className="step-number">{no}</div><div className="step-line"><span style={{ animationDelay: `${i * 0.3}s` }} /></div><h3>{title}</h3><p>{copy}</p></article>)}</div></section>;
}

function Faq() {
  const [query, setQuery] = useState('');
  const faqs = [
    ['Are Minecraft monthly prices shown as totals?', 'Yes. Displayed monthly prices include the applicable ₹50 Budget or Performance addition, or ₹100 Deluxe addition.'],
    ['How do I buy Minecraft servers or Cloud VPS plans?', 'Minecraft servers and Cloud VPS plans can only be ordered through our Discord server (https://discord.gg/2D8Q9WTzTT). Paid Bot Hosting is purchased directly on-site.'],
    ['How do I get the free bot plan?', 'Join the Purrlix Discord and request the free 1 GB RAM bot hosting offer.'],
    ['Are the Minecraft servers operated by Purrlix?', 'Purrlix resells the listed Minecraft plans. The servers run on supplier infrastructure.'],
    ['Where are the VPS locations and CPUs?', 'Premium VPS is in Mumbai (Intel Xeon Gold 6138). Budget VPS is available in India (Intel Xeon v2) and USA (Intel Platinum 8160). Thailand is currently out of stock.'],
    ['Where are paid bot servers located?', 'Paid bot hosting is in America and uses Intel Platinum 8160 processors.'],
  ];
  const filtered = faqs.filter(([question, answer]) => `${question} ${answer}`.toLowerCase().includes(query.toLowerCase()));
  return <section className="section page-width" id="faq"><SectionHeading eyebrow="QUESTIONS" title="Straight answers." note="Search common questions or ask the community on Discord." /><label className="faq-search"><Search /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search plans and locations…" aria-label="Search frequently asked questions" /></label><div className="faq-list">{filtered.map(([q, a]) => <details className="faq-item reveal" key={q}><summary>{q}<ChevronDown size={17} /></summary><p>{a}</p></details>)}{filtered.length === 0 && <p className="faq-empty">No matches. Ask the Purrlix community for help.</p>}</div></section>;
}

function DiscordBanner() {
  return <section className="section page-width"><div className="discord-banner reveal"><div className="discord-mark">◈</div><div><span className="section-kicker">THE PURRLIX COMMUNITY</span><h2>Build with 500+ members.</h2><p>Join Discord for support and to claim free bot hosting.</p></div><div className="discord-count"><span><i className="online-dot" /> 500+</span><small>COMMUNITY MEMBERS</small></div><a className="button button-fire button-large" href={DISCORD} target="_blank" rel="noreferrer">Join Discord <ArrowUpRight size={16} /></a></div></section>;
}

function money(currency: DisplayCurrency, amount: number) {
  const locales: Record<DisplayCurrency, string> = { USD: 'en-US', INR: 'en-IN', EUR: 'de-DE', GBP: 'en-GB', CAD: 'en-CA', AUD: 'en-AU', SGD: 'en-SG', THB: 'th-TH', JPY: 'ja-JP' };
  const zeroDecimals = currency === 'INR' || currency === 'JPY';
  return new Intl.NumberFormat(locales[currency], { style: 'currency', currency, minimumFractionDigits: zeroDecimals ? 0 : 2, maximumFractionDigits: zeroDecimals ? 0 : 2 }).format(amount);
}

function convertAmount(amount: number, from: CartCurrency | DisplayCurrency, to: DisplayCurrency) {
  return amount / ratesPerEur[from] * ratesPerEur[to];
}

function minecraftPriceInr(priceUsd: number, feeInr: number) {
  return Math.round(convertAmount(priceUsd, 'USD', 'INR')) + feeInr;
}

function CartTotals({ lines, displayCurrency }: { lines: CartLine[]; displayCurrency: DisplayCurrency }) {
  const total = lines.reduce((sum, line) => sum + convertAmount(line.price, line.currency, displayCurrency) * line.term * line.quantity, 0);
  return <div className="cart-totals"><div><span>Monthly total · {displayCurrency}</span><strong>{money(displayCurrency, total)}</strong></div><small>{lines.length ? `Approximate display conversion · ECB reference · ${EXCHANGE_DATE}.` : 'Add a plan to see your subtotal.'}</small></div>;
}

function CartDrawer({ open, lines, displayCurrency, onClose, onChange, onRemove, onCheckout }: { open: boolean; lines: CartLine[]; displayCurrency: DisplayCurrency; onClose: () => void; onChange: (key: string, delta: number) => void; onRemove: (key: string) => void; onCheckout: () => void }) {
  if (!open) return null;
  const hasPrimaryPlan = lines.some((l) => l.service !== 'Add-on');
  return <div className="drawer-backdrop" onClick={onClose}><aside className="cart-drawer" role="dialog" aria-modal="true" aria-label="Shopping cart" onClick={(event) => event.stopPropagation()}><div className="drawer-head"><div><span className="section-kicker">PURRLIX ORDER</span><h2>Your cart <small>{lines.reduce((count, line) => count + line.quantity, 0)}</small></h2></div><button onClick={onClose} aria-label="Close cart"><X /></button></div><div className="drawer-lines">{lines.length === 0 && <div className="cart-empty"><ShoppingCart /><h3>Your cart is empty.</h3><p>Choose a plan to build your order.</p></div>}{lines.map((line) => <article className="cart-line" key={line.key}><div className="cart-line-top"><span className="cart-service-label">{line.service}</span><button onClick={() => onRemove(line.key)} aria-label={`Remove ${line.title}`}><Trash2 /></button></div><h3>{line.title}</h3><p><MapPin /> {line.location} <span>·</span> Monthly</p>{line.options?.map((option) => <small className="cart-option" key={option}>{option}</small>)}<div className="cart-line-bottom"><strong>{money(displayCurrency, convertAmount(line.price, line.currency, displayCurrency))}<small>/mo</small></strong><div className="quantity-control"><button onClick={() => onChange(line.key, -1)} aria-label={`Reduce ${line.title} quantity`}><Minus /></button><b>{line.quantity}</b><button onClick={() => onChange(line.key, 1)} aria-label={`Increase ${line.title} quantity`}><Plus /></button></div></div></article>)}
  </div><div className="drawer-summary"><CartTotals lines={lines} displayCurrency={displayCurrency} /><button className="button button-fire button-large" disabled={!hasPrimaryPlan} onClick={onCheckout}>Proceed to Checkout <ArrowRight size={16} /></button><a className="drawer-continue" href="#bots" onClick={(event) => { event.preventDefault(); onClose(); }}>Continue browsing Bot Hosting</a></div></aside></div>;
}

function getCheckoutItemSpecs(line: CartLine): { ram: string; cpu: string; storage: string; processor: string } {
  const serviceLower = line.service.toLowerCase();
  const titleClean = line.title.replace(/^VPS\s+|^Bot\s+/i, '').trim();

  if (serviceLower.includes('bot')) {
    const bot = botPlans.find((b) => b.name.toLowerCase() === titleClean.toLowerCase());
    if (bot) {
      return { ram: `${bot.ram} GB`, cpu: `${bot.cpu}%`, storage: `${bot.disk} GB NVMe`, processor: 'Intel Platinum 8160' };
    }
  }
  if (serviceLower.includes('vps')) {
    const vps = vpsPlans.find((v) => v.name.toLowerCase() === titleClean.toLowerCase());
    if (vps) {
      const processor = serviceLower.includes('budget')
        ? (line.location.toLowerCase().includes('usa') ? 'Intel Platinum 8160' : 'Intel Xeon v2')
        : 'Intel Xeon Gold 6138';
      return { ram: `${vps.ram} GB`, cpu: `${vps.cores} vCPU`, storage: `${vps.disk} GB NVMe`, processor };
    }
  }
  for (const tier of Object.values(minecraftPlans)) {
    const idx = tier.names.findIndex((n) => n.toLowerCase() === titleClean.toLowerCase());
    if (idx !== -1) {
      const [ram, cpu, storage] = mcResources[idx];
      return { ram: `${ram} GB`, cpu: `${cpu}%`, storage: `${storage} GB NVMe`, processor: tier.cpu };
    }
  }
  return { ram: 'Dedicated', cpu: 'High-Priority', storage: 'NVMe SSD', processor: 'Purrlix Cloud Node' };
}

function getCheckoutAllowedLocations(line: CartLine): string[] {
  const s = line.service.toLowerCase();
  if (s.includes('budget') && s.includes('minecraft')) return minecraftPlans.budget.locations;
  if (s.includes('performance') && s.includes('minecraft')) return minecraftPlans.performance.locations;
  if (s.includes('deluxe') && s.includes('minecraft')) return minecraftPlans.deluxe.locations;
  if (s.includes('budget') && s.includes('vps')) return ['India', 'USA'];
  if (s.includes('premium') && s.includes('vps')) return ['Mumbai, India'];
  return [line.location];
}

function CheckoutPage({
  lines,
  displayCurrency,
  authUser,
  onUpdateLine,
  onRequireAuth,
  onAuthenticated,
  onOrderCreated,
  onBack,
}: {
  lines: CartLine[];
  displayCurrency: DisplayCurrency;
  authUser: AuthUser | null;
  onUpdateLine: (lineKey: string, patch: Partial<CartLine>) => void;
  onRequireAuth: (authMode: 'login' | 'register') => void;
  onAuthenticated: (user: AuthUser) => void;
  onOrderCreated: (order: PaymentOrderPayload) => void;
  onBack: () => void;
}) {
  const [customerName, setCustomerName] = useState(() => authUser?.name || '');
  const [checkoutStep, setCheckoutStep] = useState<'review' | 'verify-code'>('review');
  const [code, setCode] = useState('');
  const [sendingCode, setSendingCode] = useState(false);
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [codeMessage, setCodeMessage] = useState('');
  const [couponInput, setCouponInput] = useState(() => {
    try { return localStorage.getItem('purrlix-coupon-code') || ''; } catch { return ''; }
  });
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountInr: number; finalInr: number; summary: string } | null>(null);
  const [couponBusy, setCouponBusy] = useState(false);
  const [couponMessage, setCouponMessage] = useState('');
  const [couponError, setCouponError] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'CRYPTO'>('UPI');
  const [cryptoCoin, setCryptoCoin] = useState<CryptoCoin>('LTC');
  const [cryptoRates, setCryptoRates] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authUser) {
      setCustomerName((prev) => prev || authUser.name || authUser.email.split('@')[0]);
    }
  }, [authUser]);

  useEffect(() => {
    if (paymentMethod !== 'CRYPTO') return;
    fetch('/api/crypto/rates')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { rates?: Record<string, number> } | null) => {
        if (data?.rates) setCryptoRates(data.rates);
      })
      .catch(() => {});
  }, [paymentMethod]);

  const accountEmail = (authUser?.email || '').trim().toLowerCase();
  const hasPrimaryPlan = lines.some((l) => l.service !== 'Add-on');
  const hasBotPlan = lines.some((l) => l.service.toLowerCase().includes('bot'));
  const hasManualPlan = lines.some((l) => l.service !== 'Add-on' && !l.service.toLowerCase().includes('bot'));
  const inrSubtotal = lines.reduce((sum, line) => sum + convertAmount(line.price, line.currency, 'INR') * line.quantity, 0);
  const inrTotal = appliedCoupon ? appliedCoupon.finalInr : inrSubtotal;
  const selectedRate = cryptoRates[cryptoCoin];
  const estimatedCrypto = selectedRate && selectedRate > 0
    ? (inrTotal / selectedRate).toFixed(cryptoCoin === 'BTC' || cryptoCoin === 'ETH' ? 8 : 6)
    : '';

  const applyCoupon = async (overrideCode?: string) => {
    const clean = (overrideCode ?? couponInput).trim().toUpperCase();
    if (!clean) {
      setCouponError('Enter a coupon code first.');
      setCouponMessage('');
      return;
    }
    if (!hasPrimaryPlan) return;
    setCouponBusy(true);
    setCouponError('');
    setCouponMessage('');
    try {
      const response = await fetch('/api/coupons/validate', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: clean,
          items: lines.map((l) => ({
            key: l.catalogKey || l.key,
            catalogKey: l.catalogKey || l.key,
            service: l.service,
            title: l.title,
            location: l.location,
            runtime: l.runtime,
            quantity: l.quantity,
          })),
        }),
      });
      const result = await response.json() as {
        valid?: boolean;
        code?: string;
        discountInr?: number;
        finalInr?: number;
        summary?: string;
        error?: string;
      };
      if (!response.ok || !result.valid || !result.code) {
        throw new Error(result.error || 'Invalid or ineligible coupon code.');
      }
      const nextFinal = Number.isFinite(Number(result.finalInr)) ? Number(result.finalInr) : inrSubtotal;
      setAppliedCoupon({
        code: result.code,
        discountInr: Number(result.discountInr || 0),
        finalInr: Math.max(0, nextFinal),
        summary: result.summary || 'Discount applied',
      });
      setCouponInput(result.code);
      try { localStorage.setItem('purrlix-coupon-code', result.code); } catch { /* ignore */ }
      setCouponMessage(`${result.code} applied (${result.summary}) — saved ₹${Number(result.discountInr || 0).toFixed(0)}.`);
    } catch (err) {
      setAppliedCoupon(null);
      setCouponMessage('');
      setCouponError(err instanceof Error ? err.message : 'Unable to apply coupon code.');
    } finally {
      setCouponBusy(false);
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponMessage('');
    setCouponError('');
    try { localStorage.removeItem('purrlix-coupon-code'); } catch { /* ignore */ }
  };

  useEffect(() => {
    if (couponInput.trim() && hasPrimaryPlan && !appliedCoupon) {
      void applyCoupon(couponInput);
    }
  }, [hasPrimaryPlan]);

  const sendOrderVerificationCode = async () => {
    if (!authUser || !accountEmail) {
      onRequireAuth('register');
      return false;
    }
    setSendingCode(true);
    setError('');
    setCodeMessage('');
    try {
      const response = await fetch('/api/checkout/send-code', {
        method: 'POST',
        credentials: 'same-origin',
        headers: purrlixAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({}),
      });
      const result = await response.json() as { email?: string; message?: string; error?: string };
      if (!response.ok) throw new Error(result.error || 'Could not send verification code.');
      setCodeMessage(result.message || `6-digit verification code sent to ${accountEmail}.`);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send Gmail verification code.');
      return false;
    } finally {
      setSendingCode(false);
    }
  };

  const startPayment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!hasPrimaryPlan) { setError('Add at least one hosting plan first.'); return; }
    if (!authUser || !accountEmail) {
      onRequireAuth('register');
      return;
    }
    if (!customerName.trim()) { setError('Enter your name for your invoice.'); return; }
    setCode('');
    const sent = await sendOrderVerificationCode();
    if (sent) {
      setCheckoutStep('verify-code');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const verifyCodeAndCreateOrder = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!authUser || !accountEmail) { onRequireAuth('login'); return; }
    if (!/^\d{6}$/.test(code.trim())) {
      setError('Enter the 6-digit verification code sent to your signup Gmail.');
      return;
    }
    setVerifyingCode(true);
    setBusy(true);
    setError('');
    try {
      const verifyResp = await fetch('/api/checkout/verify-code', {
        method: 'POST',
        credentials: 'same-origin',
        headers: purrlixAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          code: code.trim(),
          name: customerName.trim() || accountEmail.split('@')[0],
        }),
      });
      const verifyResult = await verifyResp.json() as {
        verificationToken?: string;
        user?: AuthUser;
        sessionToken?: string;
        error?: string;
      };
      if (!verifyResp.ok || !verifyResult.verificationToken) {
        throw new Error(verifyResult.error || 'Invalid or expired verification code.');
      }
      if (verifyResult.user) {
        if (verifyResult.sessionToken) setPurrlixSessionToken(verifyResult.sessionToken);
        onAuthenticated(verifyResult.user);
      }

      const orderResp = await fetch('/api/orders', {
        method: 'POST',
        credentials: 'same-origin',
        headers: purrlixAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          items: lines.map((l) => ({
            key: l.catalogKey || l.key,
            catalogKey: l.catalogKey || l.key,
            service: l.service,
            title: l.title,
            location: l.location,
            runtime: l.runtime,
            quantity: l.quantity,
          })),
          customerName: customerName.trim() || accountEmail.split('@')[0],
          verificationToken: verifyResult.verificationToken,
          couponCode: appliedCoupon?.code || undefined,
          discordUsername: authUser.discordName || '',
          paymentMethod,
          cryptoCoin,
        }),
      });
      const orderResult = await orderResp.json();
      if (!orderResp.ok) throw new Error(orderResult.error || 'Could not initiate checkout.');
      try { localStorage.removeItem('purrlix-coupon-code'); } catch { /* ignore */ }
      onOrderCreated(orderResult as PaymentOrderPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete verification and create order.');
    } finally {
      setVerifyingCode(false);
      setBusy(false);
    }
  };

  if (checkoutStep === 'verify-code' && authUser) {
    const planSummary = lines.map((l) => `${l.title}${l.quantity > 1 ? ` ×${l.quantity}` : ''}`).join(', ');
    return (
      <section className="auth-page page-width">
        <div className="auth-card">
          <div className="auth-brand"><Brand /></div>
          <span className="section-kicker">GMAIL VERIFICATION · CODE ENTRY</span>
          <h1>Enter verification code.</h1>
          <p>
            We sent a 6-digit verification code to your signup Gmail <strong>{accountEmail}</strong>. Fill it in below to confirm your order.
          </p>
          <div className="px-verify-order-summary">
            <div><small>PLAN</small><b>{planSummary}</b></div>
            <div><small>TOTAL</small><b>₹{Math.round(inrTotal)} {inrTotal <= 0 ? '(Free Coupon)' : paymentMethod === 'UPI' ? '(UPI)' : `(${cryptoCoin})`}</b></div>
          </div>
          <form onSubmit={verifyCodeAndCreateOrder} className="auth-form">
            <label>
              Signup Gmail
              <input type="email" value={accountEmail} disabled />
            </label>
            <label>
              6-digit Gmail verification code
              <input
                type="text"
                inputMode="numeric"
                autoFocus
                maxLength={6}
                required
                value={code}
                onChange={(e) => {
                  setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                  if (error) setError('');
                }}
                placeholder="Enter 6-digit code"
              />
            </label>
            {codeMessage && <p className="client-success-message">{codeMessage}</p>}
            {error && <p className="auth-error" role="alert">{error}</p>}
            <button type="submit" className="button button-fire auth-submit" disabled={verifyingCode || busy || code.trim().length !== 6}>
              {verifyingCode || busy
                ? 'Confirming Order…'
                : inrTotal <= 0
                  ? 'Verify & Activate Free Order (₹0)'
                  : `Verify & Proceed to ${paymentMethod === 'UPI' ? 'UPI' : cryptoCoin}`}{' '}
              <ArrowRight size={15} />
            </button>
          </form>
          <div className="px-verify-page-actions">
            <button type="button" className="client-text-button" disabled={sendingCode} onClick={() => void sendOrderVerificationCode()}>
              {sendingCode ? 'Resending…' : 'Resend verification code'}
            </button>
            <button type="button" className="client-text-button" onClick={() => { setCheckoutStep('review'); setError(''); }}>
              Back to checkout
            </button>
          </div>
        </div>
      </section>
    );
  }

  return <section className="checkout-page page-width"><button className="back-link" onClick={onBack}><ArrowDown className="back-arrow" /> Back to plans</button><div className="checkout-heading"><span className="section-kicker">AUTOMATED CHECKOUT</span><h1>Review &amp; pay.</h1><p>Select Automatic UPI or Automatic Crypto. {hasBotPlan && !hasManualPlan ? 'Your Bot Hosting container is auto-created on the panel upon payment confirmation.' : 'Payments & invoices confirm automatically; Bot Hosting auto-creates instantly while Minecraft & VPS orders are set up by our team.'}</p></div><div className="checkout-grid"><div className="checkout-items">{lines.length === 0 ? <div className="checkout-empty"><ShoppingCart /><h2>No plans in your cart</h2><p>Browse a service to add a plan.</p><button className="button button-fire" onClick={onBack}>Browse plans</button></div> : <>
    {lines.map((line) => {
      const specs = getCheckoutItemSpecs(line);
      const isBot = line.service.toLowerCase().includes('bot');
      const runtimeLabel = isBot ? (line.runtime || line.options?.find((o) => o.startsWith('Runtime:'))?.replace('Runtime:', '').trim() || 'Node.js') : '';
      const allowedLocations = getCheckoutAllowedLocations(line);
      return (
        <article className="checkout-item px-checkout-item-card" key={line.key}>
          <div className="px-checkout-item-head">
            <div>
              <small>{line.service}{runtimeLabel ? ` · ${runtimeLabel}` : ''}</small>
              <h3>{line.title} ×{line.quantity}</h3>
              <p><MapPin /> {line.location} · Monthly · {specs.processor}</p>
            </div>
            <strong>{money(displayCurrency, convertAmount(line.price, line.currency, displayCurrency) * line.quantity)}<small>/month</small></strong>
          </div>
          <div className="px-checkout-item-stats">
            <span><small>MEMORY</small><b>{specs.ram}</b></span>
            <span><small>CPU</small><b>{specs.cpu}</b></span>
            <span><small>STORAGE</small><b>{specs.storage}</b></span>
            <span><small>{isBot ? 'AUTO-CREATE' : 'SETUP'}</small><b>{isBot ? `Instant (${runtimeLabel})` : 'Team Setup'}</b></span>
          </div>
          {isBot && (
            <label className="px-checkout-lang-field">
              <span>Bot language</span>
              <div className="px-checkout-select-wrap">
                <select
                  aria-label={`Bot language for ${line.title}`}
                  value={runtimeLabel}
                  onChange={(e) => {
                    const nextRuntime = e.target.value as BotRuntime;
                    onUpdateLine(line.key, {
                      catalogKey: line.catalogKey || (line.key.startsWith('bot-') ? line.key.split('-').slice(0, 2).join('-') : line.key),
                      runtime: nextRuntime,
                      options: [`Runtime: ${nextRuntime}`],
                    });
                  }}
                >
                  {botRuntimes.map((rt) => (
                    <option key={rt.id} value={rt.id}>
                      {rt.label} ({rt.detail})
                    </option>
                  ))}
                </select>
                <ChevronDown size={16} />
              </div>
            </label>
          )}
          {!isBot && allowedLocations.length > 1 && (
            <label className="px-checkout-lang-field">
              <span>Server location</span>
              <div className="px-checkout-select-wrap">
                <select
                  aria-label={`Server location for ${line.title}`}
                  value={line.location}
                  onChange={(e) => onUpdateLine(line.key, { location: e.target.value })}
                >
                  {allowedLocations.map((loc) => (
                    <option key={loc} value={loc}>{loc}</option>
                  ))}
                </select>
                <ChevronDown size={16} />
              </div>
            </label>
          )}
        </article>
      );
    })}
    <div className="px-checkout-included-card">
      <div className="px-included-head">
        <div>
          <span className="section-kicker">SERVER STATS &amp; INCLUDED FEATURES</span>
          <h3>{hasBotPlan && !hasManualPlan ? 'Bot auto-creates right after payment' : 'Auto-verified payment & instant invoice'}</h3>
        </div>
        <span className="client-status good"><i /> {hasBotPlan && !hasManualPlan ? 'BOT AUTO-DEPLOY' : 'AUTO-BILLING'}</span>
      </div>
      <div className="px-included-grid">
        <div><Zap size={15} /><span><b>{hasBotPlan && !hasManualPlan ? 'Instant Bot Container' : 'Bot Auto-Creation + Staff Setup'}</b><small>{hasBotPlan && !hasManualPlan ? 'Panel user & selected runtime container auto-provision on confirmation.' : 'Bot Hosting auto-creates instantly; Minecraft & Cloud VPS are provisioned by our team.'}</small></span></div>
        <div><KeyRound size={15} /><span><b>Set Panel ID &amp; Password in Gmail</b><small>After payment, we email your paid tax invoice and a link to set your Panel ID &amp; password.</small></span></div>
        <div><Shield size={15} /><span><b>DDoS Mitigation</b><small>Always-on network filtering and isolated container resources.</small></span></div>
        <div><FileText size={15} /><span><b>Instant Tax Invoice</b><small>Downloadable invoice unlocked in your Client Area immediately.</small></span></div>
      </div>
      <div className="px-included-foot">
        <span><Check size={14} /> 99.9% uptime SLA target</span>
        <span><Check size={14} /> Cancel or upgrade anytime</span>
        <span><Check size={14} /> Discord &amp; ticket support</span>
      </div>
    </div>
  </>}</div>
  <form className="checkout-summary checkout-pay-form" onSubmit={startPayment}>
    <span className="section-kicker">BILLING &amp; PAYMENT</span>
    <h2>Complete Order</h2>
    <CartTotals lines={lines} displayCurrency={displayCurrency} />

    <div className={`px-coupon-card${appliedCoupon ? ' applied' : ''}`}>
      <div className="px-coupon-card-head">
        <span><Tag size={14} /> Promo / Coupon Code</span>
        <small>{appliedCoupon ? 'Redeemed' : 'Optional'}</small>
      </div>
      {appliedCoupon ? (
        <div className="px-coupon-applied-row">
          <div className="px-coupon-applied-info">
            <code>{appliedCoupon.code}</code>
            <span>{appliedCoupon.summary} · Saved ₹{appliedCoupon.discountInr.toFixed(0)}</span>
          </div>
          <button type="button" className="button button-outline px-inline-btn" onClick={removeCoupon}>
            Remove
          </button>
        </div>
      ) : (
        <div className="px-inline-row px-coupon-input-row">
          <input
            type="text"
            maxLength={24}
            value={couponInput}
            onChange={(e) => {
              setCouponInput(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24));
              if (couponError) setCouponError('');
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void applyCoupon();
              }
            }}
            placeholder="ENTER CODE (E.G. PURR20)"
            aria-label="Coupon code"
          />
          <button type="button" className="button button-outline px-inline-btn" disabled={couponBusy || !hasPrimaryPlan} onClick={() => void applyCoupon()}>
            {couponBusy ? 'Applying…' : 'Apply'}
          </button>
        </div>
      )}
      {couponMessage && !appliedCoupon && <p className="client-success-message">{couponMessage}</p>}
      {couponError && <p className="px-coupon-error" role="alert">{couponError}</p>}
    </div>

    <div className="checkout-inr-note">
      {appliedCoupon && appliedCoupon.discountInr > 0 && (
        <div className="px-checkout-discount-row">
          <span>Coupon discount ({appliedCoupon.code})</span>
          <b>-₹{appliedCoupon.discountInr.toFixed(0)}</b>
        </div>
      )}
      <div className="px-checkout-total-row">
        <span>Settlement total</span>
        <strong>
          ₹{Math.round(inrTotal)}{' '}
          <small>{inrTotal <= 0 ? '100% covered by coupon' : paymentMethod === 'UPI' ? 'INR via UPI' : 'locked crypto rate'}</small>
        </strong>
      </div>
    </div>

    {!authUser ? (
      <div className="px-checkout-auth-prompt">
        <small>GMAIL VERIFICATION &amp; DELIVERY</small>
        <b>Sign in or create an account to continue</b>
        <p>
          Your 6-digit verification code, paid tax invoice, and Panel setup link are sent strictly to the Gmail you signed up with.
        </p>
        <div className="px-checkout-auth-actions">
          <button type="button" className="button button-fire" onClick={() => onRequireAuth('register')}>
            Create Account <ArrowRight size={15} />
          </button>
          <button type="button" className="button button-outline" onClick={() => onRequireAuth('login')}>
            Sign in with existing account
          </button>
        </div>
      </div>
    ) : (
      <>
        <div className="px-checkout-verify-box">
          <div className="px-verify-head">
            <small>GMAIL VERIFICATION &amp; DELIVERY</small>
            <span>Auto-selected from signup</span>
          </div>
          <label className="px-field-label">Full name
            <input
              type="text"
              required
              maxLength={80}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Your name"
            />
          </label>
          <label className="px-field-label">Signup Gmail (auto-selected)
            <div className="px-locked-email-box">
              <span>{accountEmail}</span>
              <small>Locked</small>
            </div>
          </label>
          <small className="px-checkout-gmail-hint">
            When you click complete order below, a 6-digit verification code will be sent only to <b>{accountEmail}</b> and the code entry page will open.
          </small>
        </div>

        {inrTotal > 0 && (
          <>
            <div className="qb-segment" role="tablist" aria-label="Choose payment method">
              <button type="button" className={paymentMethod === 'UPI' ? 'selected' : ''} onClick={() => setPaymentMethod('UPI')}>UPI (INR)</button>
              <button type="button" className={paymentMethod === 'CRYPTO' ? 'selected' : ''} onClick={() => setPaymentMethod('CRYPTO')}>Crypto</button>
            </div>
            {paymentMethod === 'CRYPTO' && (
              <>
                <label className="px-field-label">Cryptocurrency
                  <select value={cryptoCoin} onChange={(e) => setCryptoCoin(e.target.value as CryptoCoin)}>
                    {COINS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </label>
                {estimatedCrypto && (
                  <div className="px-crypto-preview">
                    Estimated amount: <strong>≈ {estimatedCrypto} {cryptoCoin}</strong>
                  </div>
                )}
              </>
            )}
          </>
        )}
        {error && <p className="auth-error">{error}</p>}
        <button type="submit" className="button button-fire button-large px-pay-submit" disabled={!hasPrimaryPlan || sendingCode || busy}>
          {sendingCode || busy
            ? 'Sending Verification Code…'
            : inrTotal <= 0
              ? 'Complete Free Order (₹0)'
              : `Complete Order · Pay with ${paymentMethod === 'UPI' ? 'UPI' : cryptoCoin}`}{' '}
          <ArrowRight size={16} />
        </button>
      </>
    )}
    <button type="button" className="button button-outline" onClick={onBack}>Return to plans</button>
  </form></div></section>;
}

function SetPasswordPage({
  email,
  token,
  onCompleted,
  onBackToLogin,
}: {
  email: string;
  token: string;
  onCompleted: (user: AuthUser) => void;
  onBackToLogin: () => void;
}) {
  const [panelUsername, setPanelUsername] = useState('');
  const [panelUrl, setPanelUrl] = useState('https://panel.purrlix.online');
  const [orderInfo, setOrderInfo] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [savedResult, setSavedResult] = useState<{ user: AuthUser; panelUsername: string; panelUrl: string; message: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/auth/setup-context?email=${encodeURIComponent(email)}&token=${encodeURIComponent(token)}`, { credentials: 'same-origin' })
      .then(async (r) => (r.ok ? r.json() : null))
      .then((ctx: { panelUsername?: string; panelUrl?: string; orderNo?: string; serviceSummary?: string } | null) => {
        if (!active || !ctx) return;
        if (ctx.panelUsername) setPanelUsername((prev) => prev || ctx.panelUsername || '');
        if (ctx.panelUrl) setPanelUrl(ctx.panelUrl);
        if (ctx.orderNo || ctx.serviceSummary) {
          setOrderInfo([ctx.orderNo, ctx.serviceSummary].filter(Boolean).join(' · '));
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [email, token]);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    const cleanPanelUser = panelUsername.trim().toLowerCase();
    if (cleanPanelUser && !/^[a-z0-9._-]{3,32}$/.test(cleanPanelUser)) {
      setError('Panel ID must be 3–32 characters using letters, numbers, dots, dashes, or underscores.');
      return;
    }
    if (password.length < 10) { setError('Password must be at least 10 characters long.'); return; }
    if (password !== confirmPassword) { setError('Your passwords do not match.'); return; }
    setBusy(true);
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          token,
          panelUsername: cleanPanelUser || undefined,
          newPassword: password,
          autoLogin: true,
        }),
      });
      const result = await response.json() as {
        user?: AuthUser;
        sessionToken?: string;
        panelUsername?: string;
        panelUrl?: string;
        message?: string;
        error?: string;
      };
      if (!response.ok || !result.user) {
        setError(result.error || 'This link has expired. Request a new password setup email.');
        return;
      }
      if (result.sessionToken) setPurrlixSessionToken(result.sessionToken);
      setSavedResult({
        user: result.user,
        panelUsername: result.panelUsername || cleanPanelUser,
        panelUrl: result.panelUrl || panelUrl,
        message: result.message || 'Panel ID & password saved.',
      });
    } catch {
      setError('Could not connect to the account server. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (savedResult) {
    return (
      <section className="auth-page page-width">
        <div className="auth-card">
          <div className="auth-brand"><Brand /></div>
          <span className="section-kicker">PANEL &amp; ACCOUNT READY</span>
          <h1>Credentials saved.</h1>
          <p>{savedResult.message}</p>
          <div className="px-verified-pill">
            <CheckCircle2 size={16} />
            <span>
              Gmail: <b>{email}</b>
              {savedResult.panelUsername ? ` · Panel ID: ${savedResult.panelUsername}` : ''}
            </span>
          </div>
          <div className="px-setup-done-actions">
            <button type="button" className="button button-fire auth-submit" onClick={() => onCompleted(savedResult.user)}>
              Open My Services &amp; Invoices <ArrowRight size={15} />
            </button>
            <a className="button button-outline" href={savedResult.panelUrl} target="_blank" rel="noreferrer">
              Open Control Panel <ArrowUpRight size={15} />
            </a>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="auth-page page-width">
      <div className="auth-card">
        <div className="auth-brand"><Brand /></div>
        <span className="section-kicker">GMAIL CREDENTIALS SETUP</span>
        <h1>Set Panel ID &amp; password.</h1>
        <p>
          Choose your Control Panel ID and password for <strong>{email}</strong>
          {orderInfo ? ` (${orderInfo})` : ''}. This password works for both your Control Panel and Purrlix Client Area.
        </p>
        <form onSubmit={submit} className="auth-form">
          <label>Verified Gmail<input type="email" value={email} disabled /></label>
          <label>
            Control Panel ID / Username (optional)
            <input
              type="text"
              maxLength={32}
              value={panelUsername}
              onChange={(e) => setPanelUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 32))}
              placeholder="e.g. alexbot (3–32 chars)"
            />
          </label>
          <label>New password<span className="password-control"><input type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength={10} maxLength={128} required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 10 characters" /><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((v) => !v)}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></label>
          <label>Confirm password<input type={showPassword ? 'text' : 'password'} autoComplete="new-password" minLength={10} maxLength={128} required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Enter your password again" />{confirmPassword && <small className={confirmPassword === password ? 'password-match' : 'password-mismatch'}>{confirmPassword === password ? 'Passwords match.' : 'Passwords do not match yet.'}</small>}</label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="button button-fire auth-submit" type="submit" disabled={busy}>{busy ? 'Saving credentials…' : 'Save Panel ID & Password'} <ArrowRight size={15} /></button>
        </form>
        <button type="button" className="client-text-button px-forgot-btn" onClick={onBackToLogin}>Go to Sign in</button>
      </div>
    </section>
  );
}

function AuthPage({ mode, demoLoginEnabled, smtpConfigured, requireEmailVerification, onAuthenticated, navigate }: { mode: 'login' | 'register'; demoLoginEnabled: boolean; smtpConfigured: boolean; requireEmailVerification: boolean; onAuthenticated: (user: AuthUser) => void; navigate: (view: View) => void }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [discordName, setDiscordName] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [otpMessage, setOtpMessage] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const [verifyOtpBusy, setVerifyOtpBusy] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const registering = mode === 'register' && !forgotMode;

  const sendOtp = async (purpose: 'register' | 'reset-password') => {
    setError('');
    setOtpMessage('');
    if (!email.trim()) { setError('Enter your Gmail address first.'); return; }
    setOtpBusy(true);
    try {
      const response = await fetch('/api/auth/send-otp', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, purpose }),
      });
      const result = await response.json() as { message?: string; error?: string };
      if (!response.ok) throw new Error(result.error || 'Could not send OTP email.');
      setOtpMessage(result.message || '6-digit OTP sent to your Gmail.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send OTP email.');
    } finally {
      setOtpBusy(false);
    }
  };

  const verifyForgotOtp = async () => {
    setError('');
    setOtpMessage('');
    if (!email.trim()) { setError('Enter your Gmail address first.'); return; }
    if (!/^\d{6}$/.test(otp.trim())) { setError('Enter the 6-digit OTP sent to your Gmail.'); return; }
    setVerifyOtpBusy(true);
    try {
      const response = await fetch('/api/auth/verify-reset-otp', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, code: otp.trim() }),
      });
      const result = await response.json() as { resetToken?: string; error?: string };
      if (!response.ok || !result.resetToken) throw new Error(result.error || 'Invalid or expired OTP.');
      setResetToken(result.resetToken);
      setOtp('');
      setOtpMessage('OTP verified! Enter your new password below.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to verify OTP.');
    } finally {
      setVerifyOtpBusy(false);
    }
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setOtpMessage('');

    if (forgotMode) {
      if (!resetToken) {
        await verifyForgotOtp();
        return;
      }
      if (password.length < 10) { setError('New password must be at least 10 characters long.'); return; }
      if (password !== confirmPassword) { setError('Your passwords do not match.'); return; }
      setBusy(true);
      try {
        const response = await fetch('/api/auth/reset-password', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, token: resetToken, newPassword: password, autoLogin: true }),
        });
        const result = await response.json() as { user?: AuthUser; sessionToken?: string; message?: string; error?: string };
        if (!response.ok) { setError(result.error || 'Could not reset password.'); return; }
        if (result.user) {
          if (result.sessionToken) setPurrlixSessionToken(result.sessionToken);
          onAuthenticated(result.user);
          return;
        }
        setForgotMode(false);
        setResetToken('');
        setOtp('');
        setPassword('');
        setConfirmPassword('');
        setOtpMessage(result.message || 'Password updated. You can sign in now.');
      } catch {
        setError('Purrlix could not reach the account server.');
      } finally {
        setBusy(false);
      }
      return;
    }

    if (registering && password !== confirmPassword) { setError('Your passwords do not match.'); return; }
    setBusy(true);
    try {
      const response = await fetch(`/api/auth/${mode}`, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, email, discordName: registering ? discordName : undefined, password, otp: otp.trim() || undefined }) });
      const result = await response.json() as { user?: AuthUser; sessionToken?: string; error?: string };
      if (!response.ok || !result.user) { setError(result.error || 'Unable to complete sign in. Please try again.'); return; }
      if (result.sessionToken) setPurrlixSessionToken(result.sessionToken);
      onAuthenticated(result.user);
    } catch {
      setError('Purrlix could not reach the account server. Please try again in a moment.');
    } finally {
      setBusy(false);
    }
  };
  const previewLogin = async () => {
    setError('');
    setBusy(true);
    try {
      const response = await fetch('/api/auth/demo', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      const result = await response.json() as { user?: AuthUser; sessionToken?: string; error?: string };
      if (!response.ok || !result.user) { setError(result.error || 'Preview login unavailable.'); return; }
      if (result.sessionToken) setPurrlixSessionToken(result.sessionToken);
      onAuthenticated(result.user);
    } catch {
      setError('Purrlix could not reach the account server.');
    } finally {
      setBusy(false);
    }
  };
  return <section className="auth-page page-width"><div className="auth-card"><div className="auth-brand"><Brand /></div><span className="section-kicker">PURRLIX ACCOUNT</span><h1>{forgotMode ? (resetToken ? 'Set your new password.' : 'Forgot password.') : registering ? 'Create your account.' : 'Welcome back.'}</h1><p>{forgotMode ? (resetToken ? `OTP verified for ${email.trim().toLowerCase()}. Choose a new password below.` : 'Enter your Gmail address to receive a 6-digit OTP, then verify it to reveal the new password option.') : registering ? 'Create your account to manage hosting, invoices, and server credentials.' : 'Log in with your email and password to continue.'}</p><div className="auth-tabs"><button type="button" className={!registering && !forgotMode ? 'active' : ''} onClick={() => { setForgotMode(false); setResetToken(''); setError(''); setOtpMessage(''); navigate('login'); }}>Sign in</button><button type="button" className={registering ? 'active' : ''} onClick={() => { setForgotMode(false); setResetToken(''); setError(''); setOtpMessage(''); navigate('register'); }}>Create account</button></div><form onSubmit={submit} className="auth-form">{registering && <label>Full name<input type="text" name="name" autoComplete="name" maxLength={80} required value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" /></label>}<label>Email address<div className="px-email-otp-row"><input type="email" name="email" autoComplete="email" inputMode="email" maxLength={254} required disabled={forgotMode && Boolean(resetToken)} value={email} onChange={(event) => { setEmail(event.target.value); if (resetToken) setResetToken(''); }} placeholder="you@gmail.com" />{((forgotMode && !resetToken) || (registering && smtpConfigured)) && <button type="button" className="button button-outline px-otp-send-btn" disabled={otpBusy} onClick={() => void sendOtp(forgotMode ? 'reset-password' : 'register')}>{otpBusy ? 'Sending…' : 'Send OTP'}</button>}</div></label>{registering && <label>Discord username (optional)<input type="text" maxLength={80} value={discordName} onChange={(event) => setDiscordName(event.target.value)} placeholder="@username" /></label>}{forgotMode && !resetToken && <label>6-digit Gmail OTP<div className="px-email-otp-row"><input type="text" inputMode="numeric" maxLength={6} required value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="Enter 6-digit OTP" /><button type="button" className="button button-fire px-otp-send-btn" disabled={verifyOtpBusy} onClick={() => void verifyForgotOtp()}>{verifyOtpBusy ? 'Checking…' : 'Verify OTP'}</button></div></label>}{forgotMode && resetToken && <div className="px-verified-pill"><CheckCircle2 size={15} /><span>Gmail OTP verified — enter your new password below</span></div>}{registering && smtpConfigured && <label>6-digit Gmail code {requireEmailVerification ? '' : '(optional)'}<input type="text" inputMode="numeric" maxLength={6} required={requireEmailVerification} value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6-digit code" /></label>}{(!forgotMode || Boolean(resetToken)) && <label>{forgotMode ? 'New password' : 'Password'}<span className="password-control"><input type={showPassword ? 'text' : 'password'} name="password" autoComplete={registering || forgotMode ? 'new-password' : 'current-password'} minLength={registering || forgotMode ? 10 : undefined} maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder={registering || forgotMode ? 'At least 10 characters' : 'Your password'} /><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((v) => !v)}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></label>}{(registering || (forgotMode && Boolean(resetToken))) && <label>Confirm {forgotMode ? 'new ' : ''}password<input type={showPassword ? 'text' : 'password'} name="confirm-password" autoComplete="new-password" minLength={10} maxLength={128} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter your password again" />{confirmPassword && <small className={confirmPassword === password ? 'password-match' : 'password-mismatch'}>{confirmPassword === password ? 'Passwords match.' : 'Passwords do not match yet.'}</small>}</label>}{otpMessage && <p className="client-success-message">{otpMessage}</p>}{error && <p className="auth-error" role="alert">{error}</p>}<button className="button button-fire auth-submit" type="submit" disabled={busy || verifyOtpBusy}>{busy || verifyOtpBusy ? 'Please wait…' : forgotMode ? (resetToken ? 'Save new password' : 'Verify OTP & Continue') : registering ? 'Create account' : 'Sign in'} <ArrowRight size={15} /></button></form>{!registering && !forgotMode && <div className="px-auth-alt-links"><button type="button" className="client-text-button px-forgot-btn" onClick={() => { setForgotMode(true); setResetToken(''); setOtp(''); setPassword(''); setConfirmPassword(''); setError(''); setOtpMessage(''); }}>Forgot password?</button></div>}{forgotMode && <button type="button" className="client-text-button px-forgot-btn" onClick={() => { setForgotMode(false); setResetToken(''); setOtp(''); setError(''); setOtpMessage(''); }}>Back to Sign in</button>}{!registering && !forgotMode && demoLoginEnabled && <button type="button" className="button button-outline auth-demo-btn" disabled={busy} onClick={previewLogin}>Preview test account</button>}<small className="auth-note">Your account details stay protected. We never display or share your password.</small></div></section>;
}

const avatarPresets = ['violet','aurora','ember','orbit','glitch','lilac','signal','nebula'];
function Avatar({ user, size = 'normal', onClick }: { user: AuthUser; size?: 'small' | 'normal' | 'large'; onClick?: () => void }) {
  const avatar = user.avatar || '';
  const preset = avatar.startsWith('preset:') ? avatar.slice(7) : '';
  const initials = (user.name || user.email).split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  return <button type="button" className={`client-avatar avatar-${size} ${preset ? `avatar-preset-${preset}` : ''}`} onClick={onClick} aria-label="Edit profile avatar">{preset ? <i aria-hidden="true" /> : <><b>{initials || 'P'}</b>{avatar && <img src={avatar} alt="" onError={(event)=>{event.currentTarget.style.display='none'}}/>}</>}</button>;
}

function ClientArea({ user: initialUser, onUserChange, onLogout, navigate, cart, displayCurrency, onOpenPayLink }: { user: AuthUser; onUserChange: (user: AuthUser) => void; onLogout: () => void; navigate: (view: View) => void; cart: CartLine[]; displayCurrency: DisplayCurrency; onOpenPayLink: (orderNo: string) => void }) {
  const [section, setSection] = useState<ClientSection>('Overview');
  const [data, setData] = useState<ClientData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [invoice, setInvoice] = useState<ClientInvoice | null>(null);
  const [ticketOpen, setTicketOpen] = useState(false);
  const [ticketBusy, setTicketBusy] = useState(false);
  const [ticketError, setTicketError] = useState('');
  const [ticketSuccess, setTicketSuccess] = useState('');
  const [ticketPrefill, setTicketPrefill] = useState({ subject: '', category: 'Technical', serverName: '' });
  const [manageServer, setManageServer] = useState<ClientServer | null>(null);
  const [profile, setProfile] = useState({ name: initialUser.name || initialUser.email.split('@')[0], avatar: initialUser.avatar || '', discordName: initialUser.discordName || '', billingEmail: initialUser.billingEmail || initialUser.email, currency: initialUser.currency || 'INR', renewalReminders: initialUser.renewalReminders !== false, orderNotifications: initialUser.orderNotifications !== false });
  const [profileMessage, setProfileMessage] = useState('');
  const [profileError, setProfileError] = useState('');
  const [avatarOpen, setAvatarOpen] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [twoFactor, setTwoFactor] = useState(!!initialUser.twoFactor);
  const [promoCode, setPromoCode] = useState('');
  const [promoFeedback, setPromoFeedback] = useState('');
  const [promoBusy, setPromoBusy] = useState(false);
  const refresh = () => {
    setLoading(true);
    setError('');
    fetch('/api/client', { credentials: 'same-origin', headers: purrlixAuthHeaders() })
      .then(async (response) => {
        if (response.status === 401) {
          setPurrlixSessionToken(null);
          onLogout();
          return;
        }
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Could not load your account.');
        setData(result as ClientData);
        onUserChange(result.user);
        setProfile((current) => ({
          ...current,
          name: result.user.name || current.name,
          avatar: result.user.avatar || '',
          discordName: result.user.discordName || '',
          billingEmail: result.user.billingEmail || result.user.email,
          currency: result.user.currency || current.currency,
          renewalReminders: result.user.renewalReminders !== false,
          orderNotifications: result.user.orderNotifications !== false,
        }));
      })
      .catch((cause) => setError(cause.message || 'Could not load your account.'))
      .finally(() => setLoading(false));
  };
  useEffect(() => { refresh(); }, []);
  useEffect(() => { const handler = (event: Event) => setSection((event as CustomEvent<ClientSection>).detail); window.addEventListener('client:navigate', handler); return () => window.removeEventListener('client:navigate', handler); }, []);
  const servers = data?.servers ?? [];
  const invoices = data?.invoices ?? [];
  const orders = data?.orders ?? [];
  const tickets = data?.tickets ?? [];
  const activeServers = servers.filter((server) => server.status === 'Active').length;
  const paidCount = invoices.filter((item) => item.status === 'PAID').length;
  const openTickets = tickets.filter((item) => item.status === 'Open').length;
  const dateLabel = (date: string) => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(date));
  const filteredServers = servers.filter((server) => (filter === 'All' || server.service.toLowerCase().includes(filter.toLowerCase().replace('cloud vps','vps').replace('bots','bot'))) && `${server.name} ${server.plan} ${server.location}`.toLowerCase().includes(search.toLowerCase()));
  const filteredInvoices = invoices.filter((item) => `${item.invoiceNo} ${item.description} ${item.status}`.toLowerCase().includes(search.toLowerCase()) && (filter === 'All' || item.status === filter));
  const filteredTickets = tickets.filter((item) => filter === 'All' || item.status.toLowerCase() === filter.toLowerCase());
  const saveProfile = async (event: React.FormEvent) => { event.preventDefault(); setProfileError(''); setProfileMessage(''); try { const response = await fetch('/api/client/profile', { method: 'PUT', credentials: 'same-origin', headers: purrlixAuthHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify(profile) }); const result = await response.json(); if (!response.ok) throw new Error(result.error); onUserChange(result.user); setProfileMessage('Your profile has been saved.'); setAvatarOpen(false); } catch (cause) { setProfileError(cause instanceof Error ? cause.message : 'Could not save your profile.'); } };
  const uploadAvatar = (file?: File) => { if (!file) return; if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type) || file.size > 1024 * 1024) { setProfileError('Choose a PNG, JPEG, WEBP, or GIF image under 1 MB.'); return; } const reader = new FileReader(); reader.onload = () => setProfile((current) => ({ ...current, avatar: String(reader.result) })); reader.readAsDataURL(file); };
  const submitTicket = async (event: React.FormEvent<HTMLFormElement>) => { event.preventDefault(); setTicketBusy(true); setTicketError(''); const form = new FormData(event.currentTarget); try { const response = await fetch('/api/client/tickets', { method: 'POST', credentials: 'same-origin', headers: purrlixAuthHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ subject: form.get('subject'), category: form.get('category'), serverName: form.get('serverName'), details: form.get('details') }) }); const result = await response.json(); if (!response.ok) throw new Error(result.error); setTicketSuccess(`${result.ticket.ticketNo} was created.`); setTicketOpen(false); refresh(); } catch (cause) { setTicketError(cause instanceof Error ? cause.message : 'Could not create your ticket.'); } finally { setTicketBusy(false); } };
  const changePassword = async (event: React.FormEvent) => { event.preventDefault(); setPasswordError(''); setPasswordMessage(''); try { const response = await fetch('/api/client/password', { method: 'POST', credentials: 'same-origin', headers: purrlixAuthHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ currentPassword, newPassword }) }); const result = await response.json(); if (!response.ok) throw new Error(result.error); setCurrentPassword(''); setNewPassword(''); setPasswordMessage('Password updated.'); } catch (cause) { setPasswordError(cause instanceof Error ? cause.message : 'Could not change your password.'); } };
  const downloadInvoice = (item: ClientInvoice) => downloadTaxInvoiceHtml({
    invoiceNo: item.invoiceNo,
    createdAt: item.paidAt || item.createdAt,
    customerName: data?.user.name || '',
    customerEmail: data?.user.billingEmail || data?.user.email || '',
    description: item.description,
    method: item.method,
    status: item.status,
    amount: item.amount,
    currency: item.currency || 'INR',
    reference: item.reference,
  });
  const canViewAdmin = Boolean(data?.user?.isAdmin ?? initialUser.isAdmin);
  const nav: Array<[ClientSection, React.ReactNode]> = [['Overview', <Layers3 />], ['My Servers', <Server />], ['Invoices', <FileText />], ['Order Tracker', <Activity />], ['Support Tickets', <Ticket />], ['Profile Settings', <Settings2 />], ...(canViewAdmin ? [['Admin Queue', <Lock />] as [ClientSection, React.ReactNode]] : [])];
  return <section className="client-area page-width">
    <aside className="client-sidebar"><div className="client-profile-mini"><Avatar user={{ ...initialUser, ...profile }} size="large" onClick={() => { setSection('Profile Settings'); setAvatarOpen(true); }} /><div><strong>{profile.name}</strong><small>{initialUser.email}</small></div><button type="button" aria-label="Edit avatar" onClick={() => { setSection('Profile Settings'); setAvatarOpen(true); }}><Pencil size={13} /></button></div><span className="client-nav-label">WORKSPACE</span>{nav.map(([label, icon]) => <button key={label} data-client-section={label} className={`client-side-link ${section === label ? 'active' : ''}`} onClick={() => { setSection(label); setSearch(''); setFilter('All'); }}><i>{icon}</i>{label}{label === 'Support Tickets' && openTickets > 0 && <b>{openTickets}</b>}</button>)}<div className="client-sidebar-bottom"><button onClick={() => navigate('minecraft')}><PlusCircle /> Order new service</button><button onClick={onLogout}><LogOut /> Sign out</button></div></aside>
    <div className="client-workspace"><div className="client-topline"><div className="client-breadcrumb"><span>CLIENT AREA</span><ChevronRight size={13} /><b>{section}</b></div><div className="client-top-right"><span className="client-secure"><i /> ACCOUNT SECURE</span><Avatar user={{ ...initialUser, ...profile }} size="small" onClick={() => { setSection('Profile Settings'); setAvatarOpen(true); }} /></div></div>
      <div className="client-main"><div className="client-mobile-nav"><label>CLIENT AREA<select value={section} onChange={(event)=>setSection(event.target.value as ClientSection)}>{nav.map(([label])=><option key={label} value={label}>{label}</option>)}</select><ChevronDown/></label></div><div className="client-heading"><div><span className="section-kicker">PURRLIX / CLIENT AREA</span><h1>{section === 'Overview' ? `Good to see you, ${profile.name.split(' ')[0]}.` : section}</h1><p>{section === 'Overview' ? 'Your services, billing, and support in one place.' : section === 'My Servers' ? 'See what you own, where it runs, and when it renews.' : section === 'Invoices' ? 'Your monthly charges and payment records.' : section === 'Order Tracker' ? 'Follow the progress of your latest orders.' : section === 'Support Tickets' ? 'Get help from the Purrlix team.' : 'Manage the details connected to your account.'}</p></div><button className="button button-fire" onClick={() => navigate('minecraft')}>Order new server <ArrowRight size={14} /></button></div>
      {error && <div className="client-alert error"><CircleHelp />{error}<button onClick={refresh}>Try again</button></div>}{ticketSuccess && <div className="client-alert success"><CheckCircle2 />{ticketSuccess}<button onClick={() => setTicketSuccess('')}><X size={14} /></button></div>}
      {loading && !data ? <div className="client-loading"><i /> Loading your client area…</div> : <>
      {section === 'Overview' && <>
        <div className="client-welcome"><div className="client-welcome-orb"><Avatar user={{ ...initialUser, ...profile }} size="large" onClick={() => { setSection('Profile Settings'); setAvatarOpen(true); }} /></div><div><span className="section-kicker">YOUR PURRLIX ACCOUNT{initialUser.email === 'demo@purrlix.gg' ? ' · SHOWCASE' : ''}</span><h2>Everything you run,<br /><em>at a glance.</em></h2><p>{initialUser.email === 'demo@purrlix.gg' ? 'Showcase records demonstrate the client area. They are sample data, not paid customer services.' : 'Manage hosting, follow orders, and keep your billing details current.'}</p></div><div className="client-welcome-meta"><span>MEMBER SINCE</span><b>{dateLabel(initialUser.createdAt)}</b></div></div>
        <div className="client-stat-grid"><article><span><Server /></span><small>ACTIVE SERVICES</small><strong>{activeServers}</strong><i>{servers.length} total services</i></article><article><span><BadgeDollarSign /></span><small>PAID INVOICES</small><strong>{paidCount}</strong><i>{invoices.length} total invoices</i></article><article><span><CalendarDays /></span><small>NEXT RENEWAL</small><strong className="client-stat-date">{servers.length ? dateLabel(servers.slice().sort((a,b)=>a.renewalAt.localeCompare(b.renewalAt))[0].renewalAt) : '—'}</strong><i>{servers.length ? 'Upcoming service date' : 'No services yet'}</i></article><article><span><Headphones /></span><small>OPEN TICKETS</small><strong>{openTickets}</strong><i>{tickets.length} total requests</i></article></div>
        <div className="client-overview-grid"><section className="client-card"><div className="client-card-head"><div><span className="section-kicker">YOUR SERVICES</span><h3>Active servers</h3></div><button className="client-text-button" onClick={() => setSection('My Servers')}>View all <ArrowRight /></button></div>{servers.length ? servers.slice(0,3).map((server) => <ServerRow key={server.id} server={server} onManage={() => setManageServer(server)} />) : <EmptyState icon={<Server />} title="Your first server starts here." copy="Choose Minecraft, bot hosting, or a cloud VPS plan to get started." action="Explore plans" onClick={() => navigate('minecraft')} />}</section><section className="client-card"><div className="client-card-head"><div><span className="section-kicker">RECENT BILLING</span><h3>Latest invoices</h3></div><button className="client-text-button" onClick={() => setSection('Invoices')}>View all <ArrowRight /></button></div>{invoices.length ? invoices.slice(0,4).map((item) => <InvoiceRow key={item.id} item={item} onClick={() => setInvoice(item)} />) : <EmptyState icon={<FileText />} title="No invoices yet." copy="Invoices will appear here once you place an order." action="Browse hosting" onClick={() => navigate('minecraft')} />}</section></div>
        {cart.length > 0 && <section className="client-card client-cart-card"><div className="client-card-head"><div><span className="section-kicker">READY WHEN YOU ARE</span><h3>{cart.length} plan{cart.length === 1 ? '' : 's'} in your cart</h3></div><strong>{money(displayCurrency, cart.reduce((sum, line) => sum + convertAmount(line.price, line.currency, displayCurrency) * line.quantity, 0))}<small>/mo</small></strong></div><p>Verify your Gmail, redeem any promo code, and pay via UPI or Crypto. You will receive an email link to set your Panel ID &amp; password after purchase.</p><div className="client-order-controls"><button className="button button-fire" onClick={() => navigate('checkout')}>Proceed to Checkout <ArrowRight size={14} /></button></div></section>}
      </>}
      {section === 'My Servers' && <><div className="client-toolbar"><div className="client-filter-pills">{['All','Minecraft','Bots','Cloud VPS'].map((item)=><button key={item} className={filter===item?'selected':''} onClick={()=>setFilter(item)}>{item}</button>)}</div><label className="client-search"><Search /><input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Search your servers" /></label></div><div className="client-server-list">{filteredServers.length ? filteredServers.map((server)=><ServerCard key={server.id} server={server} onManage={()=>setManageServer(server)} />) : <EmptyState icon={<Server />} title="No active services yet." copy="Servers appear in My Services automatically once your payment is confirmed." action="Browse services" onClick={()=>navigate('minecraft')} />}</div></>}
      {section === 'Invoices' && <><div className="client-toolbar"><div className="client-filter-pills">{['All','PAID','PENDING','EXPIRED'].map((item)=><button key={item} className={filter===item?'selected':''} onClick={()=>setFilter(item)}>{item === 'All' ? item : item[0]+item.slice(1).toLowerCase()}</button>)}</div><label className="client-search"><Search /><input value={search} onChange={(e)=>setSearch(e.target.value)} placeholder="Search invoice, service" /></label></div><div className="client-table-wrap"><table className="client-table"><thead><tr><th>INVOICE</th><th>DATE</th><th>SERVICE</th><th>METHOD</th><th>STATUS</th><th>AMOUNT</th><th /></tr></thead><tbody>{filteredInvoices.map((item)=><tr key={item.id}><td><b>{item.invoiceNo}</b></td><td>{dateLabel(item.createdAt)}</td><td>{item.description}</td><td>{item.method}</td><td><StatusPill status={item.status} /></td><td><strong>{money(item.currency as DisplayCurrency,item.amount)}</strong></td><td>{item.status === 'PAID' ? <button className="client-text-button" onClick={()=>setInvoice(item)}>Tax Invoice</button> : item.orderNo ? <button className="client-text-button" onClick={()=>onOpenPayLink(item.orderNo!)}>Pay Now</button> : <button className="client-text-button" onClick={()=>setInvoice(item)}>Details</button>}</td></tr>)}</tbody></table>{!filteredInvoices.length&&<EmptyState icon={<FileText />} title="No matching invoices." copy="When an order is placed, its invoice is listed here." />}</div></>}
      {section === 'Order Tracker' && <div className="client-order-list">{orders.length ? orders.map((order)=>{const stage=order.status==='ACTIVE'?4:order.status==='PROVISIONING'?3:order.status==='PAYMENT_CONFIRMED'?2:1;return <article className="client-card order-track-card" key={order.id}><div className="client-card-head"><div><span className="section-kicker">{order.orderNo} · {dateLabel(order.createdAt)}</span><h3>{order.description}</h3></div><StatusPill status={order.status.replace('_',' ')} /></div><div className="order-progress">{['Order placed','Payment confirmed','Server provisioning','Active & ready'].map((label,index)=><div className={index<stage?'done':''} key={label}><i>{index<stage?<Check size={12}/>:index+1}</i><span>{label}</span></div>)}</div><div className="order-track-foot"><p className="client-muted">{order.status==='ACTIVE' ? `Confirmed & active · Ref: ${order.paymentRef || 'Verified'}` : order.status==='EXPIRED' ? 'This payment window expired.' : 'Awaiting automated payment confirmation. Server credentials unlock as soon as payment settles.'}</p>{order.status==='PENDING_PAYMENT' && <button type="button" className="button button-fire" onClick={()=>onOpenPayLink(order.orderNo)}>Open Payment Page <ArrowUpRight size={14}/></button>}</div></article>}) : <EmptyState icon={<Activity />} title="No orders to track." copy="An order tracker appears here once you submit a plan from your cart." action="Browse plans" onClick={()=>navigate('minecraft')} />}</div>}
      {section === 'Support Tickets' && <><div className="client-card ticket-intro"><div><span className="section-kicker">PURRLIX SUPPORT</span><h3>What can we help with?</h3><p>Open a request and link it to one of your services.</p></div><button className="button button-fire" onClick={()=>{setTicketError('');setTicketPrefill({subject:'',category:'Technical',serverName:''});setTicketOpen(true)}}><Plus size={15}/> Create new ticket</button></div><div className="client-filter-pills ticket-status-filters">{['All','Open','Resolved'].map((item)=><button key={item} className={filter===item?'selected':''} onClick={()=>setFilter(item)}>{item}</button>)}</div><div className="client-ticket-list">{filteredTickets.length ? filteredTickets.map((ticket)=><article className="client-card client-ticket" key={ticket.id}><div className="ticket-icon"><Ticket /></div><div><small>{ticket.ticketNo} · {ticket.category} · {dateLabel(ticket.createdAt)}</small><h3>{ticket.subject}</h3><p>{ticket.details}</p>{ticket.serverName&&<span className="ticket-server-link"><Server size={12}/>{ticket.serverName}</span>}</div><StatusPill status={ticket.status}/></article>) : <EmptyState icon={<Ticket />} title="No support tickets." copy="If you need us, create a ticket and include the service you need help with." action="Create a ticket" onClick={()=>setTicketOpen(true)} />}</div></>}
      {section === 'Profile Settings' && <div className="client-settings-grid"><form className="client-card client-settings-form" onSubmit={saveProfile}><div className="client-card-head"><div><span className="section-kicker">ACCOUNT PROFILE</span><h3>Personal details</h3></div></div><div className="client-profile-edit"><Avatar user={{ ...initialUser, ...profile }} size="large" onClick={()=>setAvatarOpen(true)}/><button type="button" className="client-text-button" onClick={()=>setAvatarOpen(true)}>Edit avatar <Pencil size={13}/></button><span>JPG, PNG, WEBP or GIF · max 1 MB</span></div><label>Display name<input required maxLength={80} value={profile.name} onChange={(e)=>setProfile({...profile,name:e.target.value})}/></label><label>Account email<input disabled value={initialUser.email}/><small>Login email is fixed for this account.</small></label><label>Discord username<input maxLength={80} value={profile.discordName} onChange={(e)=>setProfile({...profile,discordName:e.target.value})} placeholder="name or username"/></label><label>Billing email<input required type="email" value={profile.billingEmail} onChange={(e)=>setProfile({...profile,billingEmail:e.target.value})}/></label><label>Default currency<select value={profile.currency} onChange={(e)=>setProfile({...profile,currency:e.target.value})}>{currencyOptions.map((item)=><option key={item.code} value={item.code}>{item.flag} {item.country} · {item.code}</option>)}</select></label><div className="client-toggle-row"><span><b>Renewal reminders</b><small>Get a reminder before a service renews.</small></span><button type="button" className={`client-toggle ${profile.renewalReminders?'on':''}`} aria-pressed={profile.renewalReminders} onClick={()=>setProfile({...profile,renewalReminders:!profile.renewalReminders})}/></div><div className="client-toggle-row"><span><b>Order notifications</b><small>Updates when your order changes status.</small></span><button type="button" className={`client-toggle ${profile.orderNotifications?'on':''}`} aria-pressed={profile.orderNotifications} onClick={()=>setProfile({...profile,orderNotifications:!profile.orderNotifications})}/></div>{profileError&&<p className="auth-error">{profileError}</p>}{profileMessage&&<p className="client-success-message">{profileMessage}</p>}<button className="button button-fire" type="submit"><Save size={14}/> Save profile</button></form><div className="client-security-column"><form className="client-card client-settings-form" onSubmit={changePassword}><div className="client-card-head"><div><span className="section-kicker">SECURITY</span><h3>Change password</h3></div><KeyRound /></div><label>Current password<input type="password" required minLength={1} value={currentPassword} onChange={(e)=>setCurrentPassword(e.target.value)}/></label><label>New password<input type="password" required minLength={10} maxLength={128} value={newPassword} onChange={(e)=>setNewPassword(e.target.value)} placeholder="At least 10 characters"/></label>{passwordError&&<p className="auth-error">{passwordError}</p>}{passwordMessage&&<p className="client-success-message">{passwordMessage}</p>}<button className="button button-outline" type="submit">Update password</button><div className="client-toggle-row client-2fa-row"><span><b>Two-factor verification</b><small>{twoFactor?'Enabled for this account.':'Extra sign-in protection.'}</small></span><button type="button" disabled className={`client-toggle ${twoFactor?'on':''}`} aria-pressed={twoFactor} aria-label="Two-factor verification not configured"/></div><p className="client-muted">Two-factor setup will be available when account verification is added.</p></form><div className="client-card client-promo-card"><span className="section-kicker">PROMO REDEMPTION</span><h3><Tag size={15}/> Redeem a coupon code</h3><div className="px-inline-row"><input placeholder="ENTER CODE" value={promoCode} onChange={(e)=>setPromoCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g,'').slice(0,24))}/><button type="button" className="button button-fire px-inline-btn" disabled={promoBusy} onClick={async()=>{setPromoFeedback('');if(!promoCode.trim()){setPromoFeedback('Enter a coupon code first.');return;}setPromoBusy(true);try{const r=await fetch('/api/coupons/validate',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json'},body:JSON.stringify({code:promoCode.trim()})});const d=await r.json() as {valid?:boolean;code?:string;summary?:string;appliesTo?:string;error?:string};if(!r.ok||!d.valid||!d.code)throw new Error(d.error||'Invalid coupon.');try{localStorage.setItem('purrlix-coupon-code',d.code);}catch{}setPromoFeedback(`${d.code} redeemed (${d.summary} · ${d.appliesTo}) — auto-applies at checkout.`);}catch(err){setPromoFeedback(err instanceof Error?err.message:'Invalid coupon.');}finally{setPromoBusy(false);}}}>{promoBusy?'Checking…':'Redeem'}</button></div><small className={promoFeedback.includes('redeemed') ? 'client-success-message' : ''}>{promoFeedback || 'Valid coupons auto-apply at checkout.'}</small><button className="client-signout" onClick={onLogout}><LogOut size={15}/>Sign out of Purrlix</button></div></div></div>}
      {section === 'Admin Queue' && canViewAdmin && <AdminQueuePage isSignedIn onRequireLogin={() => navigate('login')} onOpenPayLink={onOpenPayLink} embedded />}
      </>}
      </div>
    </div>
    {avatarOpen && <div className="client-modal-backdrop" onClick={()=>setAvatarOpen(false)}><section className="client-modal avatar-modal" role="dialog" aria-modal="true" aria-label="Edit profile avatar" onClick={(e)=>e.stopPropagation()}><div className="client-modal-head"><div><span className="section-kicker">PROFILE IMAGE</span><h2>Edit avatar</h2></div><button onClick={()=>setAvatarOpen(false)} aria-label="Close"><X/></button></div><div className="avatar-gallery">{avatarPresets.map((preset)=><button key={preset} className={profile.avatar===`preset:${preset}`?'selected':''} onClick={()=>setProfile({...profile,avatar:`preset:${preset}`})} aria-label={`Choose ${preset} avatar`}><span className={`client-avatar avatar-normal avatar-preset-${preset}`}><i/></span></button>)}</div><label className="client-upload-button"><Upload size={15}/> Upload image<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e)=>uploadAvatar(e.target.files?.[0])}/></label><label className="client-modal-label">Paste an image URL<input type="url" value={avatarUrl} onChange={(e)=>setAvatarUrl(e.target.value)} placeholder="https://…"/></label><button className="button button-outline avatar-url-apply" onClick={()=>{if(/^https:\/\//i.test(avatarUrl))setProfile({...profile,avatar:avatarUrl});else setProfileError('Use a secure https image URL.')}}>Use image URL</button><div className="avatar-modal-preview"><Avatar user={{...initialUser,...profile}} size="large"/><span>{profile.name || 'Your initials'}<small>{profile.avatar?'Avatar selected':'Initials fallback'}</small></span></div><button className="button button-fire button-large" onClick={()=>{setAvatarOpen(false);void saveProfile(new Event('submit') as unknown as React.FormEvent)}}>Save avatar</button></section></div>}
    {ticketOpen&&<div className="client-modal-backdrop" onClick={()=>setTicketOpen(false)}><form className="client-modal" onSubmit={submitTicket} onClick={(e)=>e.stopPropagation()}><div className="client-modal-head"><div><span className="section-kicker">PURRLIX SUPPORT</span><h2>Create a ticket</h2></div><button type="button" onClick={()=>setTicketOpen(false)}><X/></button></div><label className="client-modal-label">Subject<input name="subject" required minLength={4} maxLength={120} defaultValue={ticketPrefill.subject} placeholder="What do you need help with?"/></label><label className="client-modal-label">Category<select name="category" defaultValue={ticketPrefill.category}><option>Technical</option><option>Billing</option><option>Upgrade</option><option>General</option></select></label><label className="client-modal-label">Related service<select name="serverName" defaultValue={ticketPrefill.serverName}><option value="">Not linked to a service</option>{servers.map((s)=><option key={s.id}>{s.name}</option>)}</select></label><label className="client-modal-label">Details<textarea name="details" required minLength={10} maxLength={5000} rows={5} placeholder="Share the details that will help us understand your request."/></label>{ticketError&&<p className="auth-error">{ticketError}</p>}<button className="button button-fire button-large" disabled={ticketBusy} type="submit">{ticketBusy?'Creating…':'Create ticket'} <ArrowRight size={15}/></button></form></div>}
    {manageServer&&<div className="client-modal-backdrop" onClick={()=>setManageServer(null)}><section className="client-modal" role="dialog" aria-modal="true" onClick={(e)=>e.stopPropagation()}><div className="client-modal-head"><div><span className="section-kicker">SERVICE MANAGEMENT</span><h2>{manageServer.name}</h2></div><button onClick={()=>setManageServer(null)}><X/></button></div><div className="px-prov-meta"><span>Address: <b>{manageServer.address || 'Assigned on activation'}</b></span>{manageServer.nodeName && <span>Node: <b>{manageServer.nodeName}</b></span>}{manageServer.panelUsername && <span>User: <b>{manageServer.panelUsername}</b></span>}</div>{manageServer.credentialsNote && <p className="client-muted">{manageServer.credentialsNote}</p>}<p className="client-muted">Choose an action below or open the control panel.</p><div className="manage-server-actions"><button onClick={()=>{setTicketPrefill({subject:`Renew ${manageServer.name}`,category:'Billing',serverName:manageServer.name});setManageServer(null);setTicketOpen(true)}}><RefreshCw/> Request renewal</button><button onClick={()=>{setTicketPrefill({subject:`Connection change for ${manageServer.name}`,category:'Technical',serverName:manageServer.name});setManageServer(null);setTicketOpen(true)}}><Network/> Request IP / port change</button><button onClick={()=>{setTicketPrefill({subject:`Upgrade ${manageServer.name}`,category:'Upgrade',serverName:manageServer.name});setManageServer(null);setTicketOpen(true)}}><ArrowUpRight/> Request an upgrade</button></div><div className="client-control-panel-note"><PanelTop/><span><b>Control panel access</b><small>Server controls open in the Purrlix service panel.</small></span><a href={manageServer.panelUrl || 'https://panel.purrlix.online/'} target="_blank" rel="noreferrer">Open panel <ArrowUpRight size={13}/></a></div></section></div>}
    {invoice&&<div className="client-modal-backdrop" onClick={()=>setInvoice(null)}><section className="client-modal invoice-modal" role="dialog" aria-modal="true" aria-label={`Invoice ${invoice.invoiceNo}`} onClick={(e)=>e.stopPropagation()}><div className="client-modal-head"><div><span className="section-kicker">PURRLIX BILLING</span><h2>Tax invoice</h2></div><button onClick={()=>setInvoice(null)}><X/></button></div><div className="invoice-print"><div className="invoice-brand"><Brand/><span><b>{invoice.invoiceNo}</b><small>{dateLabel(invoice.createdAt)}</small></span></div><div className="invoice-billed"><small>BILLED TO</small><b>{data?.user.name}</b><span>{data?.user.billingEmail || data?.user.email}</span></div><div className="invoice-line"><span>{invoice.description}<small>Monthly service · {invoice.method}</small></span><b>{money(invoice.currency as DisplayCurrency,invoice.amount)}</b></div><div className="invoice-total"><span>Total · {invoice.status}</span><strong>{money(invoice.currency as DisplayCurrency,invoice.amount)}</strong></div><small>Payment reference: {invoice.reference || 'Pending payment'}</small></div><div className="invoice-actions"><button className="button button-outline" onClick={()=>window.print()}><Download size={14}/> Print / Save PDF</button><button className="button button-fire" onClick={()=>downloadInvoice(invoice)}><Download size={14}/> Download HTML</button></div></section></div>}
  </section>;
}

function EmptyState({ icon, title, copy, action, onClick }: { icon: React.ReactNode; title: string; copy: string; action?: string; onClick?: () => void }) { return <div className="client-empty"><i>{icon}</i><h3>{title}</h3><p>{copy}</p>{action&&onClick&&<button className="client-text-button" onClick={onClick}>{action} <ArrowRight size={14}/></button>}</div>; }
function StatusPill({ status }: { status: string }) { const tone = /active|paid|ready|resolved/i.test(status)?'good':/pending|provision/i.test(status)?'waiting':/suspend|expire|unpaid/i.test(status)?'bad':'neutral'; return <span className={`client-status ${tone}`}><i/>{status}</span>; }
function ServerRow({ server, onManage }: { server: ClientServer; onManage: () => void }) { return <div className="client-server-row"><i className="client-service-icon">{server.service.toLowerCase().includes('minecraft')?<Gamepad2/>:server.service.toLowerCase().includes('bot')?<Bot/>:<Database/>}</i><div><b>{server.name}</b><small>{server.plan} · {server.location}</small></div><StatusPill status={server.status}/><button onClick={onManage} aria-label="Manage server"><ChevronRight/></button></div>; }
function ServerCard({ server, onManage }: { server: ClientServer; onManage: () => void }) { return <article className="client-card client-server-card"><div className="client-server-card-head"><div className="client-service-icon">{server.service.toLowerCase().includes('minecraft')?<Gamepad2/>:server.service.toLowerCase().includes('bot')?<Bot/>:<Database/>}</div><div><small>{server.service}{server.nodeName ? ` · ${server.nodeName}` : ''}</small><h3>{server.name}</h3><span>{server.plan} · {server.location}</span></div><StatusPill status={server.status}/></div><div className="client-specs"><span><b>{server.ram}</b><small>MEMORY</small></span><span><b>{server.cpu}</b><small>CPU</small></span><span><b>{server.storage}</b><small>STORAGE</small></span></div><div className="client-server-meta"><span><small>CONNECTION ADDRESS</small><b>{server.address || 'Assigned after payment'}</b></span>{server.address&&<button onClick={()=>navigator.clipboard?.writeText(server.address)}><ClipboardList size={13}/> Copy</button>}<span><small>NEXT RENEWAL</small><b>{new Intl.DateTimeFormat(undefined,{dateStyle:'medium'}).format(new Date(server.renewalAt))}</b></span></div>{server.credentialsNote && <p className="client-muted px-server-cred-note">{server.credentialsNote}{server.panelUsername ? ` · User: ${server.panelUsername}` : ''}</p>}<div className="client-server-actions"><button className="button button-outline" onClick={onManage}>Manage / upgrade <Settings2 size={14}/></button>{server.panelUrl ? <a className="button button-fire" href={server.panelUrl} target="_blank" rel="noreferrer">Open control panel <ArrowUpRight size={14}/></a> : <button className="button button-fire" onClick={onManage}>Open control panel <ArrowUpRight size={14}/></button>}</div></article>; }
function InvoiceRow({ item, onClick }: { item: ClientInvoice; onClick: () => void }) { return <button className="client-invoice-row" onClick={onClick}><i><FileText/></i><span><b>{item.invoiceNo}</b><small>{item.description} · {new Intl.DateTimeFormat(undefined,{dateStyle:'medium'}).format(new Date(item.createdAt))}</small></span><StatusPill status={item.status}/><strong>{money(item.currency as DisplayCurrency,item.amount)}</strong><ChevronRight/></button>; }

function CommandPalette({ open, onClose, navigate }: { open: boolean; onClose: () => void; navigate: (v: View) => void }) {
  const [query, setQuery] = useState('');
  useEffect(() => { if (open) setQuery(''); }, [open]);
  if (!open) return null;
  const actions: Array<{ title: string; detail: string; view: View }> = [
    { title: 'Minecraft plans', detail: 'Browse tiers and locations', view: 'minecraft' },
    { title: 'Cloud VPS plans', detail: 'Premium and Budget VPS', view: 'vps' },
    { title: 'Bot hosting', detail: 'Paid plans by memory, CPU, and storage', view: 'bots' },
    { title: 'Free bot hosting', detail: 'Claim through Discord', view: 'free' },
    { title: 'Track your order', detail: 'Check payment & server activation', view: 'track-order' },
    { title: 'Admin Queue', detail: 'Manage orders & payment links', view: 'admin' },
    { title: 'Frequently asked questions', detail: 'Search hosting questions', view: 'home' },
  ];
  const filtered = actions.filter((action) => `${action.title} ${action.detail}`.toLowerCase().includes(query.toLowerCase()));
  return <div className="palette-backdrop" onClick={onClose}><div className="command-palette" role="dialog" aria-modal="true" aria-label="Search Purrlix" onClick={(event) => event.stopPropagation()}><div className="palette-input"><Search /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search plans, locations, help…" /><kbd>ESC</kbd></div><div className="palette-list">{filtered.map((action) => <button key={action.title} onClick={() => { onClose(); navigate(action.view); if (action.title.includes('Frequently')) window.setTimeout(() => document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' }), 100); }}><span><b>{action.title}</b><small>{action.detail}</small></span><ArrowRight /></button>)}{filtered.length === 0 && <p>No matching Purrlix page.</p>}</div><div className="palette-foot"><span><Command /> Quick navigation</span><span>↑ ↓ to browse · ESC to close</span></div></div></div>;
}

function ServiceHero({ label, title, copy, badges, className = '' }: { label: string; title: React.ReactNode; copy: string; badges: string[]; className?: string }) {
  return <section className={`service-hero page-width ${className}`}><div className="eyebrow"><span className="pulse" /> PURRLIX <span className="eyebrow-divider">/</span> {label}</div><h1>{title}</h1><p>{copy}</p><div className="service-badges">{badges.map((b) => <span key={b}>{b}</span>)}</div></section>;
}

function PlanCard({ name, price, currency = 'USD', specs, features = [], popular = false, note, toneIndex = 0, onAdd, onCheckout, discordHref }: { name: string; price: string | number; currency?: DisplayCurrency; specs: Array<[string, string | React.ReactNode]>; features?: string[]; popular?: boolean; note?: string; toneIndex?: number; onAdd?: () => void; onCheckout?: () => void; discordHref?: string }) {
  const priceLabel = money(currency, typeof price === 'number' ? price : Number(price));
  const palettes = ['orchid', 'cyan', 'rose', 'amber', 'mint', 'blue'];
  const tone = palettes[toneIndex % palettes.length];
  const rank = String(toneIndex + 1).padStart(2, '0');
  return <article className={`plan-card plan-tone-${tone}${popular ? ' plan-popular' : ''} reveal`}><div className="plan-card-head"><span className="plan-rank"><b>{rank}</b><small>PLAN</small></span><div className="plan-heading"><div className="plan-kicker">PURRLIX MONTHLY</div><h3>{name}</h3></div>{popular && <span className="plan-popular-mark">POPULAR</span>}</div><div className="plan-price-line"><div className="plan-price"><strong>{priceLabel}</strong><span>/mo</span></div>{note && <div className="plan-note">{note}</div>}</div><div className="plan-specs">{specs.map(([label, value], index) => <div className={`plan-spec plan-spec-${index + 1}`} key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>{features.length > 0 && <ul className="plan-features">{features.map((feature) => <li key={feature}><Check size={14} />{feature}</li>)}</ul>}<div className="plan-actions px-plan-actions">{discordHref ? <a href={discordHref} target="_blank" rel="noreferrer" className="button button-fire plan-order">Order on Discord <ArrowUpRight size={14} /></a> : <>{onAdd && <button type="button" onClick={onAdd} className="button button-outline px-plan-cart-btn" aria-label={`Add ${name} to cart`} title="Add to cart"><Plus size={14} /></button>}<button onClick={onCheckout} className="button button-fire plan-order">Select {name} <ArrowRight size={14} /></button></>}</div></article>;
}

function MinecraftPage({ displayCurrency }: { displayCurrency: DisplayCurrency }) {
  const [tier, setTier] = useState<MinecraftTier>('budget');
  const [location, setLocation] = useState(minecraftPlans.budget.locations[0]);
  const [advisorOpen, setAdvisorOpen] = useState(false);
  const [serverType, setServerType] = useState('Survival / SMP');
  const [playerCount, setPlayerCount] = useState('Up to 10');
  const [priority, setPriority] = useState<MinecraftTier>('budget');
  const info = minecraftPlans[tier];
  const monthlyFee = tier === 'deluxe' ? 100 : 50;
  const startingPrice = money(displayCurrency, convertAmount(minecraftPriceInr(info.prices[0], monthlyFee), 'INR', displayCurrency));
  const chooseTier = (next: MinecraftTier) => { setTier(next); setLocation(minecraftPlans[next].locations[0]); };
  return <>
    <header className="mc-page-head page-width">
      <div className="eyebrow"><span className="pulse" /> PURRLIX <span className="eyebrow-divider">/</span> MINECRAFT HOSTING</div>
      <div className="mc-title-row"><div><h1>PREMIUM <span className="fire-text">MINECRAFT</span> HOSTING</h1><p>Pick a node tier, compare real resources, and choose a location. Order exclusively through our Discord server.</p></div><a className="button button-outline" href="#mc-plans">Compare plan features <ArrowDown size={15} /></a></div>
      <div className="mc-overview-line"><span><b>CPU:</b> {info.cpu}</span><span><b>LOCATIONS:</b> {info.locations.join(' · ')}</span><span className="mc-from"><b>FROM</b> {startingPrice}/mo</span></div>
      <div className="mc-reseller-note"><BadgeCheck size={15} /><span><strong>Discord-only ordering · Resold service.</strong> Minecraft servers run on supplier infrastructure and are ordered through Discord.</span></div>
    </header>
    <section className="mc-catalog page-width">
      <div className="tier-switch mc-tier-switch" role="tablist" aria-label="Minecraft plan tiers">{(Object.keys(minecraftPlans) as MinecraftTier[]).map((key) => { const plan = minecraftPlans[key]; const fee = key === 'deluxe' ? 100 : 50; const icon = key === 'budget' ? <Package size={17} /> : key === 'performance' ? <Activity size={17} /> : <Sparkles size={17} />; return <button role="tab" aria-selected={tier === key} className={tier === key ? 'tier-active' : ''} key={key} onClick={() => chooseTier(key)}><i className="mc-tier-icon">{icon}</i><span className="mc-tier-copy"><strong>{plan.label}</strong><small>from {money(displayCurrency, convertAmount(minecraftPriceInr(plan.prices[0], fee), 'INR', displayCurrency))}/mo · {plan.summary}</small></span></button>; })}</div>
      <div className="mc-help-bar"><span className="mc-help-icon"><Sparkles size={16} /></span><div><strong>Not sure what you need?</strong><small>Answer three quick questions and we’ll suggest a plan.</small></div><button className="button button-fire" onClick={() => setAdvisorOpen((open) => !open)}>{advisorOpen ? 'Close guide' : 'Help me choose'} <ArrowRight size={14} /></button></div>
      {advisorOpen && <div className="mc-advisor"><label>Server type<select value={serverType} onChange={(event) => setServerType(event.target.value)}><option>Survival / SMP</option><option>Modded server</option><option>Multi-server network</option></select></label><label>Expected players<select value={playerCount} onChange={(event) => setPlayerCount(event.target.value)}><option>Up to 10</option><option>10–30</option><option>30+</option></select></label><label>What matters most?<select value={priority} onChange={(event) => setPriority(event.target.value as MinecraftTier)}><option value="budget">Best value</option><option value="performance">Faster CPUs</option><option value="deluxe">Top-end Ryzen</option></select></label><button className="button button-outline" onClick={() => { chooseTier(priority); setAdvisorOpen(false); document.getElementById('mc-plans')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}>Show my {minecraftPlans[priority].label} match <ArrowRight size={14} /></button><span className="mc-advisor-hint">{serverType} · {playerCount} players</span></div>}
      <div className="tier-details mc-tier-details"><div className="tier-hardware"><span className="section-kicker">{info.label.toUpperCase()} NODES</span><h2>{info.cpu}</h2><p><Globe2 size={15} /> {location} · {info.locations.length} {info.locations.length === 1 ? 'location' : 'locations'}</p><div className="tier-includes"><span><Check size={14} />Backups every 6 hours</span><span><Check size={14} />Free subdomain</span><span><Shield size={14} />DDoS protection</span></div></div><div className="location-chooser"><div className="location-chooser-head"><span className="section-kicker">SERVER LOCATION</span><span>Choose your region</span></div><div className="location-options mc-location-options" role="group" aria-label="Choose Minecraft server location">{info.locations.map((place) => { const display = locationPresentation(place, `${info.label} nodes`); return <button type="button" key={place} className={`location-option${location === place ? ' location-option-active' : ''}`} aria-pressed={location === place} onClick={() => setLocation(place)}><span className="location-flag"><LocationFlag place={place} /></span><span className="location-copy"><strong>{display.country}</strong><small>{display.detail}</small></span><i className="location-radio" /></button>; })}</div></div></div>
      <div className="plan-grid mc-plan-grid" id="mc-plans">{info.names.map((name, idx) => { const [ram, cpu, storage] = mcResources[idx]; const totalPrice = minecraftPriceInr(info.prices[idx], monthlyFee); return <PlanCard key={name} name={name} currency={displayCurrency} price={convertAmount(totalPrice, 'INR', displayCurrency)} popular={idx === 1} toneIndex={idx} specs={[["Memory", `${ram} GB`], ["CPU", `${cpu}%`], ["Storage", `${storage} GB`], ["Location", <span className="plan-location-value"><LocationFlag place={location} />{location}</span>]]} features={["Backups every 6 hours", "Free subdomain", "DDoS protection"]} discordHref={DISCORD} />; })}</div>
      <div className="service-bottom-cta mc-bottom-cta"><div><h3>Ready to order your Minecraft server?</h3><p>Minecraft servers can only be purchased through our Discord community.</p></div><a className="button button-fire button-large" href={DISCORD} target="_blank" rel="noreferrer">Order on Discord <ArrowUpRight size={16} /></a></div>
    </section>
  </>;
}

function VpsPage({ displayCurrency }: { displayCurrency: DisplayCurrency }) {
  const [tier, setTier] = useState<VpsTier>('premium');
  const [location, setLocation] = useState('Mumbai, India');
  const budget = tier === 'budget';
  const budgetRegions: Array<{ place: string; cpu: string; outOfStock?: boolean }> = [
    { place: 'India', cpu: 'Intel Xeon v2' },
    { place: 'USA', cpu: 'Intel Platinum 8160' },
    { place: 'Thailand', cpu: 'Out of Stock', outOfStock: true },
  ];
  const locations = budget ? budgetRegions : [{ place: 'Mumbai, India', cpu: 'Intel Xeon Gold 6138' }];
  const cpuLabel = !budget ? 'Intel Xeon Gold 6138' : location === 'USA' ? 'Intel Platinum 8160' : 'Intel Xeon v2';
  const chooseTier = (next: VpsTier) => { setTier(next); setLocation(next === 'budget' ? 'India' : 'Mumbai, India'); };
  return <>
    <ServiceHero className="vps-hero" label="CLOUD VPS HOSTING" title={<>Performance for<br /><span className="fire-text">what comes next.</span></>} copy="Compare monthly VPS plans by region, processor, memory, core count and NVMe storage. Cloud VPS plans are ordered exclusively through Discord." badges={budget ? [cpuLabel, 'India: Xeon v2 · USA: Platinum 8160', 'Thailand: Out of Stock'] : ['Intel Xeon Gold 6138', '1 Gbps network', 'Order via Discord']} />
    <section className="section page-width vps-catalog-section">
      <div className="tier-switch vps-switch" role="tablist" aria-label="VPS plan groups">
        <button role="tab" aria-selected={!budget} className={!budget ? 'tier-active' : ''} onClick={() => chooseTier('premium')}><strong>Premium VPS</strong><span>Mumbai · Intel Xeon Gold 6138</span></button>
        <button role="tab" aria-selected={budget} className={budget ? 'tier-active' : ''} onClick={() => chooseTier('budget')}><strong>Budget VPS</strong><span>India (Xeon v2) &amp; USA (Platinum 8160) · Thailand Out of Stock</span></button>
      </div>
      <div className="tier-details vps-tier-details">
        <div className="vps-tier-copy"><span className="section-kicker">{budget ? 'BUDGET VPS' : 'PREMIUM VPS'}</span><h2>{budget ? 'Choose a budget VPS location.' : 'Reliable power from Mumbai.'}</h2><p><Network size={15} /> {budget ? `${cpuLabel} · 200 Mbps to 1 Gbps network` : 'Intel Xeon Gold 6138 · 1 Gbps network'}</p></div>
        <div className="vps-location-chooser"><div className="location-chooser-head"><span className="section-kicker">SERVER LOCATION</span><span>{budget ? '2 available · Thailand out of stock' : '1 location · select a region'}</span></div><div className="location-options vps-location-options" role="group" aria-label="Choose VPS server location">{locations.map((item) => { const display = locationPresentation(item.place, item.cpu); const isOut = Boolean(item.outOfStock); const isSelected = !isOut && location === item.place; return <button type="button" key={item.place} disabled={isOut} className={`location-option${isSelected ? ' location-option-active' : ''}${isOut ? ' location-option-disabled' : ''}`} aria-pressed={isSelected} onClick={() => { if (!isOut) setLocation(item.place); }}><span className="location-flag"><LocationFlag place={item.place} /></span><span className="location-copy"><strong>{display.country}</strong><small>{isOut ? 'Currently unavailable' : item.cpu}</small></span>{isOut ? <span className="location-out-badge">Out of Stock</span> : <i className="location-radio" />}</button>; })}</div><div className="tier-extra"><span>{cpuLabel}</span><span>NVMe storage</span><span>Order via Discord</span></div></div>
      </div>
      <div className="plan-grid">{vpsPlans.map((plan, idx) => { const priceInr = budget ? plan.budget : plan.regular; return <PlanCard key={plan.name} name={plan.name} toneIndex={idx} currency={displayCurrency} price={convertAmount(priceInr, 'INR', displayCurrency)} specs={[["Memory", `${plan.ram} GB`], ["CPU cores", `${plan.cores}`], ["NVMe storage", `${plan.disk} GB`], ["Processor", cpuLabel], ["Location", <span className="plan-location-value"><LocationFlag place={location} />{location}</span>]]} discordHref={DISCORD} />; })}</div>
      <div className="service-bottom-cta"><div><h3>Ready to order your Cloud VPS?</h3><p>Cloud VPS plans can only be purchased through our Discord server.</p></div><a className="button button-fire button-large" href={DISCORD} target="_blank" rel="noreferrer">Order on Discord <ArrowUpRight size={16} /></a></div>
    </section>
  </>;
}

function BotsPage({ freeOnly = false, addToCart, checkout, displayCurrency }: { freeOnly?: boolean; addToCart: (line: CartSelection) => void; checkout: (line: CartSelection) => void; displayCurrency: DisplayCurrency }) {
  const [runtime, setRuntime] = useState<BotRuntime>('Node.js');
  const runtimeSlug = runtime.toLowerCase().replace(/[^a-z0-9]/g, '');
  return <>
    <ServiceHero label={freeOnly ? 'FREE BOT HOSTING' : 'DISCORD BOT HOSTING'} title={freeOnly ? <>Your bot’s first home.<br /><span className="fire-text">Free 1 GB RAM.</span></> : <>Bots built to<br /><span className="fire-text">stay online.</span></>} copy={freeOnly ? 'Claim the free bot hosting offer through the Purrlix Discord community.' : 'Choose your bot runtime (Node.js, Python, Java, Go, or Bun) on America-based Intel Platinum 8160 nodes with instant panel auto-creation.'} badges={freeOnly ? ['1 GB RAM · Free', 'Node.js · Python · Java', 'Claim through Discord'] : ['America region', 'Intel Platinum 8160', 'Auto-created on payment']} />
    <section className="section section-compact page-width">
      {freeOnly ? (
        <>
          <div className="free-spotlight"><span className="popular-pill">MOST POPULAR</span><div className="free-spotlight-copy"><span className="free-badge"><i /> 100% FREE</span><span className="section-kicker">FREE BOT PLAN</span><h2>Launch your first bot.</h2><p>One gigabyte of RAM. Join Discord to request the free bot server.</p><div className="feature-check-grid">{['1 GB RAM', 'Shared vCPU', 'Node.js', 'Python', 'Java', 'Easy control panel'].map((x) => <span key={x}><Check size={15} />{x}</span>)}</div><a className="button button-fire button-large" href={DISCORD} target="_blank" rel="noreferrer">Claim Free Server on Discord <ArrowUpRight size={16} /></a></div><div className="free-ram"><Sparkles size={24} /><strong>1<span>GB</span></strong><small>RAM · FREE BOT OFFER<br />CLAIM THROUGH DISCORD</small><div className="ram-ring" /></div></div>
          <div className="service-bottom-cta"><div><h3>Want to claim your free bot server?</h3><p>Join Discord and ask the Purrlix team about the free offer.</p></div><a className="button button-fire button-large" href={DISCORD} target="_blank" rel="noreferrer">Join Discord <ArrowUpRight size={16} /></a></div>
        </>
      ) : (
        <>
          <SectionHeading eyebrow="PAID BOT HOSTING" title="Scale up when you need to." note="America · Intel Platinum 8160 · Auto-created on payment." />
          <div className="bot-config-row"><div className="location-chooser bot-location-chooser"><div className="location-chooser-head"><span className="section-kicker">SERVER LOCATION</span><span>Dedicated bot region</span></div><div className="location-option location-option-active bot-location-card"><span className="location-flag"><LocationFlag place="America" /></span><span className="location-copy"><strong>America</strong><small>Intel Platinum 8160 nodes</small></span><i className="location-radio" /></div></div><div className="location-chooser bot-runtime-chooser"><div className="location-chooser-head"><span className="section-kicker">BOT RUNTIME / LANGUAGE</span><span>Choose your stack</span></div><div className="bot-runtime-options" role="group" aria-label="Choose bot runtime">{botRuntimes.map((rt) => <button type="button" key={rt.id} className={`location-option bot-runtime-option${runtime === rt.id ? ' location-option-active' : ''}`} aria-pressed={runtime === rt.id} onClick={() => setRuntime(rt.id)}><span className="location-flag"><Terminal size={16} /></span><span className="location-copy"><strong>{rt.label}</strong><small>{rt.detail}</small></span><i className="location-radio" /></button>)}</div></div></div>
          <div className="plan-grid bot-plan-grid">{botPlans.map((plan, idx) => { const line: CartSelection = { key: `bot-${plan.name.toLowerCase()}-${runtimeSlug}`, catalogKey: `bot-${plan.name.toLowerCase()}`, runtime, options: [`Runtime: ${runtime}`], title: `Bot ${plan.name}`, service: 'Bot Hosting', price: plan.price, currency: 'INR', location: 'America', term: 1 }; return <PlanCard key={plan.name} name={plan.name} currency={displayCurrency} price={convertAmount(plan.price, 'INR', displayCurrency)} toneIndex={idx} popular={plan.name === 'Standard'} specs={[["Memory", `${plan.ram} GB`], ["CPU", `${plan.cpu}%`], ["Storage", `${plan.disk} GB`], ["Processor", "Intel Platinum 8160"], ["Runtime", runtime], ["Location", <span className="plan-location-value"><LocationFlag place="America" />America</span>]]} onAdd={() => addToCart(line)} onCheckout={() => checkout(line)} />; })}</div>
          <div className="service-bottom-cta"><div><h3>Need more room for your bot?</h3><p>Pick your preferred runtime and plan above — your container auto-creates on payment.</p></div></div>
        </>
      )}
    </section>
  </>;
}

function Footer({ navigate, isAdmin }: { navigate: (v: View) => void; isAdmin: boolean }) {
  return <footer className="footer"><div className="page-width footer-main"><div className="footer-about"><Brand /><p>VPS, bot hosting, and reseller Minecraft hosting with monthly plan pricing.</p><a className="footer-discord" href={DISCORD} target="_blank" rel="noreferrer"><Globe2 size={16} /> Join 500+ Discord members <ArrowUpRight size={14} /></a></div><div className="footer-column"><h3>Explore hosting</h3>{([['home','Home'],['minecraft','Minecraft hosting'],['vps','VPS hosting'],['bots','Bot hosting'],['free','Free bot hosting'],['track-order','Track order']] as Array<[View,string]>).map(([id,label]) => <a href={`#${id}`} key={id} onClick={() => navigate(id)}>{label}</a>)}</div><div className="footer-column"><h3>Community</h3><a href={DISCORD} target="_blank" rel="noreferrer">Discord support ↗</a><a href="#faq" onClick={() => navigate('home')}>FAQ</a>{isAdmin && <a href="#admin" onClick={() => navigate('admin')}>Admin Queue</a>}</div></div><div className="page-width footer-bottom"><span>© 2026 Purrlix. All rights reserved.</span><span>Hosting plans · Monthly billing</span></div></footer>;
}

export function PurrlixSite() {
  const [view, setView] = useState<View>(() => getView());
  const [payOrderParam, setPayOrderParam] = useState<string>(() => getPayParam());
  const [setPasswordParams, setSetPasswordParams] = useState<{ token: string; email: string } | null>(() => getSetPasswordParams());
  const [returnToCheckout, setReturnToCheckout] = useState(false);
  const [trackOrderId, setTrackOrderId] = useState<string>('');
  const [activeOrderModal, setActiveOrderModal] = useState<PaymentOrderPayload | null>(null);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [demoLoginEnabled, setDemoLoginEnabled] = useState(false);
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [requireEmailVerification, setRequireEmailVerification] = useState(false);
  const [displayCurrency, setDisplayCurrency] = useState<DisplayCurrency>(() => { const saved = localStorage.getItem('purrlix-currency'); return currencyOptions.find((option) => option.code === saved)?.code ?? 'USD'; });
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<CartLine[]>(() => { try { return (JSON.parse(localStorage.getItem('purrlix-cart-v1') ?? '[]') as CartLine[]).filter((item) => item.service.toLowerCase().includes('bot')); } catch { return []; } });
  const [cartOpen, setCartOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const addToCart = (line: CartSelection) => { setCart((current) => { const existing = current.find((item) => item.key === line.key); return existing ? current.map((item) => item.key === line.key ? { ...item, quantity: item.quantity + 1 } : item) : [...current, { ...line, quantity: 1 }]; }); setCartOpen(true); };
  const changeQuantity = (key: string, delta: number) => setCart((current) => current.map((item) => item.key === key ? { ...item, quantity: item.quantity + delta } : item).filter((item) => item.quantity > 0));
  const updateCartLine = (lineKey: string, patch: Partial<CartLine>) => setCart((current) => current.map((item) => item.key === lineKey ? { ...item, ...patch } : item));
  const navigate = (next: View) => {
    if (payOrderParam || setPasswordParams) {
      setPayOrderParam('');
      setSetPasswordParams(null);
      history.replaceState(null, '', `/#${next === 'home' ? 'home' : next}`);
    }
    setView(next);
    const nextHash = next === 'home' ? '#home' : `#${next}`;
    if (window.location.hash !== nextHash) window.location.hash = nextHash;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setLoading(false);
  };
  const openPayLink = (orderNo: string) => {
    const clean = orderNo.trim().toUpperCase();
    history.pushState(null, '', `/?pay=${encodeURIComponent(clean)}`);
    setPayOrderParam(clean);
    setActiveOrderModal(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  const openTrackerForOrder = (orderNo: string) => {
    setTrackOrderId(orderNo.trim().toUpperCase());
    setActiveOrderModal(null);
    navigate('track-order');
  };
  const checkoutSelection = (line: CartSelection) => {
    setCart((current) => {
      const existing = current.find((item) => item.key === line.key);
      return existing ? current.map((item) => item.key === line.key ? { ...item, quantity: item.quantity + 1 } : item) : [...current, { ...line, quantity: 1 }];
    });
    navigate('checkout');
  };

  const logout = async () => {
    try { await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin', headers: purrlixAuthHeaders({ 'Content-Type': 'application/json' }), body: '{}' }); }
    finally { setPurrlixSessionToken(null); setAuthUser(null); navigate('login'); }
  };

  useEffect(() => {
    let active = true;
    fetch('/api/auth/me', { credentials: 'same-origin', headers: purrlixAuthHeaders() }).then((response) => response.json()).then((result: { user: AuthUser | null; sessionToken?: string; demoLoginEnabled?: boolean; smtpConfigured?: boolean; requireEmailVerification?: boolean }) => {
      if (active) {
        setAuthUser(result.user);
        if (result.user && result.sessionToken) setPurrlixSessionToken(result.sessionToken);
        else if (!result.user) setPurrlixSessionToken(null);
        setDemoLoginEnabled(Boolean(result.demoLoginEnabled));
        setSmtpConfigured(Boolean(result.smtpConfigured));
        setRequireEmailVerification(Boolean(result.requireEmailVerification));
      }
    }).catch(() => {
      // The account link stays available; the auth form explains if the API is offline.
    }).finally(() => { if (active) setAuthReady(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const onHash = () => { setPayOrderParam(getPayParam()); setSetPasswordParams(getSetPasswordParams()); setView(getView()); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    window.addEventListener('hashchange', onHash);
    window.addEventListener('popstate', onHash);
    const timer = window.setTimeout(() => setLoading(false), 650);
    return () => { window.removeEventListener('hashchange', onHash); window.removeEventListener('popstate', onHash); window.clearTimeout(timer); };
  }, []);

  useEffect(() => { try { localStorage.setItem('purrlix-cart-v1', JSON.stringify(cart)); } catch { /* Cart remains available for this session. */ } }, [cart]);
  useEffect(() => { try { localStorage.setItem('purrlix-currency', displayCurrency); } catch { /* Currency preference remains available for this session. */ } }, [displayCurrency]);
  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); setPaletteOpen((open) => !open); }
      if (event.key === 'Escape') { setPaletteOpen(false); setCartOpen(false); setActiveOrderModal(null); }
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, []);

  useEffect(() => {
    document.title = payOrderParam ? `Pay ${payOrderParam} | Purrlix` : setPasswordParams ? titles['set-password'].title : titles[view].title;
    const description = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    if (description) description.content = titles[view].description;
    const ogTitle = document.querySelector<HTMLMetaElement>('meta[property="og:title"]');
    const ogDescription = document.querySelector<HTMLMetaElement>('meta[property="og:description"]');
    if (ogTitle) ogTitle.content = titles[view].title;
    if (ogDescription) ogDescription.content = titles[view].description;
  }, [view, payOrderParam, setPasswordParams]);

  useEffect(() => {
    const nodes = document.querySelectorAll<HTMLElement>('.reveal');
    const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); }
    }), { threshold: 0.12 });
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [view, payOrderParam, setPasswordParams]);

  const content = useMemo(() => {
    if (payOrderParam) return <PaymentLinkPage orderNo={payOrderParam} onBackHome={() => navigate('home')} onOpenAccount={() => navigate('account')} onTrackOrder={openTrackerForOrder} />;
    if (setPasswordParams) return <SetPasswordPage email={setPasswordParams.email} token={setPasswordParams.token} onCompleted={(user) => { setAuthUser(user); setSetPasswordParams(null); navigate('account'); }} onBackToLogin={() => navigate('login')} />;
    if (view === 'minecraft') return <MinecraftPage displayCurrency={displayCurrency} />;
    if (view === 'vps') return <VpsPage displayCurrency={displayCurrency} />;
    if (view === 'bots') return <BotsPage addToCart={addToCart} checkout={checkoutSelection} displayCurrency={displayCurrency} />;
    if (view === 'free') return <BotsPage freeOnly addToCart={addToCart} checkout={checkoutSelection} displayCurrency={displayCurrency} />;
    if (view === 'track-order') return <TrackOrderPage initialOrderNo={trackOrderId} onResumePayment={openPayLink} onBrowsePlans={() => navigate('home')} />;
    if (view === 'checkout') return <CheckoutPage lines={cart} displayCurrency={displayCurrency} authUser={authUser} onUpdateLine={updateCartLine} onRequireAuth={(authMode) => { setReturnToCheckout(true); navigate(authMode); }} onAuthenticated={(user) => setAuthUser(user)} onOrderCreated={(order) => { setCart([]); setActiveOrderModal(order); }} onBack={() => navigate('home')} />;
    if (view === 'admin') return <AdminQueuePage isSignedIn={Boolean(authUser)} onRequireLogin={() => navigate('login')} onOpenPayLink={openPayLink} />;
    if (view === 'login' || (view === 'account' && !authUser)) return <AuthPage mode="login" demoLoginEnabled={demoLoginEnabled} smtpConfigured={smtpConfigured} requireEmailVerification={requireEmailVerification} onAuthenticated={(user) => { setAuthUser(user); if (returnToCheckout) { setReturnToCheckout(false); navigate('checkout'); } else { navigate('account'); } }} navigate={navigate} />;
    if (view === 'register') return <AuthPage mode="register" demoLoginEnabled={demoLoginEnabled} smtpConfigured={smtpConfigured} requireEmailVerification={requireEmailVerification} onAuthenticated={(user) => { setAuthUser(user); if (returnToCheckout) { setReturnToCheckout(false); navigate('checkout'); } else { navigate('account'); } }} navigate={navigate} />;
    if (view === 'account' && authUser) return <ClientArea user={authUser} onUserChange={setAuthUser} onLogout={logout} navigate={navigate} cart={cart} displayCurrency={displayCurrency} onOpenPayLink={openPayLink} />;
    return <Home navigate={navigate} addToCart={addToCart} displayCurrency={displayCurrency} />;
  }, [view, payOrderParam, setPasswordParams, returnToCheckout, trackOrderId, cart, checkoutSelection, displayCurrency, authUser, demoLoginEnabled, smtpConfigured, requireEmailVerification]);

  return <div className="site-shell"><div className={loading ? 'loader active' : 'loader'} aria-hidden={!loading}><div className="loader-logo"><img src="./purrlix-logo.png" alt="" /></div><span>PURRLIX</span><i /></div><div className="ambient-grid" /><EmberField /><Nav view={view} navigate={navigate} cartCount={cart.reduce((sum, line) => sum + line.quantity, 0)} displayCurrency={displayCurrency} setDisplayCurrency={setDisplayCurrency} openCart={() => setCartOpen(true)} openPalette={() => setPaletteOpen(true)} user={authUser} authReady={authReady} onLogout={logout} /><main key={payOrderParam || setPasswordParams?.token || view} className="page-content">{content}</main><Footer navigate={navigate} isAdmin={Boolean(authUser?.isAdmin)} /><CartDrawer open={cartOpen} lines={cart} displayCurrency={displayCurrency} onClose={() => setCartOpen(false)} onChange={changeQuantity} onRemove={(key) => setCart((current) => current.filter((line) => line.key !== key))} onCheckout={() => { setCartOpen(false); navigate('checkout'); }} /><CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} navigate={navigate} /><CheckoutModal order={activeOrderModal} onClose={() => setActiveOrderModal(null)} onOrderUpdated={(updated) => setActiveOrderModal(updated)} onOpenAccount={() => { setActiveOrderModal(null); navigate('account'); }} onTrackOrder={openTrackerForOrder} /></div>;
}
