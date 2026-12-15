import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity, ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, BadgeCheck,
  BadgeDollarSign, CalendarDays, Check, CheckCircle2, ChevronDown, ChevronRight,
  CircleHelp, ClipboardList, Clock, Command, Cpu, CreditCard, Database, Download, ExternalLink, Eye, EyeOff,
  FileCode2, FileText, Globe2, Headphones, Home as HomeIcon, KeyRound, Layers3, Lock,
  LogOut, MapPin, Menu, MessageSquare, Minus, Network, Package, PanelTop, Pencil,
  Plus, PlusCircle, RefreshCw, Search, Server, Settings2, Shield, ShieldAlert,
  ShoppingCart, Snowflake, Sparkles, Star, Tag, Ticket, Trash2, Upload, UserCheck,
  UserRound, X, Zap,
} from 'lucide-react';
import {
  AdminQueuePage, CheckoutModal, COINS, type CryptoCoin,
  downloadTaxInvoiceHtml, type FeedbackRecord, type PaymentOrderPayload, PaymentLinkPage,
  purrlixAuthHeaders, setPurrlixSessionToken, TrackOrderPage,
} from './payment';
import mcAlpineImg from './assets/images/mc_bg_alpine_castle_1797267711123.jpg';
import mcCherryImg from './assets/images/mc_bg_cherry_village_1797267711411.jpg';
import mcJungleImg from './assets/images/mc_bg_emerald_jungle_1797267710764.jpg';
import mcObsidianImg from './assets/images/mc_bg_obsidian_citadel_1797267713163.jpg';
import minecraftWorldImg from './assets/images/service_minecraft_world_1797266166423.jpg';

const DISCORD = 'https://discord.gg/2D8Q9WTzTT';
const FREE_DISCORD_INVITE = 'https://discord.gg/AgUQrhjzvr';
const EXCHANGE_DATE = '25 Nov 2026';

type View = 'home' | 'minecraft' | 'vps' | 'bots' | 'free' | 'feedback' | 'checkout' | 'track-order' | 'login' | 'register' | 'account' | 'admin' | 'set-password';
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
  { code: 'USD', country: 'United States', flag: 'US' },
  { code: 'INR', country: 'India', flag: 'IN' },
  { code: 'EUR', country: 'Euro area', flag: 'EU' },
  { code: 'GBP', country: 'United Kingdom', flag: 'GB' },
  { code: 'CAD', country: 'Canada', flag: 'CA' },
  { code: 'AUD', country: 'Australia', flag: 'AU' },
  { code: 'SGD', country: 'Singapore', flag: 'SG' },
  { code: 'THB', country: 'Thailand', flag: 'TH' },
  { code: 'JPY', country: 'Japan', flag: 'JP' },
];

const ratesPerEur: Record<DisplayCurrency, number> = { EUR: 1, USD: 1.0935, INR: 100.859, GBP: 0.8373, CAD: 1.5591, AUD: 1.6644, SGD: 1.4129, THB: 37.321, JPY: 174.22 };

function CountryFlag({ code }: { code: DisplayCurrency }) {
  const common = {
    viewBox: '0 0 36 24',
    preserveAspectRatio: 'xMidYMid slice' as const,
    role: 'img' as const,
    'aria-hidden': true as const,
    className: 'flag-svg currency-flag-art',
  };
  const circle = (cx: number, cy: number, r: number, fill: string) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill={fill} />;
  let art;
  switch (code) {
    case 'USD':
      art = (
        <>
          <rect width="36" height="24" fill="#fff" />
          {Array.from({ length: 7 }, (_, i) => <rect key={i} y={i * 3.6} width="36" height="1.85" fill="#c83b55" />)}
          <rect width="16" height="13" fill="#253c78" />
          {Array.from({ length: 3 }, (_, row) => Array.from({ length: 4 }, (_, col) => circle(2 + col * 3.4, 2.1 + row * 4, 0.6, '#fff')))}
        </>
      );
      break;
    case 'INR':
      art = (
        <>
          <rect width="36" height="8" fill="#f49b38" />
          <rect y="8" width="36" height="8" fill="#fff" />
          <rect y="16" width="36" height="8" fill="#18864b" />
          <circle cx="18" cy="12" r="2.9" fill="none" stroke="#2855a5" strokeWidth=".85" />
          {circle(18, 12, 0.7, '#2855a5')}
        </>
      );
      break;
    case 'EUR':
      art = (
        <>
          <rect width="36" height="24" fill="#2447a5" />
          {Array.from({ length: 12 }, (_, i) => {
            const a = i * Math.PI / 6;
            return circle(18 + Math.cos(a) * 6.4, 12 + Math.sin(a) * 6.4, 0.7, '#ffd84a');
          })}
        </>
      );
      break;
    case 'GBP':
      art = (
        <>
          <rect width="36" height="24" fill="#25366c" />
          <path d="M0 0 36 24M36 0 0 24" stroke="#fff" strokeWidth="6" />
          <path d="M0 0 36 24M36 0 0 24" stroke="#c93454" strokeWidth="2.4" />
          <path d="M18 0v24M0 12h36" stroke="#fff" strokeWidth="8.5" />
          <path d="M18 0v24M0 12h36" stroke="#c93454" strokeWidth="3.8" />
        </>
      );
      break;
    case 'CAD':
      art = (
        <>
          <rect width="9" height="24" fill="#d83a4b" />
          <rect x="27" width="9" height="24" fill="#d83a4b" />
          <rect x="9" width="18" height="24" fill="#fff" />
          <path d="m18 5 1.4 3.2 2.6-1-1.2 2.4 3 1.3-3 1.3 1.2 2.4-2.6-1L18 19l-1.4-3.4-2.6 1 1.2-2.4-3-1.3 3-1.3-1.2-2.4 2.6 1z" fill="#d83a4b" />
        </>
      );
      break;
    case 'AUD':
      art = (
        <>
          <rect width="36" height="24" fill="#24458a" />
          <path d="M0 0 16 10M16 0 0 10" stroke="#fff" strokeWidth="3.2" />
          <path d="M0 0 16 10M16 0 0 10" stroke="#c83c50" strokeWidth="1.2" />
          <path d="M8 0v10M0 5h16" stroke="#fff" strokeWidth="3.6" />
          <path d="M8 0v10M0 5h16" stroke="#c83c50" strokeWidth="1.6" />
          {circle(25, 6, 1.1, '#fff')}
          {circle(30, 12, 0.85, '#fff')}
          {circle(24, 18, 0.95, '#fff')}
          {circle(19, 13, 0.75, '#fff')}
        </>
      );
      break;
    case 'SGD':
      art = (
        <>
          <rect width="36" height="12" fill="#d83b50" />
          <rect y="12" width="36" height="12" fill="#fff" />
          <circle cx="11.5" cy="6.2" r="3.6" fill="#fff" />
          <circle cx="12.8" cy="5.5" r="3" fill="#d83b50" />
          {Array.from({ length: 5 }, (_, i) => {
            const a = (i * 72 - 90) * Math.PI / 180;
            return circle(17 + Math.cos(a) * 4.6, 6.2 + Math.sin(a) * 4.6, 0.7, '#fff');
          })}
        </>
      );
      break;
    case 'THB':
      art = (
        <>
          <rect width="36" height="4" fill="#c83a50" />
          <rect y="4" width="36" height="4" fill="#fff" />
          <rect y="8" width="36" height="8" fill="#263c78" />
          <rect y="16" width="36" height="4" fill="#fff" />
          <rect y="20" width="36" height="4" fill="#c83a50" />
        </>
      );
      break;
    case 'JPY':
      art = (
        <>
          <rect width="36" height="24" fill="#fff" />
          {circle(18, 12, 6.2, '#c93b53')}
        </>
      );
      break;
  }
  return <svg {...common}>{art}</svg>;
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
  home: { title: 'Purrlix — High-Performance Cloud & Game Hosting', description: 'Deploy Minecraft servers, KVM Cloud VPS nodes, and 24/7 Discord bots with transparent monthly pricing.' },
  minecraft: { title: 'Minecraft Server Hosting Plans | Purrlix', description: 'Configure your Minecraft server tier, location, RAM, CPU, and NVMe storage.' },
  vps: { title: 'Cloud VPS Hosting — India, USA & Mumbai | Purrlix', description: 'High-frequency KVM Cloud VPS nodes in Mumbai, India, and the United States.' },
  bots: { title: 'Discord Bot Hosting | Purrlix', description: 'America-based Intel Platinum 8160 bot hosting with instant container deployment.' },
  free: { title: 'Free Bot Hosting — 1 GB RAM | Purrlix', description: 'Sign in with Discord to create a free 1 GB RAM Node.js or Python bot container.' },
  feedback: { title: 'Community Reviews & Feedback | Purrlix', description: 'Verified Purrlix Hosting reviews synced with Discord.' },
  checkout: { title: 'Checkout | Purrlix', description: 'Complete your Purrlix hosting order with automated UPI or Crypto payment.' },
  'track-order': { title: 'Track Order | Purrlix', description: 'Check live payment confirmation and server provisioning status.' },
  login: { title: 'Sign in | Purrlix', description: 'Sign in to your Purrlix Client Area.' },
  register: { title: 'Create Account | Purrlix', description: 'Create a Purrlix Client Area account.' },
  account: { title: 'Client Area | Purrlix', description: 'Manage your servers, invoices, and support tickets.' },
  admin: { title: 'Admin Queue | Purrlix', description: 'Manage orders, payment links, and server credentials.' },
  'set-password': { title: 'Set Your Password | Purrlix', description: 'Set your Purrlix Client Area password.' },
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
  return (['minecraft', 'vps', 'bots', 'free', 'feedback', 'checkout', 'track-order', 'login', 'register', 'account', 'admin', 'set-password'].includes(key) ? key : 'home') as View;
}

function LocationFlag({ place }: { place: string }) {
  const normalized = place.toLowerCase();
  let artwork;
  if (/india|mumbai|ghaziabad|narasapuram|noida/.test(normalized)) {
    artwork = <><rect width="36" height="8" fill="#f28c28" /><rect y="8" width="36" height="8" fill="#fff" /><rect y="16" width="36" height="8" fill="#168447" /><circle cx="18" cy="12" r="3.1" fill="none" stroke="#2855a5" strokeWidth=".9" /><circle cx="18" cy="12" r=".9" fill="#2855a5" /></>;
  } else if (/usa|america/.test(normalized)) {
    artwork = <><rect width="36" height="24" fill="#fff" />{Array.from({ length: 6 }, (_, i) => <rect key={i} y={i * 4} width="36" height="2" fill="#c83b55" />)}<rect width="16" height="13" fill="#253c78" />{Array.from({ length: 3 }, (_, row) => Array.from({ length: 4 }, (_, col) => <circle key={`${row}-${col}`} cx={2.2 + col * 3.5} cy={2.2 + row * 4} r=".7" fill="#fff" />))}</>;
  } else if (/netherlands/.test(normalized)) {
    artwork = <><rect width="36" height="8" fill="#c83b55" /><rect y="8" width="36" height="8" fill="#fff" /><rect y="16" width="36" height="8" fill="#24458a" /></>;
  } else if (/thailand/.test(normalized)) {
    artwork = <><rect width="36" height="4" fill="#c83b55" /><rect y="4" width="36" height="4" fill="#fff" /><rect y="8" width="36" height="8" fill="#253c78" /><rect y="16" width="36" height="4" fill="#fff" /><rect y="20" width="36" height="4" fill="#c83b55" /></>;
  } else {
    artwork = <><rect width="36" height="24" fill="#475569" /><circle cx="18" cy="12" r="7" fill="none" stroke="#fff" strokeWidth="1.5" /><path d="M11 12h14M18 5v14" stroke="#fff" strokeWidth="1" /></>;
  }
  return <svg className="flag-svg location-flag-art" viewBox="0 0 36 24" preserveAspectRatio="xMidYMid slice" role="img" aria-label={`${place} flag`}>{artwork}</svg>;
}

function MinecraftLogo({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="brand-glyph">
      <polygon points="12,1.5 21.5,6.4 12,11.3 2.5,6.4" fill="#6fe353" />
      <polygon points="12,1.5 21.5,6.4 18.8,7.8 12,4.3 5.2,7.8 2.5,6.4" fill="#8df572" />
      <polygon points="2.5,6.4 12,11.3 12,22.5 2.5,17.6" fill="#9c6434" />
      <polygon points="12,11.3 21.5,6.4 21.5,17.6 12,22.5" fill="#744822" />
      <polygon points="2.5,6.4 12,11.3 12,14.6 9.5,13.3 9.5,15 7,13.7 7,12 4.8,10.9 4.8,12.7 2.5,11.5" fill="#4cc43a" />
      <polygon points="12,11.3 21.5,6.4 21.5,11.5 19.2,12.7 19.2,10.9 17,12 17,13.7 14.5,15 14.5,13.3 12,14.6" fill="#3da32d" />
      <polygon points="4.8,15.6 7,16.7 7,18.7 4.8,17.6" fill="#623a18" />
      <polygon points="16.4,16.8 18.6,15.7 18.6,17.7 16.4,18.8" fill="#523012" />
    </svg>
  );
}

function DiscordBotLogo({ size = 20, tone = 'brand' }: { size?: number; tone?: 'brand' | 'white' }) {
  const fill = tone === 'white' ? '#ffffff' : '#5865f2';
  const w = Math.round(size * 1.28);
  return (
    <svg width={w} height={size} viewBox="0 0 127.14 96.36" aria-hidden="true" className="brand-glyph">
      <path
        fill={fill}
        d="M107.7,8.07A105.15,105.15,0,0,0,81.47,0a72.06,72.06,0,0,0-3.36,6.83A97.68,97.68,0,0,0,49,6.83,72.37,72.37,0,0,0,45.64,0,105.89,105.89,0,0,0,19.39,8.09C2.79,32.65-1.71,56.6.54,80.21h0A105.73,105.73,0,0,0,32.71,96.36,77.7,77.7,0,0,0,39.6,85.25a68.42,68.42,0,0,1-10.85-5.18c.91-.66,1.8-1.34,2.66-2a75.57,75.57,0,0,0,64.32,0c.87.71,1.76,1.39,2.66,2a68.68,68.68,0,0,1-10.87,5.19,77,77,0,0,0,6.89,11.1A105.25,105.25,0,0,0,126.6,80.22h0C129.24,52.84,122.09,29.11,107.7,8.07ZM42.45,65.69C36.18,65.69,31,60,31,53s5-12.74,11.43-12.74S54,46,53.89,53,48.84,65.69,42.45,65.69Zm42.24,0C78.41,65.69,73.25,60,73.25,53s5-12.74,11.44-12.74S96.23,46,96.12,53,91.08,65.69,84.69,65.69Z"
      />
    </svg>
  );
}

function IntelLogo({ size = 18 }: { size?: number }) {
  const w = Math.round(size * 2.45);
  return (
    <svg width={w} height={size} viewBox="0 0 64 26" role="img" aria-label="Intel" className="hw-brand hw-intel">
      <rect x="0.75" y="0.75" width="62.5" height="24.5" rx="6.5" fill="#08162b" stroke="rgba(0, 199, 253, 0.48)" strokeWidth="1.2" />
      <rect x="9.5" y="4.8" width="3.2" height="3.2" rx="0.5" fill="#00c7fd" />
      <rect x="9.5" y="9.8" width="3.2" height="10.8" rx="0.6" fill="#ffffff" />
      <path d="M15.8 20.6V9.8h2.9v1.5c.7-1.1 1.8-1.7 3.3-1.7 2.4 0 3.9 1.6 3.9 4.3v6.7h-3v-6.4c0-1.5-.7-2.4-2-2.4-1.3 0-2.1.9-2.1 2.4v6.4h-3Z" fill="#ffffff" />
      <path d="M29.4 6.4h3v3.4h2.5v2.5h-2.5v5.2c0 .9.4 1.3 1.3 1.3.4 0 .8-.1 1.1-.2v2.5c-.6.2-1.2.3-2 .3-2.2 0-3.4-1.2-3.4-3.6v-5.5h-1.8V9.8h1.8V6.4Z" fill="#ffffff" />
      <path d="M42.3 20.9c-3.4 0-5.6-2.3-5.6-5.8s2.2-5.8 5.4-5.8c3.2 0 5.1 2.3 5.1 5.6v1h-7.5c.2 1.6 1.2 2.6 2.8 2.6 1.1 0 2-.5 2.6-1.2l2 1.6c-1 1.3-2.6 2-4.8 2Zm-2.5-6.9h4.6c-.2-1.4-1-2.3-2.3-2.3-1.3 0-2.1.9-2.3 2.3Z" fill="#ffffff" />
      <path d="M50 4.8h3v12.8c0 .9.4 1.3 1.1 1.3.3 0 .5 0 .8-.1v2.5c-.5.1-1 .2-1.6.2-2.2 0-3.3-1.2-3.3-3.6V4.8Z" fill="#ffffff" />
    </svg>
  );
}

function AmdLogo({ size = 18 }: { size?: number }) {
  const w = Math.round(size * 2.68);
  return (
    <svg width={w} height={size} viewBox="0 0 70 26" role="img" aria-label="AMD" className="hw-brand hw-amd">
      <rect x="0.75" y="0.75" width="68.5" height="24.5" rx="6.5" fill="#141118" stroke="rgba(237, 28, 36, 0.52)" strokeWidth="1.2" />
      <path d="M8.5 19.6L12.9 6.4h3l4.4 13.2h-2.9l-.9-2.8h-4.2l-.9 2.8H8.5Zm4.6-5.2h2.7l-1.3-4.5-1.4 4.5Z" fill="#ffffff" />
      <path d="M22 19.6V6.4h3.2l3.1 8.4 3.1-8.4h3.2v13.2h-2.6v-8.5l-2.8 7.5h-1.8l-2.8-7.5v8.5H22Z" fill="#ffffff" />
      <path d="M37.4 19.6V6.4h4.5c3.6 0 6 2.5 6 6.6s-2.4 6.6-6 6.6h-4.5Zm2.8-2.4h1.6c2.1 0 3.3-1.5 3.3-4.2s-1.2-4.2-3.3-4.2h-1.6v8.4Z" fill="#ffffff" />
      <path d="M52 6.4h12v12l-3.5-3.5V9.9h-5L52 6.4Z" fill="#ed1c24" />
      <path d="M52 12.2l3.3 3.3h3.6v3.3H52v-6.6Z" fill="#ed1c24" />
    </svg>
  );
}

function CpuBrandMark({ processor }: { processor: string }) {
  const norm = processor.toLowerCase();
  if (/amd|ryzen|epyc/.test(norm)) return <AmdLogo size={14} />;
  if (/intel|xeon|platinum/.test(norm)) return <IntelLogo size={14} />;
  return <Cpu size={14} />;
}

function RuntimeLogo({ runtime, size = 18 }: { runtime: BotRuntime | string; size?: number }) {
  const norm = runtime.toLowerCase();
  if (norm.includes('node')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="brand-glyph">
        <polygon points="12,1.8 21,6.9 21,17.1 12,22.2 3,17.1 3,6.9" fill="#539e43" />
        <path d="M10.4 8.2v6.1c0 1.4-.8 2.2-2.2 2.2-.9 0-1.6-.4-2.1-1l1.2-1.1c.3.3.5.5.9.5.4 0 .6-.2.6-.7V8.2h1.6Zm4.2-.2c1.6 0 2.7.8 3 2l-1.5.5c-.2-.6-.7-1-1.5-1-.8 0-1.3.4-1.3.9s.4.8 1.4 1l.7.2c1.6.4 2.4 1.1 2.4 2.4 0 1.6-1.3 2.6-3.1 2.6-1.7 0-2.9-.8-3.3-2.1l1.5-.5c.3.7.9 1.1 1.8 1.1.9 0 1.4-.4 1.4-1 0-.5-.4-.8-1.4-1l-.7-.2c-1.5-.4-2.3-1.1-2.3-2.3 0-1.5 1.2-2.6 2.9-2.6Z" fill="#ffffff" />
      </svg>
    );
  }
  if (norm.includes('python')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="brand-glyph">
        <path d="M12 2.5c-3.8 0-3.5 1.7-3.5 1.7v1.8H12v.6H6.9S4 6.2 4 10s2.5 3.7 2.5 3.7H8v-1.8s-.1-2.5 2.4-2.5h4.1s2.3 0 2.3-2.2V4.8S17.2 2.5 12 2.5Zm-2 1.4a.75.75 0 1 1 0 1.5.75.75 0 0 1 0-1.5Z" fill="#3776ab" />
        <path d="M12 21.5c3.8 0 3.5-1.7 3.5-1.7V18H12v-.6h5.1S20 17.8 20 14s-2.5-3.7-2.5-3.7H16v1.8s.1 2.5-2.4 2.5H9.5s-2.3 0-2.3 2.2v2.4s-.4 2.3 4.8 2.3Zm2-1.4a.75.75 0 1 1 0-1.5.75.75 0 0 1 0 1.5Z" fill="#ffd343" />
      </svg>
    );
  }
  if (norm.includes('java')) {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="brand-glyph">
        <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill="#ea580c" />
        <path d="M8.5 11.2h6.2v3.8a3.1 3.1 0 0 1-6.2 0v-3.8Zm6.2 1h1.5a1.5 1.5 0 0 1 0 3h-1.5" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M10.4 7c0 1-.8 1.3-.8 2.2m2.9-2.4c0 1-.8 1.3-.8 2.2" stroke="#fed7aa" strokeWidth="1.4" strokeLinecap="round" fill="none" />
      </svg>
    );
  }
  if (norm === 'go') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="brand-glyph">
        <rect x="2" y="3.5" width="20" height="17" rx="5.5" fill="#00add8" />
        <path d="M8.6 15.8c-2.2 0-3.7-1.6-3.7-3.8s1.5-3.8 3.8-3.8c1.5 0 2.7.7 3.2 1.8l-1.6.8c-.3-.6-.9-.9-1.6-.9-1.1 0-1.9.9-1.9 2.1s.8 2.1 1.9 2.1c.9 0 1.5-.4 1.7-1.1H8.7v-1.5h3.5v.8c0 2.1-1.4 3.5-3.6 3.5Zm7.6 0c-2.1 0-3.6-1.6-3.6-3.8s1.5-3.8 3.6-3.8 3.6 1.6 3.6 3.8-1.5 3.8-3.6 3.8Zm0-1.7c1.1 0 1.8-.9 1.8-2.1s-.7-2.1-1.8-2.1-1.8.9-1.8 2.1.7 2.1 1.8 2.1Z" fill="#ffffff" />
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="brand-glyph">
      <rect x="2.5" y="2.5" width="19" height="19" rx="5.5" fill="#f9d8a7" />
      <path d="M7.8 9.2c-.6-1.8-.2-3.4.8-3.8 1-.3 2.1.8 2.5 2.5.6-.1 1.2-.1 1.8 0 .4-1.7 1.5-2.8 2.5-2.5 1 .4 1.4 2 .8 3.8 1 .8 1.6 2 1.6 3.3 0 2.6-2.6 4.6-5.8 4.6s-5.8-2-5.8-4.6c0-1.3.6-2.5 1.6-3.3Z" fill="#18181b" />
      <circle cx="9.8" cy="12.2" r="0.9" fill="#f9d8a7" />
      <circle cx="14.2" cy="12.2" r="0.9" fill="#f9d8a7" />
      <ellipse cx="12" cy="13.8" rx="1" ry="0.65" fill="#fb7185" />
    </svg>
  );
}

function locationPresentation(place: string, fallback = 'Available location') {
  const parts = place.split(',').map((part) => part.trim());
  if (parts.length > 1) return { country: parts.slice(1).join(', '), detail: parts[0] };
  const country = place === 'USA' ? 'United States' : place;
  const detail = place === 'America' ? 'Intel Platinum 8160 nodes' : fallback;
  return { country, detail };
}

function Brand({ onClick }: { onClick?: () => void }) {
  return (
    <a className="brand" href="#home" onClick={onClick} aria-label="Purrlix home">
      <img src="./purrlix-logo.png" alt="Purrlix" referrerPolicy="no-referrer" />
      <span>PURRLIX</span>
    </a>
  );
}

function Nav({
  view,
  navigate,
  cartCount,
  displayCurrency,
  setDisplayCurrency,
  openCart,
  user,
  authReady,
  onLogout,
}: {
  view: View;
  navigate: (v: View) => void;
  cartCount: number;
  displayCurrency: DisplayCurrency;
  setDisplayCurrency: (currency: DisplayCurrency) => void;
  openCart: () => void;
  user: AuthUser | null;
  authReady: boolean;
  onLogout: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<'services' | 'resources' | null>(null);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const navRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const selectedCurrency = currencyOptions.find((option) => option.code === displayCurrency) ?? currencyOptions[0];

  const cancelDropdownClose = () => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const openDropdown = (menu: 'services' | 'resources') => {
    cancelDropdownClose();
    setOpenMenu(menu);
  };

  const scheduleDropdownClose = () => {
    cancelDropdownClose();
    closeTimerRef.current = window.setTimeout(() => {
      setOpenMenu(null);
      closeTimerRef.current = null;
    }, 160);
  };

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        cancelDropdownClose();
        setOpenMenu(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        cancelDropdownClose();
        setOpenMenu(null);
      }
    };
    const onScroll = () => {
      if (window.innerWidth > 1020) {
        cancelDropdownClose();
        setOpenMenu(null);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelDropdownClose();
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScroll);
    };
  }, []);

  const pickView = (target: View) => {
    cancelDropdownClose();
    navigate(target);
    setOpenMenu(null);
    setOpen(false);
  };

  const isServiceView = view === 'minecraft' || view === 'vps' || view === 'bots';
  const isResourceView = view === 'feedback';

  return (
    <header className="topbar">
      <div className="nav-wrap" ref={navRef}>
        <Brand onClick={() => pickView('home')} />

        <nav className={open ? 'nav-links nav-open' : 'nav-links'} aria-label="Main navigation">
          <a
            href="#home"
            className={`nav-item-btn${view === 'home' ? ' nav-active' : ''}`}
            onClick={(e) => { e.preventDefault(); pickView('home'); }}
          >
            <HomeIcon size={14} />
            <span>Home</span>
          </a>

          <div
            className={`nav-dropdown-wrap${openMenu === 'services' ? ' is-open' : ''}`}
            onMouseEnter={() => { if (window.innerWidth > 1020) openDropdown('services'); }}
            onMouseLeave={() => { if (window.innerWidth > 1020) scheduleDropdownClose(); }}
          >
            <button
              type="button"
              className={`nav-item-btn${isServiceView || openMenu === 'services' ? ' nav-active' : ''}`}
              aria-expanded={openMenu === 'services'}
              onClick={() => {
                cancelDropdownClose();
                setOpenMenu((cur) => (cur === 'services' ? null : 'services'));
              }}
            >
              <Layers3 size={14} />
              <span>Services</span>
              <ChevronDown size={13} className="nav-chevron" />
            </button>

            {openMenu === 'services' && (
              <div
                className="nav-dropdown"
                role="menu"
                aria-label="Hosting services"
                onMouseEnter={() => { if (window.innerWidth > 1020) openDropdown('services'); }}
                onMouseLeave={() => { if (window.innerWidth > 1020) scheduleDropdownClose(); }}
              >
                <button type="button" role="menuitem" className="nav-dropdown-item" onClick={() => pickView('minecraft')}>
                  <span className="nav-dd-icon"><MinecraftLogo size={20} /></span>
                  <span className="nav-dd-copy">
                    <strong>Minecraft Hosting</strong>
                    <small>Java &amp; Bedrock · Budget, Performance &amp; Deluxe</small>
                  </span>
                </button>
                <button type="button" role="menuitem" className="nav-dropdown-item" onClick={() => pickView('vps')}>
                  <span className="nav-dd-icon"><Server size={18} /></span>
                  <span className="nav-dd-copy">
                    <strong>Cloud VPS</strong>
                    <small>Mumbai Xeon Gold &amp; India / USA KVM</small>
                  </span>
                </button>
                <button type="button" role="menuitem" className="nav-dropdown-item" onClick={() => pickView('bots')}>
                  <span className="nav-dd-icon nav-dd-icon-discord"><DiscordBotLogo size={18} tone="white" /></span>
                  <span className="nav-dd-copy">
                    <strong>Bot Hosting</strong>
                    <small>Paid 24/7 Node, Python, Java, Go &amp; Bun</small>
                  </span>
                </button>
                <div className="nav-dd-divider" />
                <button type="button" role="menuitem" className="nav-dropdown-item nav-dd-all" onClick={() => pickView('free')}>
                  <span className="nav-dd-icon nav-dd-icon-free"><Sparkles size={17} /></span>
                  <span className="nav-dd-copy">
                    <strong>Free Bot Hosting</strong>
                    <small>Free 1 GB container via Discord login</small>
                  </span>
                  <ArrowRight size={14} className="nav-dd-arrow" />
                </button>
              </div>
            )}
          </div>

          <a
            href="#free"
            className={`nav-item-btn nav-free-link${view === 'free' ? ' nav-active' : ''}`}
            onClick={(e) => { e.preventDefault(); pickView('free'); }}
          >
            <Sparkles size={14} />
            <span>Free Hosting</span>
          </a>

          <div
            className={`nav-dropdown-wrap${openMenu === 'resources' ? ' is-open' : ''}`}
            onMouseEnter={() => { if (window.innerWidth > 1020) openDropdown('resources'); }}
            onMouseLeave={() => { if (window.innerWidth > 1020) scheduleDropdownClose(); }}
          >
            <button
              type="button"
              className={`nav-item-btn${isResourceView || openMenu === 'resources' ? ' nav-active' : ''}`}
              aria-expanded={openMenu === 'resources'}
              onClick={() => {
                cancelDropdownClose();
                setOpenMenu((cur) => (cur === 'resources' ? null : 'resources'));
              }}
            >
              <Globe2 size={14} />
              <span>Resources</span>
              <ChevronDown size={13} className="nav-chevron" />
            </button>

            {openMenu === 'resources' && (
              <div
                className="nav-dropdown"
                role="menu"
                aria-label="Resources and support"
                onMouseEnter={() => { if (window.innerWidth > 1020) openDropdown('resources'); }}
                onMouseLeave={() => { if (window.innerWidth > 1020) scheduleDropdownClose(); }}
              >
                <button type="button" role="menuitem" className="nav-dropdown-item" onClick={() => pickView('feedback')}>
                  <span className="nav-dd-icon"><Star size={17} /></span>
                  <span className="nav-dd-copy">
                    <strong>Community Reviews</strong>
                    <small>Verified feedback synced with Discord</small>
                  </span>
                </button>
                <button type="button" role="menuitem" className="nav-dropdown-item" onClick={() => pickView(authReady && !user ? 'login' : 'account')}>
                  <span className="nav-dd-icon"><UserRound size={17} /></span>
                  <span className="nav-dd-copy">
                    <strong>Client Area</strong>
                    <small>Servers, invoices &amp; support tickets</small>
                  </span>
                </button>
                <a
                  href={DISCORD}
                  target="_blank"
                  rel="noreferrer"
                  role="menuitem"
                  className="nav-dropdown-item"
                  onClick={() => { cancelDropdownClose(); setOpenMenu(null); setOpen(false); }}
                >
                  <span className="nav-dd-icon nav-dd-icon-discord"><DiscordBotLogo size={17} tone="white" /></span>
                  <span className="nav-dd-copy">
                    <strong>Discord Support</strong>
                    <small>Order Minecraft / VPS &amp; get live help</small>
                  </span>
                  <ArrowUpRight size={14} className="nav-dd-arrow" />
                </a>
              </div>
            )}
          </div>
        </nav>

        <div className="nav-cta">
          <div
            className="currency-picker"
            onBlur={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setCurrencyOpen(false);
            }}
          >
            <button
              type="button"
              className="currency-current"
              aria-label={`Display prices in ${selectedCurrency.country} ${displayCurrency}`}
              aria-expanded={currencyOpen}
              onClick={() => setCurrencyOpen((value) => !value)}
            >
              <span className="currency-flag"><CountryFlag code={displayCurrency} /></span>
              <b>{displayCurrency}</b>
              <ChevronDown size={13} />
            </button>
            {currencyOpen && (
              <div className="currency-menu" role="group" aria-label="Choose a currency">
                <div className="currency-menu-title">
                  <span>REGION &amp; CURRENCY</span>
                  <small>Display prices in</small>
                </div>
                {currencyOptions.map((option) => (
                  <button
                    type="button"
                    key={option.code}
                    className={option.code === displayCurrency ? 'currency-option currency-option-active' : 'currency-option'}
                    aria-pressed={option.code === displayCurrency}
                    onClick={() => { setDisplayCurrency(option.code); setCurrencyOpen(false); }}
                  >
                    <span className="currency-flag"><CountryFlag code={option.code} /></span>
                    <span className="currency-country"><b>{option.country}</b><small>{option.code}</small></span>
                    {option.code === displayCurrency && <Check size={14} />}
                  </button>
                ))}
                <div className="currency-rate-note">Approximate display rates · ECB · {EXCHANGE_DATE}</div>
              </div>
            )}
          </div>

          <button className="nav-cart-trigger" onClick={openCart} aria-label={`Open cart, ${cartCount} items`}>
            <ShoppingCart size={16} />
            {cartCount > 0 && <span>{cartCount}</span>}
          </button>

          {user ? (
            <div className="nav-account-wrap">
              <button className="nav-account-button" aria-expanded={accountOpen} onClick={() => setAccountOpen((value) => !value)}>
                <Avatar user={user} size="small" />
                <span>{user.name || user.email.split('@')[0]}</span>
                <ChevronDown size={13} />
              </button>
              {accountOpen && (
                <div className="nav-account-menu">
                  {(['Overview', 'My Servers', 'Invoices', 'Support Tickets', 'Profile Settings', ...(user.isAdmin ? ['Admin Queue'] : [])] as ClientSection[]).map((item) => (
                    <button
                      key={item}
                      onClick={() => {
                        setAccountOpen(false);
                        navigate('account');
                        window.setTimeout(() => window.dispatchEvent(new CustomEvent('client:navigate', { detail: item })), 80);
                      }}
                    >
                      <ChevronRight size={13} />{item}
                    </button>
                  ))}
                  <button onClick={() => { setAccountOpen(false); void onLogout(); }}>
                    <LogOut size={13} />Log out
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              className="button button-fire"
              onClick={() => navigate(authReady ? 'login' : 'account')}
            >
              Client Area <ArrowRight size={15} />
            </button>
          )}

          <button className="menu-button" onClick={() => setOpen(!open)} aria-label={open ? 'Close navigation' : 'Open navigation'} aria-expanded={open}>
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>
    </header>
  );
}

function SectionHeading({ eyebrow, title, note }: { eyebrow: string; title: string; note?: string }) {
  return (
    <div className="section-heading">
      <div>
        <div className="section-kicker">{eyebrow}</div>
        <h2>{title}</h2>
      </div>
      {note && <p>{note}</p>}
    </div>
  );
}

const HERO_MC_SCENES = [
  { src: mcAlpineImg, alt: 'Minecraft alpine stone castle overlooking an emerald valley at golden sunrise' },
  { src: mcCherryImg, alt: 'Minecraft twilight cherry blossom lakeside village lit by warm lanterns' },
  { src: mcJungleImg, alt: 'Minecraft emerald jungle cliffs with cascading waterfalls and floating sky islands' },
  { src: mcObsidianImg, alt: 'Minecraft dark obsidian citadel illuminated by emerald beacons under aurora' },
  { src: minecraftWorldImg, alt: 'Minecraft voxel citadel under twilight aurora skies' },
];

function SnowfallCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    type Flake = {
      x: number;
      y: number;
      radius: number;
      speedY: number;
      windX: number;
      driftAmp: number;
      driftFreq: number;
      phase: number;
      rotation: number;
      rotSpeed: number;
      alpha: number;
      kind: 'bokeh' | 'glow' | 'crystal';
      tint: 'white' | 'violet';
    };

    let width = document.documentElement.clientWidth || window.innerWidth || 1280;
    let height = window.innerHeight || 720;
    let dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    let rafId = 0;
    let flakes: Flake[] = [];

    const makeFlake = (randomY: boolean): Flake => {
      const roll = Math.random();
      const kind: Flake['kind'] = roll < 0.28 ? 'bokeh' : roll < 0.66 ? 'glow' : 'crystal';
      const radius =
        kind === 'bokeh'
          ? 1.7 + Math.random() * 1.5
          : kind === 'glow'
            ? 2.8 + Math.random() * 2.6
            : 6.2 + Math.random() * 6.8;
      return {
        x: Math.random() * (width + 60) - 30,
        y: randomY ? Math.random() * height : -24 - Math.random() * 48,
        radius,
        speedY:
          kind === 'bokeh'
            ? 0.45 + Math.random() * 0.5
            : kind === 'glow'
              ? 0.68 + Math.random() * 0.8
              : 0.85 + Math.random() * 0.95,
        windX: 0.1 + Math.random() * 0.24,
        driftAmp: 14 + Math.random() * 26,
        driftFreq: 0.00055 + Math.random() * 0.00075,
        phase: Math.random() * Math.PI * 2,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.014,
        alpha:
          kind === 'bokeh'
            ? 0.34 + Math.random() * 0.28
            : kind === 'glow'
              ? 0.48 + Math.random() * 0.32
              : 0.6 + Math.random() * 0.34,
        kind,
        tint: Math.random() < 0.3 ? 'violet' : 'white',
      };
    };

    const resize = () => {
      width = document.documentElement.clientWidth || window.innerWidth || 1280;
      height = window.innerHeight || 720;
      dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const targetCount = width < 700 ? 54 : 96;
      if (flakes.length === 0) {
        flakes = Array.from({ length: targetCount }, () => makeFlake(true));
      } else if (flakes.length < targetCount) {
        while (flakes.length < targetCount) flakes.push(makeFlake(true));
      } else if (flakes.length > targetCount) {
        flakes = flakes.slice(0, targetCount);
      }
    };

    const drawCrystal = (f: Flake, cx: number, cy: number) => {
      const r = f.radius;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(f.rotation);
      ctx.globalAlpha = f.alpha;

      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.55);
      grad.addColorStop(0, f.tint === 'violet' ? 'rgba(221, 214, 254, 0.56)' : 'rgba(255, 255, 255, 0.48)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.55, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = f.tint === 'violet' ? '#ede9fe' : '#ffffff';
      ctx.lineWidth = Math.max(1.05, r * 0.13);
      ctx.lineCap = 'round';

      for (let arm = 0; arm < 6; arm++) {
        ctx.save();
        ctx.rotate((arm * Math.PI) / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -r);
        ctx.moveTo(0, -r * 0.44);
        ctx.lineTo(-r * 0.27, -r * 0.7);
        ctx.moveTo(0, -r * 0.44);
        ctx.lineTo(r * 0.27, -r * 0.7);
        ctx.moveTo(0, -r * 0.75);
        ctx.lineTo(-r * 0.18, -r * 0.91);
        ctx.moveTo(0, -r * 0.75);
        ctx.lineTo(r * 0.18, -r * 0.91);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    };

    resize();
    window.addEventListener('resize', resize, { passive: true });

    let lastTime = performance.now();
    const render = (now: number) => {
      const dt = Math.min(34, now - lastTime);
      lastTime = now;

      if (document.visibilityState === 'visible') {
        ctx.clearRect(0, 0, width, height);
        const stepFactor = dt / 16.67;

        for (let i = 0; i < flakes.length; i++) {
          const f = flakes[i];
          f.y += f.speedY * stepFactor;
          f.x += f.windX * stepFactor;
          f.rotation += f.rotSpeed * stepFactor;
          if (f.x > width + 32) f.x = -32;
          const swayX = f.x + Math.sin(now * f.driftFreq + f.phase) * f.driftAmp;

          if (f.y > height + 26) {
            flakes[i] = makeFlake(false);
            continue;
          }

          if (f.kind === 'bokeh') {
            ctx.globalAlpha = f.alpha;
            ctx.fillStyle = f.tint === 'violet' ? '#e9d5ff' : '#ffffff';
            ctx.beginPath();
            ctx.arc(swayX, f.y, f.radius, 0, Math.PI * 2);
            ctx.fill();
          } else if (f.kind === 'glow') {
            ctx.globalAlpha = f.alpha;
            const g = ctx.createRadialGradient(swayX, f.y, 0, swayX, f.y, f.radius * 2);
            g.addColorStop(0, f.tint === 'violet' ? 'rgba(243, 232, 255, 0.98)' : 'rgba(255, 255, 255, 1)');
            g.addColorStop(0.45, f.tint === 'violet' ? 'rgba(196, 181, 253, 0.45)' : 'rgba(226, 232, 240, 0.4)');
            g.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(swayX, f.y, f.radius * 2, 0, Math.PI * 2);
            ctx.fill();
          } else {
            drawCrystal(f, swayX, f.y);
          }
        }
        ctx.globalAlpha = 1;
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return <canvas ref={canvasRef} className="snowfall-canvas" aria-hidden="true" />;
}

function MinecraftVideoBackdrop() {
  return (
    <div className="mc-backdrop-stage" aria-hidden="true">
      <video
        className="mc-video-bg"
        src="/assets/aistudio/minecraft-creeper.1920x1080_b7eff5a9.mp4"
        poster={mcObsidianImg}
        autoPlay
        loop
        muted
        playsInline
        preload="auto"
      />
      <div className="hero-scrim hero-scrim-video" />
    </div>
  );
}

function MinecraftSceneBackdrop() {
  const [{ active, prev }, setSlide] = useState<{ active: number; prev: number | null }>({ active: 0, prev: null });

  useEffect(() => {
    HERO_MC_SCENES.forEach((scene) => {
      const img = new Image();
      img.src = scene.src;
      if (typeof img.decode === 'function') {
        img.decode().catch(() => {});
      }
    });
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      setSlide((current) => ({
        prev: current.active,
        active: (current.active + 1) % HERO_MC_SCENES.length,
      }));
    }, 3200);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="mc-backdrop-stage" aria-hidden="true">
      {HERO_MC_SCENES.map((scene, index) => {
        const isActive = index === active;
        const isLeaving = index === prev && prev !== active;
        return (
          <div
            key={scene.src}
            className={`mc-backdrop-slide${isActive ? ' is-active' : ''}${isLeaving ? ' is-leaving' : ''}`}
          >
            <img src={scene.src} alt="" loading="eager" decoding="async" referrerPolicy="no-referrer" />
          </div>
        );
      })}
      <div className="hero-scrim" />
    </div>
  );
}

function ServiceAmbientBackdrop({ variant }: { variant: 'vps' | 'bots' | 'free' | 'feedback' }) {
  return (
    <div className={`service-ambient service-ambient-${variant}`} aria-hidden="true">
      <div className="service-ambient-grid" />
      <div className="service-ambient-glow" />
      <div className="service-ambient-rings" />
    </div>
  );
}

function Hero({ navigate, displayCurrency }: { navigate: (v: View) => void; displayCurrency: DisplayCurrency }) {
  const [previewTab, setPreviewTab] = useState<'minecraft' | 'vps' | 'bots' | 'free'>('minecraft');

  const mcStart = money(displayCurrency, convertAmount(minecraftPriceInr(0.99, 50), 'INR', displayCurrency));
  const vpsStart = money(displayCurrency, convertAmount(550, 'INR', displayCurrency));
  const botStart = money(displayCurrency, convertAmount(59, 'INR', displayCurrency));
  const freePrice = money(displayCurrency, 0);

  const specsMap = {
    minecraft: {
      view: 'minecraft' as View,
      badge: 'MINECRAFT HOSTING',
      title: 'Budget, Performance & Deluxe Nodes',
      subtitle: 'High-TPS Java & Bedrock worlds with 6-hour backups & free subdomain.',
      price: mcStart,
      priceSuffix: '/mo',
      cta: 'Configure Minecraft',
      regions: ['Ghaziabad, India', 'Noida, India', 'USA', 'Netherlands'],
      stats: [
        ['RAM RANGE', '4 GB – 48 GB DDR4'],
        ['CPU ALLOCATION', '150% – 1200% vCPU'],
        ['STORAGE', '20 GB – 200 GB NVMe'],
        ['PROTECTION', 'Always-On DDoS'],
      ],
      chips: (
        <>
          <IntelLogo size={16} />
          <AmdLogo size={16} />
        </>
      ),
    },
    vps: {
      view: 'vps' as View,
      badge: 'KVM CLOUD VPS',
      title: 'Dedicated Mumbai, India & USA Nodes',
      subtitle: 'Full root access KVM virtual servers on Intel Xeon Gold 6138 & Platinum 8160.',
      price: vpsStart,
      priceSuffix: '/mo',
      cta: 'Configure Cloud VPS',
      regions: ['Mumbai, India', 'India', 'USA'],
      stats: [
        ['MEMORY', '12 GB – 64 GB DDR4'],
        ['CORES', '2 – 8 Dedicated vCPU'],
        ['NVME DISK', '120 GB – 640 GB'],
        ['UPLINK', 'Up to 1 Gbps Port'],
      ],
      chips: <IntelLogo size={16} />,
    },
    bots: {
      view: 'bots' as View,
      badge: 'DISCORD BOT HOSTING',
      title: 'Multi-Runtime 24/7 Containers',
      subtitle: 'Auto-creates right after UPI or Crypto confirmation across 5 runtimes.',
      price: botStart,
      priceSuffix: '/mo',
      cta: 'Deploy Discord Bot',
      regions: ['America'],
      stats: [
        ['MEMORY', '4 GB – 32 GB RAM'],
        ['RUNTIMES', 'Node, Python, Java, Go, Bun'],
        ['STORAGE', '10 GB – 100 GB NVMe'],
        ['DEPLOYMENT', 'Instant Auto-Setup'],
      ],
      chips: <IntelLogo size={16} />,
    },
    free: {
      view: 'free' as View,
      badge: 'FREE BOT HOSTING',
      title: 'Free 1 GB Discord Bot Container',
      subtitle: 'Sign in with Discord, accept the hosting rules, and launch a Node.js or Python bot at zero cost.',
      price: freePrice,
      priceSuffix: ' · free',
      cta: 'Launch Free Bot',
      regions: ['America'],
      stats: [
        ['MEMORY', '1 GB Dedicated RAM'],
        ['RUNTIMES', 'Node.js & Python'],
        ['LIMIT', '1 Server / Discord'],
        ['ACCESS', 'Discord OAuth Login'],
      ],
      chips: <DiscordBotLogo size={18} tone="white" />,
    },
  }[previewTab];

  return (
    <section className="hero-stage">
      <MinecraftSceneBackdrop />
      <div className="hero-grid page-width">
        <div className="hero-copy">
          <div className="section-kicker">High-Performance Game &amp; Cloud Hosting</div>
          <h1>
            Host your own{' '}
            <span className="fire-text">Minecraft &amp; Cloud</span> Servers
          </h1>
          <p className="hero-lede">
            Lag-free Minecraft worlds, KVM Cloud VPS, and 24/7 paid or free Discord bot hosting on AMD Ryzen, AMD EPYC, and Intel Xeon nodes with NVMe storage and DDoS protection.
          </p>
          <div className="hero-actions">
            <button
              type="button"
              className="button button-fire button-large"
              onClick={() => document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' })}
            >
              Get started <ArrowRight size={16} />
            </button>
            <button
              type="button"
              className="button button-outline button-large"
              onClick={() => navigate('free')}
            >
              <Sparkles size={15} /> Free Bot Hosting
            </button>
            <a
              className="button button-outline button-large"
              href={DISCORD}
              target="_blank"
              rel="noreferrer"
            >
              <DiscordBotLogo size={16} tone="white" /> Join Discord <ArrowUpRight size={15} />
            </a>
          </div>
          <div className="hero-hw-strip" aria-label="Supported hardware and workloads">
            <span className="hero-hw-item"><IntelLogo size={16} /> Xeon &amp; Platinum</span>
            <span className="hero-meta-sep">·</span>
            <span className="hero-hw-item"><AmdLogo size={16} /> Ryzen &amp; EPYC</span>
            <span className="hero-meta-sep">·</span>
            <span className="hero-hw-item"><MinecraftLogo size={17} /> Minecraft</span>
            <span className="hero-meta-sep">·</span>
            <span className="hero-hw-item"><DiscordBotLogo size={15} /> Paid &amp; Free Bots</span>
          </div>
        </div>

        <div className="hero-workbench" aria-label="Interactive infrastructure preview">
          <div className="hero-wb-tabs hero-wb-tabs-4" role="tablist" aria-label="Preview platform">
            <button
              type="button"
              role="tab"
              aria-selected={previewTab === 'minecraft'}
              className={previewTab === 'minecraft' ? 'active' : ''}
              onClick={() => setPreviewTab('minecraft')}
            >
              <MinecraftLogo size={15} /> Minecraft
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={previewTab === 'vps'}
              className={previewTab === 'vps' ? 'active' : ''}
              onClick={() => setPreviewTab('vps')}
            >
              <Server size={14} /> VPS
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={previewTab === 'bots'}
              className={previewTab === 'bots' ? 'active' : ''}
              onClick={() => setPreviewTab('bots')}
            >
              <DiscordBotLogo size={14} tone={previewTab === 'bots' ? 'white' : 'brand'} /> Bots
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={previewTab === 'free'}
              className={previewTab === 'free' ? 'active' : ''}
              onClick={() => setPreviewTab('free')}
            >
              <Sparkles size={14} /> Free 1 GB
            </button>
          </div>

          <div className="hero-wb-body" key={previewTab}>
            <div className="hero-wb-head">
              <div>
                <span className="section-kicker">{specsMap.badge}</span>
                <h3>{specsMap.title}</h3>
              </div>
              <div className="hero-wb-silicon">{specsMap.chips}</div>
            </div>

            <p className="hero-wb-copy">{specsMap.subtitle}</p>

            <div className="hero-wb-specs">
              {specsMap.stats.map(([label, val]) => (
                <div key={label}>
                  <small>{label}</small>
                  <strong>{val}</strong>
                </div>
              ))}
            </div>

            <div className="hero-wb-regions">
              <span>REGIONS</span>
              <div>
                {specsMap.regions.map((loc) => (
                  <span key={loc} className="hero-wb-region-chip">
                    <LocationFlag place={loc} /> {loc.split(',')[0]}
                  </span>
                ))}
              </div>
            </div>

            <div className="hero-wb-foot">
              <div className="hero-wb-price">
                <small>{previewTab === 'free' ? 'FREE FOREVER TIER' : 'STARTING AT'}</small>
                <strong>{specsMap.price}<span>{specsMap.priceSuffix}</span></strong>
              </div>
              <button
                type="button"
                className="button button-fire"
                onClick={() => navigate(specsMap.view)}
              >
                {specsMap.cta} <ArrowRight size={15} />
              </button>
            </div>
          </div>

          <div className="hero-wb-guarantees">
            <span><Shield size={13} /> DDoS Mitigation</span>
            <span><CreditCard size={13} /> Automated UPI &amp; Crypto</span>
            <span><Zap size={13} /> Instant Bot Deploy</span>
          </div>
        </div>
      </div>
    </section>
  );
}

function Home({ navigate, displayCurrency }: { navigate: (v: View) => void; displayCurrency: DisplayCurrency }) {
  const mcStart = money(displayCurrency, convertAmount(minecraftPriceInr(0.99, 50), 'INR', displayCurrency));
  const vpsStart = money(displayCurrency, convertAmount(550, 'INR', displayCurrency));
  const botStart = money(displayCurrency, convertAmount(59, 'INR', displayCurrency));
  const freePrice = money(displayCurrency, 0);

  return (
    <>
      <Hero navigate={navigate} displayCurrency={displayCurrency} />

      <section className="section page-width" id="services">
        <div data-reveal>
          <SectionHeading
            eyebrow="INFRASTRUCTURE CATALOG"
            title="Pick your workload."
            note="Click any platform below to open its guided step-by-step configurator in this tab."
          />
        </div>

        <div className="showcase-grid showcase-grid-4">
          <button type="button" className="showcase-card" data-reveal style={{ '--reveal-delay': '0ms' } as CSSProperties} onClick={() => navigate('minecraft')}>
            <div className="workload-visual workload-visual-mc" aria-hidden="true">
              <div className="wv-grid-bg" />
              <div className="wv-top-row">
                <span className="wv-tag">JAVA &amp; BEDROCK</span>
                <span className="wv-tag-right">6H BACKUPS</span>
              </div>
              <div className="wv-center-stage">
                <div className="wv-emblem wv-emblem-mc">
                  <MinecraftLogo size={34} />
                </div>
                <div className="wv-voxel-bars">
                  <span><b>BUDGET</b> Xeon E5-2697 v4</span>
                  <span><b>PERF</b> EPYC 7K62</span>
                  <span><b>DELUXE</b> Top-end Ryzen</span>
                </div>
              </div>
              <div className="wv-bottom-strip">
                <IntelLogo size={14} />
                <AmdLogo size={14} />
                <span className="wv-flags">
                  <LocationFlag place="India" />
                  <LocationFlag place="USA" />
                  <LocationFlag place="Netherlands" />
                </span>
              </div>
            </div>
            <div className="showcase-body">
              <div className="showcase-head">
                <span className="showcase-icon"><MinecraftLogo size={23} /></span>
                <div>
                  <span className="showcase-sub">GAME SERVERS</span>
                  <h3>Minecraft Hosting</h3>
                </div>
              </div>
              <p>Budget, Performance, and Deluxe Ryzen tiers with 6-hour backups, DDoS protection, and free subdomains.</p>
              <ul className="showcase-specs">
                <li><Check size={14} /> <IntelLogo size={15} /> Xeon &amp; <AmdLogo size={15} /> EPYC / Ryzen</li>
                <li><Check size={14} /> India, USA &amp; Netherlands locations</li>
                <li><Check size={14} /> 4 GB to 48 GB RAM allocations</li>
              </ul>
              <div className="showcase-foot">
                <div className="showcase-price">
                  <small>STARTING AT</small>
                  <strong>{mcStart}<span>/mo</span></strong>
                </div>
                <span className="showcase-cta">Configure Plans <ArrowRight size={15} /></span>
              </div>
            </div>
          </button>

          <button type="button" className="showcase-card" data-reveal style={{ '--reveal-delay': '70ms' } as CSSProperties} onClick={() => navigate('vps')}>
            <div className="workload-visual workload-visual-vps" aria-hidden="true">
              <div className="wv-grid-bg" />
              <div className="wv-top-row">
                <span className="wv-tag">KVM VIRTUALIZATION</span>
                <span className="wv-tag-right">1 GBPS PORT</span>
              </div>
              <div className="wv-rack">
                <div className="wv-blade">
                  <span>MUMBAI PREMIUM</span>
                  <b>Xeon Gold 6138 · 12–64 GB</b>
                  <i style={{ width: '92%' }} />
                </div>
                <div className="wv-blade">
                  <span>INDIA &amp; USA BUDGET</span>
                  <b>Xeon v2 / Platinum 8160</b>
                  <i style={{ width: '76%' }} />
                </div>
              </div>
              <div className="wv-bottom-strip">
                <IntelLogo size={14} />
                <span className="wv-mono-chip">NVMe RAID · Full Root</span>
                <span className="wv-flags">
                  <LocationFlag place="Mumbai, India" />
                  <LocationFlag place="USA" />
                </span>
              </div>
            </div>
            <div className="showcase-body">
              <div className="showcase-head">
                <span className="showcase-icon"><Server size={20} /></span>
                <div>
                  <span className="showcase-sub">CLOUD COMPUTE</span>
                  <h3>Cloud VPS</h3>
                </div>
              </div>
              <p>Dedicated KVM virtual servers powered by Intel Xeon Gold 6138 in Mumbai and Budget compute in India &amp; USA.</p>
              <ul className="showcase-specs">
                <li><Check size={14} /> <IntelLogo size={15} /> Xeon Gold 6138 &amp; Platinum 8160</li>
                <li><Check size={14} /> 12 GB to 64 GB DDR4 memory</li>
                <li><Check size={14} /> Up to 1 Gbps network uplink</li>
              </ul>
              <div className="showcase-foot">
                <div className="showcase-price">
                  <small>STARTING AT</small>
                  <strong>{vpsStart}<span>/mo</span></strong>
                </div>
                <span className="showcase-cta">Explore Regions <ArrowRight size={15} /></span>
              </div>
            </div>
          </button>

          <button type="button" className="showcase-card" data-reveal style={{ '--reveal-delay': '140ms' } as CSSProperties} onClick={() => navigate('bots')}>
            <div className="workload-visual workload-visual-bots" aria-hidden="true">
              <div className="wv-grid-bg" />
              <div className="wv-top-row">
                <span className="wv-tag">5 RUNTIMES</span>
                <span className="wv-tag-right">AUTO-DEPLOY</span>
              </div>
              <div className="wv-runtime-row">
                <span className="wv-rt"><RuntimeLogo runtime="Node.js" size={20} /><small>Node</small></span>
                <span className="wv-rt"><RuntimeLogo runtime="Python" size={20} /><small>Python</small></span>
                <span className="wv-rt"><RuntimeLogo runtime="Java" size={20} /><small>Java</small></span>
                <span className="wv-rt"><RuntimeLogo runtime="Go" size={20} /><small>Go</small></span>
                <span className="wv-rt"><RuntimeLogo runtime="Bun" size={20} /><small>Bun</small></span>
              </div>
              <div className="wv-bottom-strip">
                <IntelLogo size={14} />
                <span className="wv-mono-chip">America · 4–32 GB RAM</span>
                <span className="wv-flags"><LocationFlag place="America" /></span>
              </div>
            </div>
            <div className="showcase-body">
              <div className="showcase-head">
                <span className="showcase-icon showcase-icon-discord"><DiscordBotLogo size={20} /></span>
                <div>
                  <span className="showcase-sub">BOT CONTAINERS</span>
                  <h3>Discord Bot Hosting</h3>
                </div>
              </div>
              <p>Multi-runtime containers for Node.js, Python, Java, Go, and Bun with automatic panel provisioning right after checkout.</p>
              <ul className="showcase-specs">
                <li><Check size={14} /> <IntelLogo size={15} /> Platinum 8160 · America</li>
                <li><Check size={14} /> Auto-deploys immediately on payment</li>
                <li><Check size={14} /> Node.js, Python, Java, Go &amp; Bun</li>
              </ul>
              <div className="showcase-foot">
                <div className="showcase-price">
                  <small>STARTING AT</small>
                  <strong>{botStart}<span>/mo</span></strong>
                </div>
                <span className="showcase-cta">Deploy Bot <ArrowRight size={15} /></span>
              </div>
            </div>
          </button>

          <button type="button" className="showcase-card showcase-card-free" data-reveal style={{ '--reveal-delay': '210ms' } as CSSProperties} onClick={() => navigate('free')}>
            <div className="workload-visual workload-visual-free" aria-hidden="true">
              <div className="wv-grid-bg" />
              <div className="wv-top-row">
                <span className="wv-tag">FREE FOREVER TIER</span>
                <span className="wv-tag-right">DISCORD OAUTH</span>
              </div>
              <div className="wv-free-flow">
                <span className="wv-emblem wv-emblem-discord"><DiscordBotLogo size={26} tone="white" /></span>
                <span className="wv-flow-arrow"><ArrowRight size={15} /></span>
                <div className="wv-free-pill-pair">
                  <span><RuntimeLogo runtime="Node.js" size={18} /> Node.js</span>
                  <span><RuntimeLogo runtime="Python" size={18} /> Python</span>
                </div>
              </div>
              <div className="wv-bottom-strip">
                <span className="wv-mono-chip">1 GB RAM · 1 Server / Discord</span>
                <span className="wv-flags"><LocationFlag place="America" /></span>
              </div>
            </div>
            <div className="showcase-body">
              <div className="showcase-head">
                <span className="showcase-icon showcase-icon-free"><Sparkles size={20} /></span>
                <div>
                  <span className="showcase-sub">FREE BOT TIER</span>
                  <h3>Free Bot Hosting</h3>
                </div>
              </div>
              <p>Sign in with Discord, agree to the hosting rules, and launch a 1 GB RAM Node.js or Python container at zero cost.</p>
              <ul className="showcase-specs">
                <li><Check size={14} /> 1 GB dedicated RAM · Free tier</li>
                <li><Check size={14} /> Node.js &amp; Python containers</li>
                <li><Check size={14} /> Verified Discord OAuth launcher</li>
              </ul>
              <div className="showcase-foot">
                <div className="showcase-price">
                  <small>ZERO COST</small>
                  <strong>{freePrice}<span> · free</span></strong>
                </div>
                <span className="showcase-cta">Launch Free Bot <ArrowRight size={15} /></span>
              </div>
            </div>
          </button>
        </div>
      </section>

      <section className="section page-width">
        <ClientWorkspaceShowcase navigate={navigate} />
      </section>

      <LocationLab navigate={navigate} />
      <Faq />
      <DiscordBanner />
    </>
  );
}

function ClientWorkspaceShowcase({ navigate }: { navigate: (v: View) => void }) {
  const [tab, setTab] = useState<'servers' | 'billing' | 'tickets'>('servers');

  return (
    <div className="panel-showcase" data-reveal>
      <div className="panel-showcase-copy">
        <span className="section-kicker">CLIENT WORKSPACE</span>
        <h2>Servers, billing, and support in one clean area.</h2>
        <p>
          Every service connects directly to your Purrlix Client Area. View server details and Pterodactyl panel credentials, track UPI or Crypto payments, download tax invoices, and open support tickets.
        </p>
        <div className="panel-showcase-list">
          <div className="panel-showcase-point">
            <Server size={17} />
            <div>
              <b>Panel &amp; Server Details</b>
              <small>Server IP, node location &amp; panel credentials</small>
            </div>
          </div>
          <div className="panel-showcase-point">
            <CreditCard size={17} />
            <div>
              <b>Automated Billing</b>
              <small>UPI &amp; Crypto settlement with order tracker</small>
            </div>
          </div>
          <div className="panel-showcase-point">
            <KeyRound size={17} />
            <div>
              <b>Panel Credentials</b>
              <small>Set your custom password via email link</small>
            </div>
          </div>
          <div className="panel-showcase-point">
            <FileText size={17} />
            <div>
              <b>Invoices &amp; Tickets</b>
              <small>Printable HTML statements &amp; direct support</small>
            </div>
          </div>
        </div>
        <button type="button" className="button button-fire button-large" onClick={() => navigate('account')}>
          Open Client Area <ArrowRight size={16} />
        </button>
      </div>

      <div className="workspace-preview" aria-label="Purrlix Client Area preview">
        <div className="workspace-preview-head">
          <div className="workspace-preview-brand">
            <img src="./purrlix-logo.png" alt="" />
            <span>Purrlix Client Area</span>
          </div>
          <div className="workspace-preview-tabs" role="tablist" aria-label="Preview client area section">
            <button type="button" role="tab" aria-selected={tab === 'servers'} className={tab === 'servers' ? 'active' : ''} onClick={() => setTab('servers')}>My Servers</button>
            <button type="button" role="tab" aria-selected={tab === 'billing'} className={tab === 'billing' ? 'active' : ''} onClick={() => setTab('billing')}>Orders &amp; Invoices</button>
            <button type="button" role="tab" aria-selected={tab === 'tickets'} className={tab === 'tickets' ? 'active' : ''} onClick={() => setTab('tickets')}>Tickets</button>
          </div>
        </div>

        <div className="workspace-preview-body" key={tab}>
          {tab === 'servers' && (
            <div className="wp-stack">
              <div className="wp-card">
                <div className="wp-card-top">
                  <div>
                    <small>BOT HOSTING · AMERICA</small>
                    <strong>Discord Bot Container</strong>
                  </div>
                  <span className="client-status good"><i /> Active</span>
                </div>
                <div className="wp-spec-row">
                  <span><b>RAM</b> 4 GB</span>
                  <span><b>CPU</b> 150%</span>
                  <span><b>DISK</b> 10 GB NVMe</span>
                  <span><b>RUNTIME</b> Node.js</span>
                </div>
                <div className="wp-card-foot">
                  <span>Panel access unlocked via your Client Area</span>
                  <button type="button" className="wp-link-btn" onClick={() => navigate('bots')}>Configure Bot <ArrowRight size={13} /></button>
                </div>
              </div>
              <div className="wp-card">
                <div className="wp-card-top">
                  <div>
                    <small>FREE BOT HOSTING</small>
                    <strong>1 GB Free Starter Bot</strong>
                  </div>
                  <span className="client-status waiting"><i /> Discord Verified</span>
                </div>
                <div className="wp-card-foot">
                  <span>Node.js or Python · 1 server per Discord account</span>
                  <button type="button" className="wp-link-btn" onClick={() => navigate('free')}>Open Launcher <ArrowRight size={13} /></button>
                </div>
              </div>
            </div>
          )}

          {tab === 'billing' && (
            <div className="wp-stack">
              <div className="wp-card">
                <div className="wp-card-top">
                  <div>
                    <small>AUTOMATED CHECKOUT</small>
                    <strong>UPI &amp; Crypto Payment Link</strong>
                  </div>
                  <span className="client-status good"><i /> Auto-Verify</span>
                </div>
                <div className="wp-spec-row">
                  <span><b>UPI</b> Instant QR</span>
                  <span><b>CRYPTO</b> BTC / LTC / USDT</span>
                  <span><b>INVOICE</b> Printable HTML</span>
                  <span><b>COUPONS</b> Live Apply</span>
                </div>
                <div className="wp-card-foot">
                  <span>View payment status &amp; invoices inside your Client Area</span>
                  <button type="button" className="wp-link-btn" onClick={() => navigate('account')}>Open Client Area <ArrowRight size={13} /></button>
                </div>
              </div>
            </div>
          )}

          {tab === 'tickets' && (
            <div className="wp-stack">
              <div className="wp-card">
                <div className="wp-card-top">
                  <div>
                    <small>SUPPORT DESK</small>
                    <strong>Billing &amp; Server Assistance</strong>
                  </div>
                  <span className="client-status good"><i /> Ticket Ready</span>
                </div>
                <p className="wp-note">
                  Submit technical questions, plan upgrade requests, or manual Minecraft &amp; VPS inquiries directly from your account dashboard or Discord.
                </p>
                <div className="wp-card-foot">
                  <span>Linked to your active services &amp; Discord reviews</span>
                  <button type="button" className="wp-link-btn" onClick={() => navigate('feedback')}>Read Reviews <ArrowRight size={13} /></button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function LocationLab({ navigate }: { navigate: (v: View) => void }) {
  const profiles: Array<{ id: string; label: string; target: View; location: string; processor: string; network: string }> = [
    { id: 'mc-budget', label: 'Minecraft · Budget', target: 'minecraft', location: 'Ghaziabad, India', processor: 'Intel Xeon E5-2697 v4', network: 'DDoS Protected' },
    { id: 'mc-performance', label: 'Minecraft · Performance', target: 'minecraft', location: 'Noida, India', processor: 'AMD EPYC 7K62', network: 'DDoS Protected' },
    { id: 'mc-deluxe', label: 'Minecraft · Deluxe', target: 'minecraft', location: 'USA · Netherlands', processor: 'Top-end Ryzen', network: 'DDoS Protected' },
    { id: 'vps-mumbai', label: 'Premium VPS · Mumbai', target: 'vps', location: 'Mumbai, India', processor: 'Intel Xeon Gold 6138', network: '1 Gbps Uplink' },
    { id: 'vps-budget-india', label: 'Budget VPS · India', target: 'vps', location: 'India', processor: 'Intel Xeon v2', network: '200 Mbps – 1 Gbps' },
    { id: 'vps-budget-usa', label: 'Budget VPS · USA', target: 'vps', location: 'USA', processor: 'Intel Platinum 8160', network: '200 Mbps – 1 Gbps' },
    { id: 'bots', label: 'Bot Hosting · America', target: 'bots', location: 'America', processor: 'Intel Platinum 8160', network: 'Auto-Deploy Ready' },
  ];
  const [active, setActive] = useState(profiles[0].id);
  const [copied, setCopied] = useState(false);
  const profile = profiles.find((item) => item.id === active) ?? profiles[0];
  const copyProfile = async () => {
    const text = `service=${profile.label}\nlocation=${profile.location}\nprocessor=${profile.processor}\nnetwork=${profile.network}`;
    try { await navigator.clipboard.writeText(text); setCopied(true); window.setTimeout(() => setCopied(false), 1600); } catch { setCopied(false); }
  };

  return (
    <section className="section page-width" id="locations" data-reveal>
      <SectionHeading
        eyebrow="Regional Nodes"
        title="Inspect hardware by location."
        note="Select any datacenter node below to inspect its listed CPU silicon, network tier, and configurator."
      />
      <div className="location-lab">
        <div className="location-lab-list" role="tablist" aria-label="Select regional datacenter node">
          {profiles.map((item) => (
            <button
              type="button"
              role="tab"
              aria-selected={item.id === active}
              key={item.id}
              className={`location-lab-row${item.id === active ? ' active' : ''}`}
              onClick={() => setActive(item.id)}
            >
              <span className="location-flag"><LocationFlag place={item.location} /></span>
              <span className="location-lab-row-copy">
                <strong>{item.location}</strong>
                <small>{item.label}</small>
              </span>
              <ChevronRight size={15} />
            </button>
          ))}
        </div>

        <div className="location-lab-data">
          <span className="section-kicker">Selected Region</span>
          <h3><LocationFlag place={profile.location} /> {profile.location}</h3>
          <div className="location-facts">
            <div><small>SERVICE</small><strong>{profile.label}</strong></div>
            <div><small>PROCESSOR</small><strong className="cpu-fact-value"><CpuBrandMark processor={profile.processor} /> {profile.processor}</strong></div>
            <div><small>NETWORK</small><strong>{profile.network}</strong></div>
          </div>
          <p className="location-hint">Actual round-trip latency depends on your ISP routing to the selected region.</p>
          <div className="location-lab-actions">
            <button type="button" className="button button-fire" onClick={() => navigate(profile.target)}>
              Configure in {profile.location.split(',')[0]} <ArrowRight size={15} />
            </button>
            <button type="button" className="button button-outline" onClick={copyProfile}>
              <FileCode2 size={15} /> {copied ? 'Copied specs' : 'Copy node specs'} {copied && <Check size={14} />}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function Faq() {
  const [query, setQuery] = useState('');
  const faqs = [
    ['Are Minecraft monthly prices shown as totals?', 'Yes. Displayed monthly prices include the applicable ₹50 Budget or Performance addition, or ₹100 Deluxe addition.'],
    ['How do I buy Minecraft servers or Cloud VPS plans?', 'Minecraft servers and Cloud VPS plans are ordered through our Discord server (https://discord.gg/2D8Q9WTzTT). Paid Bot Hosting is purchased directly on-site.'],
    ['Are the Minecraft servers operated by Purrlix?', 'Purrlix resells the listed Minecraft plans running on verified supplier infrastructure with full support through our team.'],
    ['Where are the VPS locations and CPUs?', 'Premium VPS is in Mumbai (Intel Xeon Gold 6138). Budget VPS is available in India (Intel Xeon v2) and USA (Intel Platinum 8160). Thailand is currently out of stock.'],
    ['How fast does Bot Hosting deploy?', 'Paid Bot Hosting containers provision automatically on America Intel Platinum 8160 nodes the moment your UPI or Crypto payment settles.'],
  ];
  const filtered = faqs.filter(([question, answer]) => `${question} ${answer}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <section className="section page-width" id="faq" data-reveal>
      <SectionHeading eyebrow="FAQ" title="Straight answers." note="Search common questions or ask our support team in Discord." />
      <label className="faq-search">
        <Search />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search plans, hardware, billing…" aria-label="Search frequently asked questions" />
      </label>
      <div className="faq-list">
        {filtered.map(([q, a]) => (
          <details className="faq-item" key={q}>
            <summary>{q}<ChevronDown size={17} /></summary>
            <p>{a}</p>
          </details>
        ))}
        {filtered.length === 0 && <p className="faq-empty">No matching questions. Ask our community on Discord.</p>}
      </div>
    </section>
  );
}

function DiscordBanner() {
  return (
    <section className="section page-width" data-reveal>
      <div className="discord-banner">
        <div className="discord-mark"><DiscordBotLogo size={24} /></div>
        <div>
          <span className="section-kicker">Purrlix Discord</span>
          <h2>Join the Purrlix Discord community.</h2>
          <p>Get direct help from staff, read maintenance notices, and place Minecraft or Cloud VPS orders in tickets.</p>
        </div>
        <div className="discord-count">
          <span>DISCORD</span>
          <small>COMMUNITY</small>
        </div>
        <a className="button button-fire button-large" href={DISCORD} target="_blank" rel="noreferrer">
          Join Discord <ArrowUpRight size={16} />
        </a>
      </div>
    </section>
  );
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
  return (
    <div className="cart-totals">
      <div><span>Monthly total · {displayCurrency}</span><strong>{money(displayCurrency, total)}</strong></div>
      <small>{lines.length ? `Approximate display conversion · ECB reference · ${EXCHANGE_DATE}.` : 'Add a plan to see your subtotal.'}</small>
    </div>
  );
}

function CartDrawer({ open, lines, displayCurrency, onClose, onChange, onRemove, onCheckout }: { open: boolean; lines: CartLine[]; displayCurrency: DisplayCurrency; onClose: () => void; onChange: (key: string, delta: number) => void; onRemove: (key: string) => void; onCheckout: () => void }) {
  if (!open) return null;
  const hasPrimaryPlan = lines.some((l) => l.service !== 'Add-on');
  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="cart-drawer" role="dialog" aria-modal="true" aria-label="Shopping cart" onClick={(event) => event.stopPropagation()}>
        <div className="drawer-head">
          <div>
            <span className="section-kicker">PURRLIX ORDER</span>
            <h2>Your cart <small>{lines.reduce((count, line) => count + line.quantity, 0)}</small></h2>
          </div>
          <button onClick={onClose} aria-label="Close cart"><X size={16} /></button>
        </div>
        <div className="drawer-lines">
          {lines.length === 0 && (
            <div className="cart-empty">
              <ShoppingCart size={28} />
              <h3>Your cart is empty.</h3>
              <p>Choose a Bot Hosting plan to build your order.</p>
            </div>
          )}
          {lines.map((line) => (
            <article className="cart-line" key={line.key}>
              <div className="cart-line-top">
                <span className="cart-service-label">{line.service}</span>
                <button onClick={() => onRemove(line.key)} aria-label={`Remove ${line.title}`}><Trash2 size={14} /></button>
              </div>
              <h3>{line.title}</h3>
              <p><MapPin size={12} /> {line.location} <span>·</span> Monthly</p>
              {line.options?.map((option) => <small className="cart-option" key={option}>{option}</small>)}
              <div className="cart-line-bottom">
                <strong>{money(displayCurrency, convertAmount(line.price, line.currency, displayCurrency))}<small>/mo</small></strong>
                <div className="quantity-control">
                  <button onClick={() => onChange(line.key, -1)} aria-label={`Reduce ${line.title} quantity`}><Minus size={12} /></button>
                  <b>{line.quantity}</b>
                  <button onClick={() => onChange(line.key, 1)} aria-label={`Increase ${line.title} quantity`}><Plus size={12} /></button>
                </div>
              </div>
            </article>
          ))}
        </div>
        <div className="drawer-summary">
          <CartTotals lines={lines} displayCurrency={displayCurrency} />
          <button className="button button-fire button-large" disabled={!hasPrimaryPlan} onClick={onCheckout}>
            Proceed to Checkout <ArrowRight size={16} />
          </button>
          <a className="drawer-continue" href="#bots" onClick={(event) => { event.preventDefault(); onClose(); }}>
            Continue browsing Bot Hosting
          </a>
        </div>
      </aside>
    </div>
  );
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
  if (serviceLower.includes('minecraft')) {
    for (const tier of Object.values(minecraftPlans)) {
      const idx = tier.names.findIndex((n) => n.toLowerCase() === titleClean.toLowerCase());
      if (idx >= 0 && mcResources[idx]) {
        return { ram: `${mcResources[idx][0]} GB`, cpu: `${mcResources[idx][1]}%`, storage: `${mcResources[idx][2]} GB NVMe`, processor: tier.cpu };
      }
    }
  }
  return { ram: 'Dedicated', cpu: 'Allocated', storage: 'NVMe SSD', processor: 'Purrlix Cloud' };
}

function getCheckoutAllowedLocations(line: CartLine): string[] {
  const s = line.service.toLowerCase();
  const titleClean = line.title.replace(/^VPS\s+|^Bot\s+/i, '').trim().toLowerCase();
  if (s.includes('bot')) return ['America'];
  if (s.includes('vps')) {
    return line.price <= 1350 && !line.location.includes('Mumbai')
      ? ['India', 'USA']
      : ['Mumbai, India'];
  }
  if (s.includes('minecraft')) {
    for (const tier of Object.values(minecraftPlans)) {
      if (tier.names.some((n) => n.toLowerCase() === titleClean)) {
        return tier.locations;
      }
    }
    return ['Ghaziabad, India', 'Narasapuram, India', 'Noida, India', 'USA', 'Netherlands'];
  }
  return [line.location || 'America'];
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
  const [customerName, setCustomerName] = useState(authUser?.name || '');
  const [code, setCode] = useState('');
  const [checkoutStep, setCheckoutStep] = useState<'review' | 'verify-code'>('review');
  const [codeMessage, setCodeMessage] = useState('');
  const [sendingCode, setSendingCode] = useState(false);
  const [verifyingCode, setVerifyingCode] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'CRYPTO'>('UPI');
  const [cryptoCoin, setCryptoCoin] = useState<CryptoCoin>('LTC');
  const [cryptoRates, setCryptoRates] = useState<Record<string, number>>({});
  const [couponInput, setCouponInput] = useState(() => {
    try { return (localStorage.getItem('purrlix-coupon-code') || '').trim().toUpperCase(); } catch { return ''; }
  });
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountInr: number; finalInr: number; summary: string } | null>(null);
  const [couponMessage, setCouponMessage] = useState('');
  const [couponError, setCouponError] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authUser?.name && !customerName) setCustomerName(authUser.name);
  }, [authUser, customerName]);

  useEffect(() => {
    fetch('/api/crypto/rates')
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { rates?: Record<string, number> } | null) => {
        if (d?.rates) setCryptoRates(d.rates);
      })
      .catch(() => {});
  }, []);

  const hasPrimaryPlan = lines.some((l) => l.service !== 'Add-on');
  const hasBotPlan = lines.some((l) => l.service.toLowerCase().includes('bot'));
  const hasManualPlan = lines.some((l) => l.service !== 'Add-on' && !l.service.toLowerCase().includes('bot'));
  const accountEmail = (authUser?.email || '').trim().toLowerCase();
  const inrSubtotal = lines.reduce((sum, l) => sum + convertAmount(l.price, l.currency, 'INR') * l.term * l.quantity, 0);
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

  return (
    <section className="checkout-page page-width">
      <button className="back-link" onClick={onBack}><ArrowDown className="back-arrow" /> Back to plans</button>
      <div className="checkout-heading">
        <span className="section-kicker">AUTOMATED CHECKOUT</span>
        <h1>Review &amp; pay.</h1>
        <p>
          Select Automatic UPI or Automatic Crypto. {hasBotPlan && !hasManualPlan ? 'Your Bot Hosting container is auto-created on the panel upon payment confirmation.' : 'Payments & invoices confirm automatically; Bot Hosting auto-creates instantly while Minecraft & VPS orders are set up by our team.'}
        </p>
      </div>
      <div className="checkout-grid">
        <div className="checkout-items">
          {lines.length === 0 ? (
            <div className="checkout-empty">
              <ShoppingCart size={28} />
              <h2>No plans in your cart</h2>
              <p>Browse a service to add a plan.</p>
              <button className="button button-fire" onClick={onBack}>Browse plans</button>
            </div>
          ) : (
            <>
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
                        <p className="cpu-inline-chip"><MapPin size={13} /> {line.location} · Monthly · <CpuBrandMark processor={specs.processor} /> {specs.processor}</p>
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
                  <span><Check size={14} /> Automated UPI &amp; Crypto settlement</span>
                  <span><Check size={14} /> Instant panel credentials</span>
                  <span><Check size={14} /> Discord &amp; ticket support</span>
                </div>
              </div>
            </>
          )}
        </div>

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
        </form>
      </div>
    </section>
  );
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

  return (
    <section className="auth-page page-width">
      <div className="auth-card">
        <div className="auth-brand"><Brand /></div>
        <span className="section-kicker">PURRLIX ACCOUNT</span>
        <h1>{forgotMode ? (resetToken ? 'Set your new password.' : 'Forgot password.') : registering ? 'Create your account.' : 'Welcome back.'}</h1>
        <p>{forgotMode ? (resetToken ? `OTP verified for ${email.trim().toLowerCase()}. Choose a new password below.` : 'Enter your Gmail address to receive a 6-digit OTP, then verify it to reveal the new password option.') : registering ? 'Create your account to manage hosting, invoices, and server credentials.' : 'Log in with your email and password to continue.'}</p>
        <div className="auth-tabs">
          <button type="button" className={!registering && !forgotMode ? 'active' : ''} onClick={() => { setForgotMode(false); setResetToken(''); setError(''); setOtpMessage(''); navigate('login'); }}>Sign in</button>
          <button type="button" className={registering ? 'active' : ''} onClick={() => { setForgotMode(false); setResetToken(''); setError(''); setOtpMessage(''); navigate('register'); }}>Create account</button>
        </div>
        <form onSubmit={submit} className="auth-form">
          {registering && <label>Full name<input type="text" name="name" autoComplete="name" maxLength={80} required value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name" /></label>}
          <label>
            Email address
            <div className="px-email-otp-row">
              <input type="email" name="email" autoComplete="email" inputMode="email" maxLength={254} required disabled={forgotMode && Boolean(resetToken)} value={email} onChange={(event) => { setEmail(event.target.value); if (resetToken) setResetToken(''); }} placeholder="you@gmail.com" />
              {((forgotMode && !resetToken) || (registering && smtpConfigured)) && (
                <button type="button" className="button button-outline px-otp-send-btn" disabled={otpBusy} onClick={() => void sendOtp(forgotMode ? 'reset-password' : 'register')}>
                  {otpBusy ? 'Sending…' : 'Send OTP'}
                </button>
              )}
            </div>
          </label>
          {registering && <label>Discord username (optional)<input type="text" maxLength={80} value={discordName} onChange={(event) => setDiscordName(event.target.value)} placeholder="@username" /></label>}
          {forgotMode && !resetToken && (
            <label>
              6-digit Gmail OTP
              <div className="px-email-otp-row">
                <input type="text" inputMode="numeric" maxLength={6} required value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="Enter 6-digit OTP" />
                <button type="button" className="button button-fire px-otp-send-btn" disabled={verifyOtpBusy} onClick={() => void verifyForgotOtp()}>
                  {verifyOtpBusy ? 'Checking…' : 'Verify OTP'}
                </button>
              </div>
            </label>
          )}
          {forgotMode && resetToken && <div className="px-verified-pill"><CheckCircle2 size={15} /><span>Gmail OTP verified — enter your new password below</span></div>}
          {registering && smtpConfigured && <label>6-digit Gmail code {requireEmailVerification ? '' : '(optional)'}<input type="text" inputMode="numeric" maxLength={6} required={requireEmailVerification} value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="6-digit code" /></label>}
          {(!forgotMode || Boolean(resetToken)) && <label>{forgotMode ? 'New password' : 'Password'}<span className="password-control"><input type={showPassword ? 'text' : 'password'} name="password" autoComplete={registering || forgotMode ? 'new-password' : 'current-password'} minLength={registering || forgotMode ? 10 : undefined} maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder={registering || forgotMode ? 'At least 10 characters' : 'Your password'} /><button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((v) => !v)}>{showPassword ? <EyeOff size={16} /> : <Eye size={16} />}</button></span></label>}
          {(registering || (forgotMode && Boolean(resetToken))) && <label>Confirm {forgotMode ? 'new ' : ''}password<input type={showPassword ? 'text' : 'password'} name="confirm-password" autoComplete="new-password" minLength={10} maxLength={128} required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter your password again" />{confirmPassword && <small className={confirmPassword === password ? 'password-match' : 'password-mismatch'}>{confirmPassword === password ? 'Passwords match.' : 'Passwords do not match yet.'}</small>}</label>}
          {otpMessage && <p className="client-success-message">{otpMessage}</p>}
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="button button-fire auth-submit" type="submit" disabled={busy || verifyOtpBusy}>
            {busy || verifyOtpBusy ? 'Please wait…' : forgotMode ? (resetToken ? 'Save new password' : 'Verify OTP & Continue') : registering ? 'Create account' : 'Sign in'} <ArrowRight size={15} />
          </button>
        </form>
        {!registering && !forgotMode && <div className="px-auth-alt-links"><button type="button" className="client-text-button px-forgot-btn" onClick={() => { setForgotMode(true); setResetToken(''); setOtp(''); setPassword(''); setConfirmPassword(''); setError(''); setOtpMessage(''); }}>Forgot password?</button></div>}
        {forgotMode && <button type="button" className="client-text-button px-forgot-btn" onClick={() => { setForgotMode(false); setResetToken(''); setOtp(''); setError(''); setOtpMessage(''); }}>Back to Sign in</button>}
        {!registering && !forgotMode && demoLoginEnabled && <button type="button" className="button button-outline auth-demo-btn" disabled={busy} onClick={previewLogin}>Preview test account</button>}
        <small className="auth-note">Your account details stay protected. We never display or share your password.</small>
      </div>
    </section>
  );
}

const avatarPresets = ['violet', 'aurora', 'ember', 'orbit', 'glitch', 'lilac', 'signal', 'nebula'];
function Avatar({ user, size = 'normal', onClick }: { user: AuthUser; size?: 'small' | 'normal' | 'large'; onClick?: () => void }) {
  const avatar = user.avatar || '';
  const preset = avatar.startsWith('preset:') ? avatar.slice(7) : '';
  const initials = (user.name || user.email).split(/[\s@._-]+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase();
  return <button type="button" className={`client-avatar avatar-${size} ${preset ? `avatar-preset-${preset}` : ''}`} onClick={onClick} aria-label="Edit profile avatar">{preset ? <i aria-hidden="true" /> : <><b>{initials || 'P'}</b>{avatar && <img src={avatar} alt="" onError={(event) => { event.currentTarget.style.display = 'none'; }} />}</>}</button>;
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
  const filteredServers = servers.filter((server) => (filter === 'All' || server.service.toLowerCase().includes(filter.toLowerCase().replace('cloud vps', 'vps').replace('bots', 'bot'))) && `${server.name} ${server.plan} ${server.location}`.toLowerCase().includes(search.toLowerCase()));
  const filteredInvoices = invoices.filter((item) => `${item.invoiceNo} ${item.description} ${item.status}`.toLowerCase().includes(search.toLowerCase()) && (filter === 'All' || item.status === filter));
  const filteredTickets = tickets.filter((item) => filter === 'All' || item.status.toLowerCase() === filter.toLowerCase());

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setProfileError('');
    setProfileMessage('');
    try {
      const response = await fetch('/api/client/profile', { method: 'PUT', credentials: 'same-origin', headers: purrlixAuthHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify(profile) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      onUserChange(result.user);
      setProfileMessage('Your profile has been saved.');
      setAvatarOpen(false);
    } catch (cause) {
      setProfileError(cause instanceof Error ? cause.message : 'Could not save your profile.');
    }
  };

  const uploadAvatar = (file?: File) => {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type) || file.size > 1024 * 1024) {
      setProfileError('Choose a PNG, JPEG, WEBP, or GIF image under 1 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setProfile((current) => ({ ...current, avatar: String(reader.result) }));
    reader.readAsDataURL(file);
  };

  const submitTicket = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTicketBusy(true);
    setTicketError('');
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch('/api/client/tickets', { method: 'POST', credentials: 'same-origin', headers: purrlixAuthHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ subject: form.get('subject'), category: form.get('category'), serverName: form.get('serverName'), details: form.get('details') }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setTicketSuccess(`${result.ticket.ticketNo} was created.`);
      setTicketOpen(false);
      refresh();
    } catch (cause) {
      setTicketError(cause instanceof Error ? cause.message : 'Could not create your ticket.');
    } finally {
      setTicketBusy(false);
    }
  };

  const changePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setPasswordError('');
    setPasswordMessage('');
    try {
      const response = await fetch('/api/client/password', { method: 'POST', credentials: 'same-origin', headers: purrlixAuthHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ currentPassword, newPassword }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setCurrentPassword('');
      setNewPassword('');
      setPasswordMessage('Password updated.');
    } catch (cause) {
      setPasswordError(cause instanceof Error ? cause.message : 'Could not change your password.');
    }
  };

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

  return (
    <section className="client-area page-width">
      <aside className="client-sidebar">
        <div className="client-profile-mini">
          <Avatar user={{ ...initialUser, ...profile }} size="large" onClick={() => { setSection('Profile Settings'); setAvatarOpen(true); }} />
          <div><strong>{profile.name}</strong><small>{initialUser.email}</small></div>
          <button type="button" aria-label="Edit avatar" onClick={() => { setSection('Profile Settings'); setAvatarOpen(true); }}><Pencil size={13} /></button>
        </div>
        <span className="client-nav-label">WORKSPACE</span>
        {nav.map(([label, icon]) => (
          <button key={label} data-client-section={label} className={`client-side-link ${section === label ? 'active' : ''}`} onClick={() => { setSection(label); setSearch(''); setFilter('All'); }}>
            <i>{icon}</i>{label}{label === 'Support Tickets' && openTickets > 0 && <b>{openTickets}</b>}
          </button>
        ))}
        <div className="client-sidebar-bottom">
          <button onClick={() => navigate('bots')}><PlusCircle size={14} /> Order new service</button>
          <button onClick={onLogout}><LogOut size={14} /> Sign out</button>
        </div>
      </aside>

      <div className="client-workspace">
        <div className="client-topline">
          <div className="client-breadcrumb"><span>CLIENT AREA</span><ChevronRight size={13} /><b>{section}</b></div>
          <div className="client-top-right"><span className="client-secure"><i /> ACCOUNT SECURE</span><Avatar user={{ ...initialUser, ...profile }} size="small" onClick={() => { setSection('Profile Settings'); setAvatarOpen(true); }} /></div>
        </div>
        <div className="client-main">
          <div className="client-mobile-nav">
            <label>CLIENT AREA<select value={section} onChange={(event) => setSection(event.target.value as ClientSection)}>{nav.map(([label]) => <option key={label} value={label}>{label}</option>)}</select><ChevronDown /></label>
          </div>
          <div className="client-heading">
            <div>
              <span className="section-kicker">PURRLIX / CLIENT AREA</span>
              <h1>{section === 'Overview' ? `Good to see you, ${profile.name.split(' ')[0]}.` : section}</h1>
              <p>{section === 'Overview' ? 'Your services, billing, and support in one place.' : section === 'My Servers' ? 'See what you own, where it runs, and when it renews.' : section === 'Invoices' ? 'Your monthly charges and payment records.' : section === 'Order Tracker' ? 'Follow the progress of your latest orders.' : section === 'Support Tickets' ? 'Get help from the Purrlix team.' : 'Manage the details connected to your account.'}</p>
            </div>
            <button className="button button-fire" onClick={() => navigate('bots')}>Order new server <ArrowRight size={14} /></button>
          </div>

          {error && <div className="client-alert error"><CircleHelp />{error}<button onClick={refresh}>Try again</button></div>}
          {ticketSuccess && <div className="client-alert success"><CheckCircle2 />{ticketSuccess}<button onClick={() => setTicketSuccess('')}><X size={14} /></button></div>}

          {loading && !data ? <div className="client-loading"><i /> Loading your client area…</div> : <>
            {section === 'Overview' && <>
              <div className="client-welcome">
                <div className="client-welcome-orb"><Avatar user={{ ...initialUser, ...profile }} size="large" onClick={() => { setSection('Profile Settings'); setAvatarOpen(true); }} /></div>
                <div><span className="section-kicker">YOUR PURRLIX ACCOUNT{initialUser.email === 'demo@purrlix.gg' ? ' · SHOWCASE' : ''}</span><h2>Everything you run,<br /><em>at a glance.</em></h2><p>{initialUser.email === 'demo@purrlix.gg' ? 'Showcase records demonstrate the client area. They are sample data, not paid customer services.' : 'Manage hosting, follow orders, and keep your billing details current.'}</p></div>
                <div className="client-welcome-meta"><span>MEMBER SINCE</span><b>{dateLabel(initialUser.createdAt)}</b></div>
              </div>
              <div className="client-stat-grid">
                <article><span><Server /></span><small>ACTIVE SERVICES</small><strong>{activeServers}</strong><i>{servers.length} total services</i></article>
                <article><span><BadgeDollarSign /></span><small>PAID INVOICES</small><strong>{paidCount}</strong><i>{invoices.length} total invoices</i></article>
                <article><span><CalendarDays /></span><small>NEXT RENEWAL</small><strong className="client-stat-date">{servers.length ? dateLabel(servers.slice().sort((a, b) => a.renewalAt.localeCompare(b.renewalAt))[0].renewalAt) : '—'}</strong><i>{servers.length ? 'Upcoming service date' : 'No services yet'}</i></article>
                <article><span><Headphones /></span><small>OPEN TICKETS</small><strong>{openTickets}</strong><i>{tickets.length} total requests</i></article>
              </div>
              <div className="client-overview-grid">
                <section className="client-card"><div className="client-card-head"><div><span className="section-kicker">YOUR SERVICES</span><h3>Active servers</h3></div><button className="client-text-button" onClick={() => setSection('My Servers')}>View all <ArrowRight size={13} /></button></div>{servers.length ? servers.slice(0, 3).map((server) => <ServerRow key={server.id} server={server} onManage={() => setManageServer(server)} />) : <EmptyState icon={<Server />} title="Your first server starts here." copy="Choose Minecraft, bot hosting, or a cloud VPS plan to get started." action="Explore plans" onClick={() => navigate('bots')} />}</section>
                <section className="client-card"><div className="client-card-head"><div><span className="section-kicker">RECENT BILLING</span><h3>Latest invoices</h3></div><button className="client-text-button" onClick={() => setSection('Invoices')}>View all <ArrowRight size={13} /></button></div>{invoices.length ? invoices.slice(0, 4).map((item) => <InvoiceRow key={item.id} item={item} onClick={() => setInvoice(item)} />) : <EmptyState icon={<FileText />} title="No invoices yet." copy="Invoices will appear here once you place an order." action="Browse hosting" onClick={() => navigate('bots')} />}</section>
              </div>
              {cart.length > 0 && <section className="client-card client-cart-card"><div className="client-card-head"><div><span className="section-kicker">READY WHEN YOU ARE</span><h3>{cart.length} plan{cart.length === 1 ? '' : 's'} in your cart</h3></div><strong>{money(displayCurrency, cart.reduce((sum, line) => sum + convertAmount(line.price, line.currency, displayCurrency) * line.quantity, 0))}<small>/mo</small></strong></div><p>Verify your Gmail, redeem any promo code, and pay via UPI or Crypto. You will receive an email link to set your Panel ID &amp; password after purchase.</p><div className="client-order-controls"><button className="button button-fire" onClick={() => navigate('checkout')}>Proceed to Checkout <ArrowRight size={14} /></button></div></section>}
            </>}

            {section === 'My Servers' && <><div className="client-toolbar"><div className="client-filter-pills">{['All', 'Minecraft', 'Bots', 'Cloud VPS'].map((item) => <button key={item} className={filter === item ? 'selected' : ''} onClick={() => setFilter(item)}>{item}</button>)}</div><label className="client-search"><Search size={14} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search your servers" /></label></div><div className="client-server-list">{filteredServers.length ? filteredServers.map((server) => <ServerCard key={server.id} server={server} onManage={() => setManageServer(server)} />) : <EmptyState icon={<Server />} title="No active services yet." copy="Servers appear in My Services automatically once your payment is confirmed." action="Browse services" onClick={() => navigate('bots')} />}</div></>}

            {section === 'Invoices' && <><div className="client-toolbar"><div className="client-filter-pills">{['All', 'PAID', 'PENDING', 'EXPIRED'].map((item) => <button key={item} className={filter === item ? 'selected' : ''} onClick={() => setFilter(item)}>{item === 'All' ? item : item[0] + item.slice(1).toLowerCase()}</button>)}</div><label className="client-search"><Search size={14} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search invoice, service" /></label></div><div className="client-table-wrap"><table className="client-table"><thead><tr><th>INVOICE</th><th>DATE</th><th>SERVICE</th><th>METHOD</th><th>STATUS</th><th>AMOUNT</th><th /></tr></thead><tbody>{filteredInvoices.map((item) => <tr key={item.id}><td><b>{item.invoiceNo}</b></td><td>{dateLabel(item.createdAt)}</td><td>{item.description}</td><td>{item.method}</td><td><StatusPill status={item.status} /></td><td><strong>{money(item.currency as DisplayCurrency, item.amount)}</strong></td><td>{item.status === 'PAID' ? <button className="client-text-button" onClick={() => setInvoice(item)}>Tax Invoice</button> : item.orderNo ? <button className="client-text-button" onClick={() => onOpenPayLink(item.orderNo!)}>Pay Now</button> : <button className="client-text-button" onClick={() => setInvoice(item)}>Details</button>}</td></tr>)}</tbody></table>{!filteredInvoices.length && <EmptyState icon={<FileText />} title="No matching invoices." copy="When an order is placed, its invoice is listed here." />}</div></>}

            {section === 'Order Tracker' && <div className="client-order-list">{orders.length ? orders.map((order) => { const stage = order.status === 'ACTIVE' ? 4 : order.status === 'PROVISIONING' ? 3 : order.status === 'PAYMENT_CONFIRMED' ? 2 : 1; return <article className="client-card order-track-card" key={order.id}><div className="client-card-head"><div><span className="section-kicker">{order.orderNo} · {dateLabel(order.createdAt)}</span><h3>{order.description}</h3></div><StatusPill status={order.status.replace('_', ' ')} /></div><div className="order-progress">{['Order placed', 'Payment confirmed', 'Server provisioning', 'Active & ready'].map((label, index) => <div className={index < stage ? 'done' : ''} key={label}><i>{index < stage ? <Check size={12} /> : index + 1}</i><span>{label}</span></div>)}</div><div className="order-track-foot"><p className="client-muted">{order.status === 'ACTIVE' ? `Confirmed & active · Ref: ${order.paymentRef || 'Verified'}` : order.status === 'EXPIRED' ? 'This payment window expired.' : 'Awaiting automated payment confirmation. Server credentials unlock as soon as payment settles.'}</p>{order.status === 'PENDING_PAYMENT' && <button type="button" className="button button-fire" onClick={() => onOpenPayLink(order.orderNo)}>Open Payment Page <ArrowUpRight size={14} /></button>}</div></article>; }) : <EmptyState icon={<Activity />} title="No orders to track." copy="An order tracker appears here once you submit a plan from your cart." action="Browse plans" onClick={() => navigate('bots')} />}</div>}

            {section === 'Support Tickets' && <><div className="client-card ticket-intro"><div><span className="section-kicker">PURRLIX SUPPORT</span><h3>What can we help with?</h3><p>Open a request and link it to one of your services.</p></div><button className="button button-fire" onClick={() => { setTicketError(''); setTicketPrefill({ subject: '', category: 'Technical', serverName: '' }); setTicketOpen(true); }}><Plus size={15} /> Create new ticket</button></div><div className="client-filter-pills ticket-status-filters">{['All', 'Open', 'Resolved'].map((item) => <button key={item} className={filter === item ? 'selected' : ''} onClick={() => setFilter(item)}>{item}</button>)}</div><div className="client-ticket-list">{filteredTickets.length ? filteredTickets.map((ticket) => <article className="client-card client-ticket" key={ticket.id}><div className="ticket-icon"><Ticket size={15} /></div><div><small>{ticket.ticketNo} · {ticket.category} · {dateLabel(ticket.createdAt)}</small><h3>{ticket.subject}</h3><p>{ticket.details}</p>{ticket.serverName && <span className="ticket-server-link"><Server size={12} />{ticket.serverName}</span>}</div><StatusPill status={ticket.status} /></article>) : <EmptyState icon={<Ticket />} title="No support tickets." copy="If you need us, create a ticket and include the service you need help with." action="Create a ticket" onClick={() => setTicketOpen(true)} />}</div></>}

            {section === 'Profile Settings' && (
              <div className="client-settings-grid">
                <form className="client-card client-settings-form" onSubmit={saveProfile}>
                  <div className="client-card-head"><div><span className="section-kicker">ACCOUNT PROFILE</span><h3>Personal details</h3></div></div>
                  <div className="client-profile-edit"><Avatar user={{ ...initialUser, ...profile }} size="large" onClick={() => setAvatarOpen(true)} /><button type="button" className="client-text-button" onClick={() => setAvatarOpen(true)}>Edit avatar <Pencil size={13} /></button><span>JPG, PNG, WEBP or GIF · max 1 MB</span></div>
                  <label>Display name<input required maxLength={80} value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} /></label>
                  <label>Account email<input disabled value={initialUser.email} /><small>Login email is fixed for this account.</small></label>
                  <label>Discord username<input maxLength={80} value={profile.discordName} onChange={(e) => setProfile({ ...profile, discordName: e.target.value })} placeholder="name or username" /></label>
                  <label>Billing email<input required type="email" value={profile.billingEmail} onChange={(e) => setProfile({ ...profile, billingEmail: e.target.value })} /></label>
                  <label>Default currency<select value={profile.currency} onChange={(e) => setProfile({ ...profile, currency: e.target.value })}>{currencyOptions.map((item) => <option key={item.code} value={item.code}>{item.code} · {item.country}</option>)}</select></label>
                  <div className="client-toggle-row"><span><b>Renewal reminders</b><small>Remind me before a service reaches its renewal date</small></span><button type="button" className={`client-toggle ${profile.renewalReminders ? 'on' : ''}`} onClick={() => setProfile({ ...profile, renewalReminders: !profile.renewalReminders })} aria-pressed={profile.renewalReminders} /></div>
                  <div className="client-toggle-row"><span><b>Order notifications</b><small>Notify me when order status changes</small></span><button type="button" className={`client-toggle ${profile.orderNotifications ? 'on' : ''}`} onClick={() => setProfile({ ...profile, orderNotifications: !profile.orderNotifications })} aria-pressed={profile.orderNotifications} /></div>
                  {profileError && <p className="auth-error">{profileError}</p>}{profileMessage && <p className="client-success-message">{profileMessage}</p>}
                  <button className="button button-fire" type="submit">Save profile</button>
                </form>
                <div className="client-security-column">
                  <form className="client-card client-settings-form" onSubmit={changePassword}>
                    <div className="client-card-head"><div><span className="section-kicker">SECURITY</span><h3>Password &amp; access</h3></div></div>
                    <label>Current password<input type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} /></label>
                    <label>New password<input type="password" minLength={10} required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="At least 10 characters" /></label>
                    {passwordError && <p className="auth-error">{passwordError}</p>}{passwordMessage && <p className="client-success-message">{passwordMessage}</p>}
                    <button className="button button-outline" type="submit">Update password</button>
                    <div className="client-toggle-row client-2fa-row"><span><b>Two-factor authentication</b><small>{twoFactor ? 'Enabled for this account' : 'Optional account protection'}</small></span><button type="button" className={`client-toggle ${twoFactor ? 'on' : ''}`} onClick={() => setTwoFactor(!twoFactor)} aria-pressed={twoFactor} /></div>
                  </form>
                  <div className="client-card client-promo-card">
                    <span className="section-kicker">PROMO CODES</span>
                    <h3>Verify coupon code</h3>
                    <div className="px-inline-row">
                      <input value={promoCode} onChange={(e) => setPromoCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24))} placeholder="ENTER CODE (E.G. PURR20)" />
                      <button
                        type="button"
                        className="button button-outline"
                        disabled={promoBusy}
                        onClick={async () => {
                          const clean = promoCode.trim().toUpperCase();
                          if (!clean) { setPromoFeedback('Enter a promo code first.'); return; }
                          setPromoBusy(true);
                          try {
                            const r = await fetch('/api/coupons/validate', {
                              method: 'POST',
                              credentials: 'same-origin',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ code: clean, items: cart.length ? cart : [{ key: 'bot-standard', catalogKey: 'bot-standard', service: 'Bot Hosting', title: 'Bot Standard', location: 'America', quantity: 1 }] }),
                            });
                            const res = await r.json() as { valid?: boolean; code?: string; summary?: string; error?: string };
                            if (!r.ok || !res.valid) {
                              setPromoFeedback(res.error || 'That code is invalid or expired.');
                            } else {
                              try { localStorage.setItem('purrlix-coupon-code', res.code || clean); } catch { /* ignore */ }
                              setPromoFeedback(`Saved ${res.code || clean} (${res.summary}) — it will auto-apply in Checkout.`);
                            }
                          } catch {
                            setPromoFeedback('Could not validate coupon code right now.');
                          } finally {
                            setPromoBusy(false);
                          }
                        }}
                      >
                        {promoBusy ? 'Checking…' : 'Apply'}
                      </button>
                    </div>
                    <small>{promoFeedback || 'Valid coupon codes auto-apply when you open Checkout.'}</small>
                    <button type="button" className="client-signout" onClick={onLogout}><LogOut size={14} /> Sign out</button>
                  </div>
                </div>
              </div>
            )}

            {section === 'Admin Queue' && canViewAdmin && <AdminQueuePage isSignedIn onRequireLogin={() => navigate('login')} onOpenPayLink={onOpenPayLink} embedded />}
          </>}
        </div>
      </div>

      {avatarOpen && (
        <div className="client-modal-backdrop" onClick={() => setAvatarOpen(false)}>
          <section className="client-modal" role="dialog" aria-modal="true" aria-label="Edit profile avatar" onClick={(e) => e.stopPropagation()}>
            <div className="client-modal-head"><div><span className="section-kicker">PROFILE IMAGE</span><h2>Edit avatar</h2></div><button onClick={() => setAvatarOpen(false)} aria-label="Close"><X size={16} /></button></div>
            <div className="avatar-gallery">{avatarPresets.map((preset) => <button key={preset} className={profile.avatar === `preset:${preset}` ? 'selected' : ''} onClick={() => setProfile({ ...profile, avatar: `preset:${preset}` })} aria-label={`Choose ${preset} avatar`}><span className={`client-avatar avatar-normal avatar-preset-${preset}`} /></button>)}</div>
            <label className="client-upload-button"><Upload size={15} /> Upload image<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => uploadAvatar(e.target.files?.[0])} /></label>
            <label className="client-modal-label">Paste an image URL<input type="url" value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} placeholder="https://…" /></label>
            <button className="button button-outline" onClick={() => { if (/^https:\/\//i.test(avatarUrl)) setProfile({ ...profile, avatar: avatarUrl }); else setProfileError('Use a secure https image URL.'); }}>Use image URL</button>
            <div className="avatar-modal-preview"><Avatar user={{ ...initialUser, ...profile }} size="large" /><span>{profile.name || 'Your initials'}<small>{profile.avatar ? 'Avatar selected' : 'Initials fallback'}</small></span></div>
            <button className="button button-fire button-large" onClick={() => { setAvatarOpen(false); void saveProfile(new Event('submit') as unknown as React.FormEvent); }}>Save avatar</button>
          </section>
        </div>
      )}

      {ticketOpen && (
        <div className="client-modal-backdrop" onClick={() => setTicketOpen(false)}>
          <form className="client-modal" onSubmit={submitTicket} onClick={(e) => e.stopPropagation()}>
            <div className="client-modal-head"><div><span className="section-kicker">PURRLIX SUPPORT</span><h2>Create a ticket</h2></div><button type="button" onClick={() => setTicketOpen(false)}><X size={16} /></button></div>
            <label className="client-modal-label">Subject<input name="subject" required minLength={4} maxLength={120} defaultValue={ticketPrefill.subject} placeholder="What do you need help with?" /></label>
            <label className="client-modal-label">Category<select name="category" defaultValue={ticketPrefill.category}><option>Technical</option><option>Billing</option><option>Upgrade</option><option>General</option></select></label>
            <label className="client-modal-label">Related service<select name="serverName" defaultValue={ticketPrefill.serverName}><option value="">Not linked to a service</option>{servers.map((s) => <option key={s.id}>{s.name}</option>)}</select></label>
            <label className="client-modal-label">Details<textarea name="details" required minLength={10} maxLength={5000} rows={5} placeholder="Share the details that will help us understand your request." /></label>
            {ticketError && <p className="auth-error">{ticketError}</p>}
            <button className="button button-fire button-large" disabled={ticketBusy} type="submit">{ticketBusy ? 'Creating…' : 'Create ticket'} <ArrowRight size={15} /></button>
          </form>
        </div>
      )}

      {manageServer && (
        <div className="client-modal-backdrop" onClick={() => setManageServer(null)}>
          <section className="client-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <div className="client-modal-head"><div><span className="section-kicker">SERVICE MANAGEMENT</span><h2>{manageServer.name}</h2></div><button onClick={() => setManageServer(null)}><X size={16} /></button></div>
            <div className="px-prov-meta"><span>Address: <b>{manageServer.address || 'Assigned on activation'}</b></span>{manageServer.nodeName && <span>Node: <b>{manageServer.nodeName}</b></span>}{manageServer.panelUsername && <span>User: <b>{manageServer.panelUsername}</b></span>}</div>
            {manageServer.credentialsNote && <p className="client-muted">{manageServer.credentialsNote}</p>}
            <div className="manage-server-actions">
              <button onClick={() => { setTicketPrefill({ subject: `Renew ${manageServer.name}`, category: 'Billing', serverName: manageServer.name }); setManageServer(null); setTicketOpen(true); }}><RefreshCw size={15} /> Request renewal</button>
              <button onClick={() => { setTicketPrefill({ subject: `Connection change for ${manageServer.name}`, category: 'Technical', serverName: manageServer.name }); setManageServer(null); setTicketOpen(true); }}><Network size={15} /> Request IP / port change</button>
              <button onClick={() => { setTicketPrefill({ subject: `Upgrade ${manageServer.name}`, category: 'Upgrade', serverName: manageServer.name }); setManageServer(null); setTicketOpen(true); }}><ArrowUpRight size={15} /> Request an upgrade</button>
            </div>
            <div className="client-control-panel-note"><PanelTop size={17} /><span><b>Control panel access</b><small>Server controls open in the Purrlix service panel.</small></span><a href={manageServer.panelUrl || 'https://panel.purrlix.online/'} target="_blank" rel="noreferrer">Open panel <ArrowUpRight size={13} /></a></div>
          </section>
        </div>
      )}

      {invoice && (
        <div className="client-modal-backdrop" onClick={() => setInvoice(null)}>
          <section className="client-modal" role="dialog" aria-modal="true" aria-label={`Invoice ${invoice.invoiceNo}`} onClick={(e) => e.stopPropagation()}>
            <div className="client-modal-head"><div><span className="section-kicker">PURRLIX BILLING</span><h2>Tax invoice</h2></div><button onClick={() => setInvoice(null)}><X size={16} /></button></div>
            <div className="invoice-print">
              <div className="invoice-brand"><Brand /><span><b>{invoice.invoiceNo}</b><small>{dateLabel(invoice.createdAt)}</small></span></div>
              <div className="invoice-billed"><small>BILLED TO</small><b>{data?.user.name}</b><span>{data?.user.billingEmail || data?.user.email}</span></div>
              <div className="invoice-line"><span>{invoice.description}<small>Monthly service · {invoice.method}</small></span><b>{money(invoice.currency as DisplayCurrency, invoice.amount)}</b></div>
              <div className="invoice-total"><span>Total · {invoice.status}</span><strong>{money(invoice.currency as DisplayCurrency, invoice.amount)}</strong></div>
              <small>Payment reference: {invoice.reference || 'Pending payment'}</small>
            </div>
            <div className="invoice-actions">
              <button className="button button-outline" onClick={() => window.print()}><Download size={14} /> Print / Save PDF</button>
              <button className="button button-fire" onClick={() => downloadInvoice(invoice)}><Download size={14} /> Download HTML</button>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}

function EmptyState({ icon, title, copy, action, onClick }: { icon: React.ReactNode; title: string; copy: string; action?: string; onClick?: () => void }) {
  return <div className="client-empty"><i>{icon}</i><h3>{title}</h3><p>{copy}</p>{action && onClick && <button className="client-text-button" onClick={onClick}>{action} <ArrowRight size={14} /></button>}</div>;
}

function StatusPill({ status }: { status: string }) {
  const tone = /active|paid|ready|resolved/i.test(status) ? 'good' : /pending|provision/i.test(status) ? 'waiting' : /suspend|expire|unpaid/i.test(status) ? 'bad' : 'neutral';
  return <span className={`client-status ${tone}`}><i />{status}</span>;
}

function ServerRow({ server, onManage }: { server: ClientServer; onManage: () => void }) {
  return <div className="client-server-row"><i className="client-service-icon">{server.service.toLowerCase().includes('minecraft') ? <MinecraftLogo size={18} /> : server.service.toLowerCase().includes('bot') ? <DiscordBotLogo size={18} /> : <Database size={16} />}</i><div><b>{server.name}</b><small>{server.plan} · {server.location}</small></div><StatusPill status={server.status} /><button onClick={onManage} aria-label="Manage server"><ChevronRight size={14} /></button></div>;
}

function ServerCard({ server, onManage }: { server: ClientServer; onManage: () => void }) {
  return (
    <article className="client-card client-server-card">
      <div className="client-server-card-head">
        <div className="client-service-icon">{server.service.toLowerCase().includes('minecraft') ? <MinecraftLogo size={20} /> : server.service.toLowerCase().includes('bot') ? <DiscordBotLogo size={20} /> : <Database size={17} />}</div>
        <div><small>{server.service}{server.nodeName ? ` · ${server.nodeName}` : ''}</small><h3>{server.name}</h3><span>{server.plan} · {server.location}</span></div>
        <StatusPill status={server.status} />
      </div>
      <div className="client-specs"><span><b>{server.ram}</b><small>MEMORY</small></span><span><b>{server.cpu}</b><small>CPU</small></span><span><b>{server.storage}</b><small>STORAGE</small></span></div>
      <div className="client-server-meta"><span><small>CONNECTION ADDRESS</small><b>{server.address || 'Assigned after payment'}</b></span>{server.address && <button onClick={() => navigator.clipboard?.writeText(server.address)}><ClipboardList size={13} /> Copy</button>}<span><small>NEXT RENEWAL</small><b>{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(server.renewalAt))}</b></span></div>
      {server.credentialsNote && <p className="client-muted px-server-cred-note">{server.credentialsNote}{server.panelUsername ? ` · User: ${server.panelUsername}` : ''}</p>}
      <div className="client-server-actions"><button className="button button-outline" onClick={onManage}>Manage / upgrade <Settings2 size={14} /></button>{server.panelUrl ? <a className="button button-fire" href={server.panelUrl} target="_blank" rel="noreferrer">Open control panel <ArrowUpRight size={14} /></a> : <button className="button button-fire" onClick={onManage}>Open control panel <ArrowUpRight size={14} /></button>}</div>
    </article>
  );
}

function InvoiceRow({ item, onClick }: { item: ClientInvoice; onClick: () => void }) {
  return <button className="client-invoice-row" onClick={onClick}><i><FileText size={15} /></i><span><b>{item.invoiceNo}</b><small>{item.description} · {new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(item.createdAt))}</small></span><StatusPill status={item.status} /><strong>{money(item.currency as DisplayCurrency, item.amount)}</strong><ChevronRight size={14} /></button>;
}

function CommandPalette({ open, onClose, navigate }: { open: boolean; onClose: () => void; navigate: (v: View) => void }) {
  const [query, setQuery] = useState('');
  useEffect(() => { if (open) setQuery(''); }, [open]);
  if (!open) return null;
  const actions: Array<{ title: string; detail: string; view: View }> = [
    { title: 'Minecraft plans', detail: 'Choose tier, region, and plan', view: 'minecraft' },
    { title: 'Cloud VPS plans', detail: 'Premium Mumbai and Budget India / USA', view: 'vps' },
    { title: 'Bot hosting', detail: 'Choose runtime & deploy container', view: 'bots' },
    { title: 'Free bot hosting', detail: '1 GB Node.js or Python bot via Discord', view: 'free' },
    { title: 'Community reviews', detail: 'Verified #feedback & ratings', view: 'feedback' },
    { title: 'Client Area', detail: 'Servers, invoices, and tickets', view: 'account' },
  ];
  const filtered = actions.filter((action) => `${action.title} ${action.detail}`.toLowerCase().includes(query.toLowerCase()));
  return (
    <div className="palette-backdrop" onClick={onClose}>
      <div className="command-palette" role="dialog" aria-modal="true" aria-label="Search Purrlix" onClick={(event) => event.stopPropagation()}>
        <div className="palette-input"><Search size={16} /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search hosting plans, reviews, client area…" /><kbd>ESC</kbd></div>
        <div className="palette-list">
          {filtered.map((action) => (
            <button key={action.title} onClick={() => { onClose(); navigate(action.view); }}>
              <span><b>{action.title}</b><small>{action.detail}</small></span>
              <ArrowRight size={14} />
            </button>
          ))}
          {filtered.length === 0 && <p>No matching Purrlix page.</p>}
        </div>
        <div className="palette-foot"><span><Command size={12} /> Quick navigation</span><span>ESC to close</span></div>
      </div>
    </div>
  );
}

function ServiceHero({ label, title, copy, badges, className = '', backdrop }: { label: string; title: React.ReactNode; copy: string; badges: string[]; className?: string; backdrop?: React.ReactNode }) {
  return (
    <section className={`service-hero${backdrop ? ' service-hero-has-bg' : ''} ${className}`}>
      {backdrop}
      <div className="page-width service-hero-inner">
        <div className="eyebrow">Purrlix · {label}</div>
        <h1>{title}</h1>
        <p>{copy}</p>
        <div className="service-badges">{badges.map((b) => <span key={b}>{b}</span>)}</div>
      </div>
    </section>
  );
}

function PlanCard({ name, price, currency = 'USD', specs, features = [], popular = false, note, toneIndex = 0, onAdd, onCheckout, discordHref }: { name: string; price: string | number; currency?: DisplayCurrency; specs: Array<[string, string | React.ReactNode]>; features?: string[]; popular?: boolean; note?: string; toneIndex?: number; onAdd?: () => void; onCheckout?: () => void; discordHref?: string }) {
  const priceLabel = money(currency, typeof price === 'number' ? price : Number(price));
  const rank = String(toneIndex + 1).padStart(2, '0');
  return (
    <article className={`plan-card${popular ? ' plan-popular' : ''}`}>
      <div className="plan-card-head">
        <div className="plan-heading">
          <span className="plan-kicker">PLAN {rank}</span>
          <h3>{name}</h3>
        </div>
        {popular && <span className="plan-popular-mark">MOST POPULAR</span>}
      </div>
      <div className="plan-price-line">
        <div className="plan-price"><strong>{priceLabel}</strong><span>/mo</span></div>
        {note && <div className="plan-note">{note}</div>}
      </div>
      <div className="plan-specs">
        {specs.map(([label, value]) => (
          <div className="plan-spec" key={label}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      {features.length > 0 && (
        <ul className="plan-features">
          {features.map((feature) => <li key={feature}><Check size={14} />{feature}</li>)}
        </ul>
      )}
      <div className="plan-actions px-plan-actions">
        {discordHref ? (
          <a href={discordHref} target="_blank" rel="noreferrer" className="button button-fire plan-order" style={{ gridColumn: '1 / -1' }}>
            Order on Discord <ArrowUpRight size={14} />
          </a>
        ) : (
          <>
            {onAdd && <button type="button" onClick={onAdd} className="button button-outline px-plan-cart-btn" aria-label={`Add ${name} to cart`} title="Add to cart"><Plus size={15} /></button>}
            <button onClick={onCheckout} className="button button-fire plan-order">
              Select {name} <ArrowRight size={14} />
            </button>
          </>
        )}
      </div>
    </article>
  );
}

function Stepper({ steps, current, onStepClick }: { steps: string[]; current: number; onStepClick?: (step: number) => void }) {
  return (
    <div className="stepper-bar" role="navigation" aria-label="Configuration steps">
      {steps.map((label, idx) => {
        const stepNum = idx + 1;
        const isDone = stepNum < current;
        const isActive = stepNum === current;
        return (
          <div key={label} style={{ display: 'contents' }}>
            {idx > 0 && <ChevronRight size={14} className="stepper-sep" />}
            <button
              type="button"
              className={`stepper-item${isActive ? ' active' : ''}${isDone ? ' done' : ''}`}
              disabled={!onStepClick || stepNum > current}
              onClick={() => onStepClick && stepNum <= current && onStepClick(stepNum)}
            >
              <i>{isDone ? <Check size={12} /> : stepNum}</i>
              <span>{label}</span>
            </button>
          </div>
        );
      })}
    </div>
  );
}

function MinecraftPage({ displayCurrency }: { displayCurrency: DisplayCurrency }) {
  const [step, setStep] = useState<1 | 2>(1);
  const [tier, setTier] = useState<MinecraftTier>('budget');
  const [location, setLocation] = useState(minecraftPlans.budget.locations[0]);
  const [advisorOpen, setAdvisorOpen] = useState(false);
  const [priority, setPriority] = useState<MinecraftTier>('budget');
  const [serverType, setServerType] = useState('Survival / SMP');
  const [playerCount, setPlayerCount] = useState('Up to 10');

  const info = minecraftPlans[tier];
  const monthlyFee = tier === 'deluxe' ? 100 : 50;
  const startingPrice = money(displayCurrency, convertAmount(minecraftPriceInr(info.prices[0], monthlyFee), 'INR', displayCurrency));

  const chooseTier = (next: MinecraftTier) => {
    setTier(next);
    setLocation(minecraftPlans[next].locations[0]);
  };

  const continueToPlans = () => {
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <ServiceHero
        label="Minecraft Hosting"
        title={<>High-TPS worlds,<br /><span className="fire-text">step by step.</span></>}
        copy="First pick your hardware tier and datacenter region, then click continue to compare matching RAM & CPU plans."
        badges={[`From ${startingPrice}/mo`, info.cpu, 'Resold via Discord']}
        backdrop={<MinecraftVideoBackdrop />}
      />

      <section className="page-width section-compact" style={{ paddingBottom: 64 }}>
        <Stepper
          steps={['Tier & Region', 'Select Plan']}
          current={step}
          onStepClick={(s) => setStep(s as 1 | 2)}
        />

        {step === 1 ? (
          <div className="step-panel step-stage">
            <div>
              <span className="section-kicker">STEP 01 · HARDWARE TIER</span>
              <h2 style={{ margin: '8px 0 14px', fontFamily: 'var(--font-display)' }}>Choose your node class</h2>
              <div className="tier-switch" role="tablist" aria-label="Minecraft plan tiers">
                {(Object.keys(minecraftPlans) as MinecraftTier[]).map((key) => {
                  const plan = minecraftPlans[key];
                  const fee = key === 'deluxe' ? 100 : 50;
                  const icon = key === 'budget' ? <IntelLogo size={14} /> : <AmdLogo size={13} />;
                  return (
                    <button role="tab" aria-selected={tier === key} className={tier === key ? 'tier-active' : ''} key={key} onClick={() => chooseTier(key)}>
                      <i className="mc-tier-icon hw-icon-box">{icon}</i>
                      <span className="mc-tier-copy">
                        <strong>{plan.label} · <MinecraftLogo size={15} /></strong>
                        <span>{plan.cpu} · From {money(displayCurrency, convertAmount(minecraftPriceInr(plan.prices[0], fee), 'INR', displayCurrency))}/mo</span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <div className="location-chooser-head">
                <span className="section-kicker">STEP 02 · REGION</span>
                <span className="cpu-inline-chip"><CpuBrandMark processor={info.cpu} /> {info.cpu}</span>
              </div>
              <div className="location-options" role="group" aria-label="Choose Minecraft server location">
                {info.locations.map((place) => {
                  const display = locationPresentation(place, `${info.label} nodes`);
                  return (
                    <button
                      type="button"
                      key={place}
                      className={`location-option${location === place ? ' location-option-active' : ''}`}
                      aria-pressed={location === place}
                      onClick={() => setLocation(place)}
                    >
                      <span className="location-flag"><LocationFlag place={place} /></span>
                      <span className="location-copy"><strong>{display.country}</strong><small>{display.detail}</small></span>
                      <i className="location-radio" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="tier-includes">
              <span><Check size={14} /> Automated backups every 6 hours</span>
              <span><Check size={14} /> Free subdomain included</span>
              <span><Shield size={14} /> DDoS mitigation included</span>
            </div>

            {advisorOpen && (
              <div className="mc-advisor">
                <label>Server type<select value={serverType} onChange={(e) => setServerType(e.target.value)}><option>Survival / SMP</option><option>Modded server</option><option>Multi-server network</option></select></label>
                <label>Expected players<select value={playerCount} onChange={(e) => setPlayerCount(e.target.value)}><option>Up to 10</option><option>10–30</option><option>30+</option></select></label>
                <label>Priority<select value={priority} onChange={(e) => setPriority(e.target.value as MinecraftTier)}><option value="budget">Best value</option><option value="performance">Faster CPUs</option><option value="deluxe">Top-end Ryzen</option></select></label>
                <button type="button" className="button button-outline" onClick={() => { chooseTier(priority); setAdvisorOpen(false); }}>
                  Apply {minecraftPlans[priority].label}
                </button>
              </div>
            )}

            <div className="mc-reseller-note">
              <BadgeCheck size={15} />
              <span><strong>Resold service:</strong> Minecraft plans run on supplier hardware and are ordered via Discord after selecting your specs.</span>
            </div>

            <div className="step-panel-actions">
              <button type="button" className="button button-outline" onClick={() => setAdvisorOpen((v) => !v)}>
                <Sparkles size={15} /> {advisorOpen ? 'Hide quick guide' : 'Help me choose'}
              </button>
              <button type="button" className="button button-fire button-large" onClick={continueToPlans}>
                Continue to {info.label} Plans <ArrowRight size={16} />
              </button>
            </div>
          </div>
        ) : (
          <div className="step-stage">
            <div className="step-selection-summary">
              <div>
                <span className="section-kicker">SELECTED CONFIGURATION</span>
                <strong className="cpu-inline-chip"><MinecraftLogo size={18} /> {info.label} Tier · {location}</strong>
                <span className="cpu-inline-chip"><CpuBrandMark processor={info.cpu} /> {info.cpu} · 6h backups · DDoS protected</span>
              </div>
              <button type="button" className="button button-outline" onClick={() => setStep(1)}>
                <ArrowLeft size={15} /> Change Tier &amp; Region
              </button>
            </div>

            <div className="plan-grid">
              {info.names.map((name, idx) => {
                const [ram, cpu, storage] = mcResources[idx];
                const totalPrice = minecraftPriceInr(info.prices[idx], monthlyFee);
                return (
                  <PlanCard
                    key={name}
                    name={name}
                    currency={displayCurrency}
                    price={convertAmount(totalPrice, 'INR', displayCurrency)}
                    popular={idx === 1}
                    toneIndex={idx}
                    specs={[
                      ['Memory', `${ram} GB`],
                      ['CPU', `${cpu}%`],
                      ['Storage', `${storage} GB`],
                      ['Region', <span className="plan-location-value"><LocationFlag place={location} />{location}</span>],
                    ]}
                    features={['Backups every 6 hours', 'Free subdomain', 'DDoS protection']}
                    discordHref={DISCORD}
                  />
                );
              })}
            </div>
          </div>
        )}
      </section>
    </>
  );
}

function VpsPage({ displayCurrency }: { displayCurrency: DisplayCurrency }) {
  const [step, setStep] = useState<1 | 2>(1);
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

  const chooseTier = (next: VpsTier) => {
    setTier(next);
    setLocation(next === 'budget' ? 'India' : 'Mumbai, India');
  };

  return (
    <>
      <ServiceHero
        label="Cloud VPS Hosting"
        title={<>Dedicated compute,<br /><span className="fire-text">step by step.</span></>}
        copy="Select your VPS class and region first, then continue to view memory, core count, and NVMe storage tiers."
        badges={[cpuLabel, budget ? '200 Mbps – 1 Gbps' : '1 Gbps Network', 'Order via Discord']}
        backdrop={<ServiceAmbientBackdrop variant="vps" />}
      />

      <section className="page-width section-compact" style={{ paddingBottom: 64 }}>
        <Stepper steps={['Series & Location', 'Select Plan']} current={step} onStepClick={(s) => setStep(s as 1 | 2)} />

        {step === 1 ? (
          <div className="step-panel step-stage">
            <div>
              <span className="section-kicker">STEP 01 · VPS SERIES</span>
              <h2 style={{ margin: '8px 0 14px', fontFamily: 'var(--font-display)' }}>Choose compute series</h2>
              <div className="tier-switch vps-switch" role="tablist" aria-label="VPS plan groups">
                <button role="tab" aria-selected={!budget} className={!budget ? 'tier-active' : ''} onClick={() => chooseTier('premium')}>
                  <i className="mc-tier-icon hw-icon-box"><IntelLogo size={15} /></i>
                  <span className="mc-tier-copy">
                    <strong>Premium VPS</strong>
                    <span>Mumbai · Intel Xeon Gold 6138 · 1 Gbps</span>
                  </span>
                </button>
                <button role="tab" aria-selected={budget} className={budget ? 'tier-active' : ''} onClick={() => chooseTier('budget')}>
                  <i className="mc-tier-icon hw-icon-box"><IntelLogo size={15} /></i>
                  <span className="mc-tier-copy">
                    <strong>Budget VPS</strong>
                    <span>India (Xeon v2) &amp; USA (Platinum 8160)</span>
                  </span>
                </button>
              </div>
            </div>

            <div>
              <div className="location-chooser-head">
                <span className="section-kicker">STEP 02 · REGION</span>
                <span>{budget ? 'Thailand currently out of stock' : 'Dedicated Mumbai datacenter'}</span>
              </div>
              <div className="location-options" role="group" aria-label="Choose VPS server location">
                {locations.map((item) => {
                  const display = locationPresentation(item.place, item.cpu);
                  const isOut = Boolean(item.outOfStock);
                  const isSelected = !isOut && location === item.place;
                  return (
                    <button
                      type="button"
                      key={item.place}
                      disabled={isOut}
                      className={`location-option${isSelected ? ' location-option-active' : ''}${isOut ? ' location-option-disabled' : ''}`}
                      aria-pressed={isSelected}
                      onClick={() => { if (!isOut) setLocation(item.place); }}
                    >
                      <span className="location-flag"><LocationFlag place={item.place} /></span>
                      <span className="location-copy"><strong>{display.country}</strong><small>{isOut ? 'Currently unavailable' : item.cpu}</small></span>
                      {isOut ? <span className="location-out-badge">Out of Stock</span> : <i className="location-radio" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="step-panel-actions">
              <span className="client-muted">Full root access · KVM virtualization · NVMe storage</span>
              <button
                type="button"
                className="button button-fire button-large"
                onClick={() => { setStep(2); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
              >
                Continue to {budget ? 'Budget' : 'Premium'} Plans <ArrowRight size={16} />
              </button>
            </div>
          </div>
        ) : (
          <div className="step-stage">
            <div className="step-selection-summary">
              <div>
                <span className="section-kicker">SELECTED CONFIGURATION</span>
                <strong>{budget ? 'Budget VPS' : 'Premium VPS'} · {location}</strong>
                <span>{cpuLabel} · NVMe SSD · Order via Discord</span>
              </div>
              <button type="button" className="button button-outline" onClick={() => setStep(1)}>
                <ArrowLeft size={15} /> Change Series / Region
              </button>
            </div>

            <div className="plan-grid">
              {vpsPlans.map((plan, idx) => {
                const priceInr = budget ? plan.budget : plan.regular;
                return (
                  <PlanCard
                    key={plan.name}
                    name={plan.name}
                    toneIndex={idx}
                    popular={idx === 1}
                    currency={displayCurrency}
                    price={convertAmount(priceInr, 'INR', displayCurrency)}
                    specs={[
                      ['Memory', `${plan.ram} GB`],
                      ['CPU Cores', `${plan.cores} vCPU`],
                      ['NVMe', `${plan.disk} GB`],
                      ['Processor', <span className="plan-location-value"><CpuBrandMark processor={cpuLabel} />{cpuLabel}</span>],
                      ['Region', <span className="plan-location-value"><LocationFlag place={location} />{location}</span>],
                    ]}
                    discordHref={DISCORD}
                  />
                );
              })}
            </div>
          </div>
        )}
      </section>
    </>
  );
}

type DiscordOAuthStatus = {
  connected: boolean;
  configured: boolean;
  botConfigured: boolean;
  guildInviteUrl: string;
  discord?: {
    id: string;
    username: string;
    globalName: string;
    avatarUrl: string;
    email: string;
    verified: boolean;
  };
  joinedGuild?: boolean;
  joinError?: string;
  blacklisted?: boolean;
  blacklistReason?: string;
  existingClaim?: {
    id: number;
    runtime: string;
    serverName: string;
    orderNo: string;
    address: string;
    nodeName: string;
    panelUrl: string;
    panelUsername: string;
    status: string;
    isBlacklisted?: boolean;
    blacklistReason?: string;
    createdAt: string;
  } | null;
  existingFeedback?: FeedbackRecord | null;
};

function useDiscordOAuth() {
  const [status, setStatus] = useState<DiscordOAuthStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [connecting, setConnecting] = useState(false);
  const [oauthError, setOauthError] = useState('');
  const popupRef = useRef<Window | null>(null);
  const pollRef = useRef<number | null>(null);

  const refreshStatus = useCallback(async () => {
    try {
      const resp = await fetch('/api/auth/status', { credentials: 'include', headers: purrlixAuthHeaders() });
      const data = (await resp.json()) as DiscordOAuthStatus;
      setStatus(data);
      return data;
    } catch {
      return null;
    } finally {
      setLoadingStatus(false);
    }
  }, []);

  useEffect(() => { void refreshStatus(); }, [refreshStatus]);

  useEffect(() => {
    const clearPoll = () => {
      if (pollRef.current !== null) {
        window.clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return;
      if (popupRef.current && event.source !== popupRef.current) return;
      const payload = event.data as { type?: string; error?: string } | null;
      if (!payload || typeof payload !== 'object') return;
      if (payload.type === 'OAUTH_AUTH_SUCCESS') {
        clearPoll();
        popupRef.current = null;
        setConnecting(false);
        setOauthError('');
        void refreshStatus();
      } else if (payload.type === 'OAUTH_AUTH_ERROR') {
        clearPoll();
        popupRef.current = null;
        setConnecting(false);
        setOauthError(payload.error || 'Discord authentication failed.');
      }
    };
    window.addEventListener('message', onMessage);
    return () => {
      clearPoll();
      window.removeEventListener('message', onMessage);
    };
  }, [refreshStatus]);

  const connectDiscord = async () => {
    setOauthError('');
    setConnecting(true);
    try {
      const resp = await fetch('/api/auth/url', { credentials: 'include' });
      const data = (await resp.json()) as { url?: string; error?: string };
      if (!resp.ok || !data.url) throw new Error(data.error || 'Could not start Discord sign-in.');
      const popup = window.open(data.url, 'purrlix_discord_oauth', 'width=520,height=720,menubar=no,toolbar=no,status=no');
      if (!popup) throw new Error('Popup was blocked by your browser. Allow popups for Purrlix and try again.');
      popupRef.current = popup;
      if (pollRef.current !== null) window.clearInterval(pollRef.current);
      pollRef.current = window.setInterval(() => {
        if (!popupRef.current || popupRef.current.closed) {
          if (pollRef.current !== null) {
            window.clearInterval(pollRef.current);
            pollRef.current = null;
          }
          popupRef.current = null;
          setConnecting(false);
          void refreshStatus();
        }
      }, 450);
    } catch (err) {
      setConnecting(false);
      setOauthError(err instanceof Error ? err.message : 'Unable to connect Discord.');
    }
  };

  const disconnectDiscord = async () => {
    setOauthError('');
    try {
      await fetch('/api/discord/logout', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      await refreshStatus();
    } catch { /* ignore */ }
  };

  return { status, loadingStatus, connecting, oauthError, setOauthError, connectDiscord, disconnectDiscord, refreshStatus };
}

function StarRatingPicker({ value, onChange }: { value: number; onChange: (rating: number) => void }) {
  return (
    <div className="px-star-picker" role="radiogroup" aria-label="Rating out of 5 stars">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`}
          className={star <= value ? 'px-star-btn active' : 'px-star-btn'}
          onClick={() => onChange(star)}
        >
          <Star size={18} fill={star <= value ? 'currentColor' : 'none'} />
        </button>
      ))}
      <span className="px-star-label">{value}/5</span>
    </div>
  );
}

function BotsPage({
  freeOnly = false,
  addToCart,
  checkout,
  displayCurrency,
  authUser,
  onAuthenticated,
  onNavigate,
}: {
  freeOnly?: boolean;
  addToCart: (line: CartSelection) => void;
  checkout: (line: CartSelection) => void;
  displayCurrency: DisplayCurrency;
  authUser?: AuthUser | null;
  onAuthenticated?: (user: AuthUser) => void;
  onNavigate?: (view: View) => void;
}) {
  const [paidStep, setPaidStep] = useState<1 | 2>(1);
  const [runtime, setRuntime] = useState<BotRuntime>('Node.js');
  const [freeRuntime, setFreeRuntime] = useState<'Node.js' | 'Python'>('Node.js');
  const [serverName, setServerName] = useState('');
  const [panelUsername, setPanelUsername] = useState('');
  const [panelPassword, setPanelPassword] = useState('');
  const [fallbackEmail, setFallbackEmail] = useState('');
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackMessage, setFeedbackMessage] = useState('');
  const [rulesChecked, setRulesChecked] = useState(false);
  const [rulesAccepted, setRulesAccepted] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [createdClaim, setCreatedClaim] = useState<DiscordOAuthStatus['existingClaim']>(null);

  const discordAuth = useDiscordOAuth();
  const runtimeSlug = runtime.toLowerCase().replace(/[^a-z0-9]/g, '');
  const freeRuntimes: Array<{ id: 'Node.js' | 'Python'; label: string; detail: string }> = [
    { id: 'Node.js', label: 'Node.js', detail: 'discord.js · TypeScript' },
    { id: 'Python', label: 'Python', detail: 'discord.py · Pycord' },
  ];

  const activeClaim = createdClaim || discordAuth.status?.existingClaim || null;
  const isBlacklisted = Boolean(discordAuth.status?.blacklisted || activeClaim?.isBlacklisted);
  const blacklistReason = discordAuth.status?.blacklistReason || activeClaim?.blacklistReason || '';
  const connectedDiscord = discordAuth.status?.discord;
  const existingFeedback = discordAuth.status?.existingFeedback;
  const inviteUrl = discordAuth.status?.guildInviteUrl || FREE_DISCORD_INVITE;

  useEffect(() => {
    if (connectedDiscord && !serverName) {
      setServerName(`${connectedDiscord.username.slice(0, 18)} Bot`);
    }
  }, [connectedDiscord, serverName]);

  useEffect(() => {
    if (!discordAuth.status?.connected) {
      setRulesChecked(false);
      setRulesAccepted(false);
    }
  }, [discordAuth.status?.connected, connectedDiscord?.id]);

  const handleAgreeAndContinue = () => {
    if (!rulesChecked) return;
    setCreateError('');
    setRulesAccepted(true);
  };

  const handleCreateFreeServer = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError('');
    if (!discordAuth.status?.connected) {
      void discordAuth.connectDiscord();
      return;
    }
    if (isBlacklisted) {
      setCreateError('This Discord account is blacklisted for breaking Bot Hosting Rules and cannot create a free server again.');
      return;
    }
    if (!rulesAccepted) {
      setCreateError('Please read the Bot Hosting Rules and click Agree & Continue first.');
      return;
    }
    if (!existingFeedback && feedbackMessage.trim().length < 10) {
      setCreateError('Feedback is mandatory before creating your free bot server (at least 10 characters).');
      return;
    }

    setCreating(true);
    try {
      const resp = await fetch('/api/free-hosting/create', {
        method: 'POST',
        credentials: 'include',
        headers: purrlixAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          runtime: freeRuntime,
          serverName: serverName.trim(),
          panelUsername: panelUsername.trim() || undefined,
          panelPassword: panelPassword || undefined,
          email: fallbackEmail.trim() || undefined,
          rulesAccepted: true,
          feedbackRating: feedbackMessage.trim().length >= 10 ? feedbackRating : undefined,
          feedbackMessage: feedbackMessage.trim().length >= 10 ? feedbackMessage.trim() : undefined,
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        error?: string;
        claim?: DiscordOAuthStatus['existingClaim'];
        existingClaim?: DiscordOAuthStatus['existingClaim'];
        user?: AuthUser;
        sessionToken?: string;
      };
      if (!resp.ok) {
        if (data.existingClaim) {
          setCreatedClaim(data.existingClaim);
          void discordAuth.refreshStatus();
        }
        throw new Error(data.error || 'Could not create your free bot server.');
      }
      if (data.sessionToken) setPurrlixSessionToken(data.sessionToken);
      if (data.user && onAuthenticated) onAuthenticated(data.user);
      if (data.claim) setCreatedClaim(data.claim);
      await discordAuth.refreshStatus();
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : 'Unable to create free bot server.');
    } finally {
      setCreating(false);
    }
  };

  if (freeOnly) {
    const freeStep = !discordAuth.status?.connected ? 1 : !rulesAccepted ? 2 : 3;
    return (
      <>
        <ServiceHero
          label="Free Bot Hosting"
          title={<>Your bot’s first home.<br /><span className="fire-text">Free 1 GB RAM.</span></>}
          copy="Follow the three guided steps below: connect Discord, accept the Bot Hosting Rules, and launch your 1 GB container."
          badges={['1 GB RAM · Free', 'Node.js & Python Only', '1 Server Per Discord']}
          backdrop={<ServiceAmbientBackdrop variant="free" />}
        />
        <section className="page-width section-compact" style={{ paddingBottom: 64 }}>
          {!isBlacklisted && !activeClaim && (
            <Stepper
              steps={['Connect Discord', 'Agree to Rules', 'Configure & Deploy']}
              current={freeStep}
            />
          )}

          {discordAuth.loadingStatus ? (
            <div className="client-loading"><i /> Checking Discord session…</div>
          ) : !discordAuth.status?.connected ? (
            <div className="step-panel step-stage">
              <div className="client-card-head">
                <div>
                  <span className="section-kicker">STEP 01 · DISCORD VERIFICATION</span>
                  <h2 style={{ margin: '6px 0 0', fontFamily: 'var(--font-display)' }}>Sign in with Discord to continue</h2>
                </div>
                <span className="client-status waiting"><i />1 per Discord</span>
              </div>
              <p className="client-muted" style={{ margin: 0 }}>
                Sign in with Discord to verify your account and auto-join our community. Once connected, you’ll review the Bot Hosting Rules and launch your free 1 GB Node.js or Python bot server.
              </p>
              {discordAuth.oauthError && <p className="auth-error">{discordAuth.oauthError}</p>}
              <div className="step-panel-actions">
                <a className="button button-outline" href={inviteUrl} target="_blank" rel="noreferrer">
                  Preview Discord Server <ArrowUpRight size={15} />
                </a>
                <button
                  type="button"
                  className="button px-discord-btn button-large"
                  disabled={discordAuth.connecting}
                  onClick={() => void discordAuth.connectDiscord()}
                >
                  <DiscordBotLogo size={18} tone="white" /> {discordAuth.connecting ? 'Waiting for Discord popup…' : 'Login with Discord'}
                </button>
              </div>
            </div>
          ) : (
            <div className="step-stage" style={{ display: 'grid', gap: 18 }}>
              {connectedDiscord && (
                <div className="px-discord-connected-row">
                  <div className="px-discord-user-meta">
                    {connectedDiscord.avatarUrl ? (
                      <img src={connectedDiscord.avatarUrl} alt={connectedDiscord.username} className="px-discord-avatar" />
                    ) : (
                      <span className="px-discord-avatar-fallback"><DiscordBotLogo size={20} /></span>
                    )}
                    <div>
                      <strong>{connectedDiscord.globalName} <small>@{connectedDiscord.username}</small></strong>
                      <span>ID: <code>{connectedDiscord.id}</code>{connectedDiscord.email ? ` · ${connectedDiscord.email}` : ''}</span>
                      <div>
                        {discordAuth.status.joinedGuild ? (
                          <span className="px-guild-ok"><UserCheck size={13} /> Joined <a href={inviteUrl} target="_blank" rel="noreferrer">{inviteUrl.replace('https://', '')}</a></span>
                        ) : (
                          <span className="px-guild-warn">Auto-join pending — <a href={inviteUrl} target="_blank" rel="noreferrer">join Discord</a></span>
                        )}
                      </div>
                    </div>
                  </div>
                  <button type="button" className="button button-outline" onClick={() => void discordAuth.disconnectDiscord()}>
                    Switch Discord
                  </button>
                </div>
              )}

              {isBlacklisted ? (
                <div className="client-card px-free-claimed-card px-free-blacklisted-card">
                  <div className="client-card-head">
                    <div>
                      <span className="section-kicker">ACCOUNT BLACKLISTED · RULE VIOLATION</span>
                      <h3>Free Bot Access Permanently Revoked</h3>
                    </div>
                    <span className="client-status bad"><i />Blacklisted</span>
                  </div>
                  <p className="client-muted">
                    This Discord account has been blacklisted under the Purrlix Bot Hosting Rules{blacklistReason ? ` (${blacklistReason})` : ''}. Any previous free server was deleted and you cannot create a free server again.
                  </p>
                  <div className="px-track-actions">
                    <a className="button button-outline" href={inviteUrl} target="_blank" rel="noreferrer">
                      Support Discord <ExternalLink size={15} />
                    </a>
                  </div>
                </div>
              ) : activeClaim ? (
                <div className="client-card px-free-claimed-card">
                  <div className="client-card-head">
                    <div>
                      <span className="section-kicker">FREE BOT SERVER CLAIMED · 1 PER DISCORD</span>
                      <h3>{activeClaim.serverName} ({activeClaim.runtime})</h3>
                    </div>
                    <span className={`client-status ${activeClaim.status === 'Active' ? 'good' : activeClaim.status.includes('Deleted') ? 'bad' : 'waiting'}`}>
                      <i />{activeClaim.status}
                    </span>
                  </div>
                  <p className="client-muted">
                    Each Discord account is limited to 1 free server lifetime and cannot create another even if the previous server was deleted.
                  </p>
                  <div className="px-track-facts">
                    <div><small>ORDER ID</small><b>{activeClaim.orderNo || 'Discord Bot Claim'}</b></div>
                    <div><small>RUNTIME</small><b>{activeClaim.runtime}</b></div>
                    <div><small>PANEL USERNAME</small><b>{activeClaim.panelUsername || 'Check email'}</b></div>
                    <div><small>NODE / ADDRESS</small><b>{activeClaim.address || activeClaim.nodeName || activeClaim.status}</b></div>
                  </div>
                  <div className="px-track-actions">
                    {activeClaim.panelUrl && (
                      <a className="button button-fire" href={activeClaim.panelUrl} target="_blank" rel="noreferrer">
                        Open Free Panel <ExternalLink size={15} />
                      </a>
                    )}
                    {onNavigate && (
                      <button type="button" className="button button-outline" onClick={() => onNavigate(authUser ? 'account' : 'login')}>
                        <Server size={15} /> {authUser ? 'Open My Servers' : 'Sign in to Client Area'}
                      </button>
                    )}
                  </div>
                </div>
              ) : !rulesAccepted ? (
                <div className="client-card px-free-rules-card">
                  <div className="client-card-head">
                    <div>
                      <span className="section-kicker">STEP 02 · REVIEW BEFORE CREATING</span>
                      <h3>Bot Hosting Rules &amp; Responsibility</h3>
                    </div>
                    <span className="client-status bad"><i />Agree &amp; Continue</span>
                  </div>
                  <div className="px-rules-cols">
                    <div>
                      <h4>BOT HOSTING RULES</h4>
                      <ul className="px-rules-list">
                        <li>Follow Discord&apos;s Terms of Service.</li>
                        <li>No raid, nuke, or spam bots.</li>
                        <li>No self-bots or token automation tools.</li>
                        <li>No AFK bots or Minecraft bots.</li>
                        <li>No WhatsApp bots.</li>
                        <li>No scraping or scam bots.</li>
                        <li>Keep resource usage fair.</li>
                      </ul>
                    </div>
                    <div>
                      <h4>YOUR RESPONSIBILITY</h4>
                      <p className="px-rules-copy">You are responsible for everything running on your service and any activity performed through it.</p>
                      <p className="px-rules-copy">All users must follow applicable laws and platform terms, including Discord&apos;s Terms of Service.</p>
                      <div className="px-rules-warning">
                        <ShieldAlert size={16} />
                        <span>If you break any of these rules, your free server will be <strong>permanently deleted</strong> and your Discord account will be <strong>blacklisted</strong>.</span>
                      </div>
                    </div>
                  </div>
                  <label className="px-rules-agree-row">
                    <input type="checkbox" checked={rulesChecked} onChange={(e) => setRulesChecked(e.target.checked)} />
                    <span>I have read and agree to the <strong>Bot Hosting Rules</strong> &amp; <strong>Discord&apos;s Terms of Service</strong>.</span>
                  </label>
                  <div className="px-free-submit-row">
                    <button type="button" className="button button-fire button-large" disabled={!rulesChecked} onClick={handleAgreeAndContinue}>
                      <CheckCircle2 size={16} /> Agree &amp; Continue
                    </button>
                  </div>
                </div>
              ) : (
                <form className="client-card px-free-form-card" onSubmit={handleCreateFreeServer}>
                  <div className="client-card-head">
                    <div>
                      <span className="section-kicker">STEP 03 · DEPLOY FREE SERVER</span>
                      <h3>Create Free Bot Server</h3>
                    </div>
                    <span className="client-status good"><i />Rules Agreed · 0 / 1 used</span>
                  </div>

                  <div>
                    <span className="px-free-field-title">Bot runtime / language (Free tier supports Node.js &amp; Python only)</span>
                    <div className="bot-runtime-options px-free-runtime-grid" role="group" aria-label="Choose free bot runtime">
                      {freeRuntimes.map((rt) => (
                        <button
                          type="button"
                          key={rt.id}
                          className={`location-option${freeRuntime === rt.id ? ' location-option-active' : ''}`}
                          aria-pressed={freeRuntime === rt.id}
                          onClick={() => setFreeRuntime(rt.id)}
                        >
                          <span className="runtime-icon-box"><RuntimeLogo runtime={rt.id} size={20} /></span>
                          <span className="location-copy"><strong>{rt.label}</strong><small>{rt.detail}</small></span>
                          <i className="location-radio" />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="px-form-two">
                    <label className="px-field-label">
                      Server name
                      <input required minLength={3} maxLength={40} value={serverName} onChange={(e) => setServerName(e.target.value)} placeholder="My Discord Bot" />
                    </label>
                    <label className="px-field-label">
                      Custom Panel ID / username (optional)
                      <input maxLength={32} value={panelUsername} onChange={(e) => setPanelUsername(e.target.value.toLowerCase().replace(/[^a-z0-9._-]/g, ''))} placeholder="letters, numbers, . _ -" />
                    </label>
                  </div>

                  <div className="px-form-two">
                    <label className="px-field-label">
                      Custom Panel Password (optional, 8+ chars)
                      <input type="password" minLength={8} maxLength={72} value={panelPassword} onChange={(e) => setPanelPassword(e.target.value)} placeholder="Leave blank for random + email link" />
                    </label>
                    {!connectedDiscord?.email && !authUser?.email ? (
                      <label className="px-field-label">
                        Panel login email
                        <input type="email" required value={fallbackEmail} onChange={(e) => setFallbackEmail(e.target.value)} placeholder="you@gmail.com" />
                      </label>
                    ) : (
                      <div className="px-field-label">
                        Panel &amp; Client Area email
                        <div className="px-locked-email-box">
                          <span>{connectedDiscord?.email || authUser?.email}</span>
                          <small>Verified</small>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="px-free-feedback-box">
                    <div className="px-free-feedback-head">
                      <div>
                        <span className="section-kicker">COMMUNITY FEEDBACK</span>
                        <h4>Share quick feedback before deploying</h4>
                      </div>
                      {onNavigate && (
                        <button type="button" className="client-text-button" onClick={() => onNavigate('feedback')}>
                          Open #feedback <ArrowRight size={13} />
                        </button>
                      )}
                    </div>
                    {existingFeedback && (
                      <div className="px-verified-pill">
                        <CheckCircle2 size={15} />
                        <span>Feedback already on file ({existingFeedback.rating}★)</span>
                      </div>
                    )}
                    <div style={{ display: 'grid', gap: 10 }}>
                      <div>
                        <span className="px-free-field-title">{existingFeedback ? 'Update rating (optional)' : 'Your rating (required)'}</span>
                        <StarRatingPicker value={feedbackRating} onChange={setFeedbackRating} />
                      </div>
                      <label className="px-field-label">
                        {existingFeedback ? 'New feedback note (optional)' : 'Your feedback (min 10 characters, required)'}
                        <textarea rows={3} required={!existingFeedback} minLength={existingFeedback ? undefined : 10} maxLength={600} value={feedbackMessage} onChange={(e) => setFeedbackMessage(e.target.value)} placeholder="Share how easy it was to configure your Purrlix server..." />
                      </label>
                    </div>
                  </div>

                  {createError && <p className="auth-error" role="alert">{createError}</p>}

                  <div className="step-panel-actions">
                    <button type="button" className="button button-outline" onClick={() => setRulesAccepted(false)}>
                      <ArrowLeft size={15} /> Back to Rules
                    </button>
                    <button type="submit" className="button button-fire button-large" disabled={creating}>
                      <Sparkles size={16} /> {creating ? 'Provisioning Container…' : `Create Free ${freeRuntime} Bot`}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </section>
      </>
    );
  }

  return (
    <>
      <ServiceHero
        label="Discord Bot Hosting"
        title={<>Bots built to<br /><span className="fire-text">stay online.</span></>}
        copy="First pick your bot language runtime, then continue to compare memory & CPU allocations and auto-deploy instantly after checkout."
        badges={['America · Intel Platinum 8160', '5 Supported Runtimes', 'Instant Auto-Provision']}
        backdrop={<ServiceAmbientBackdrop variant="bots" />}
      />

      <section className="page-width section-compact" style={{ paddingBottom: 64 }}>
        {onNavigate && (
          <div className="bot-tier-banner">
            <div>
              <strong>Looking for Free 1 GB Bot Hosting?</strong>
              <span>Verify your Discord account to launch a free Node.js or Python container at ₹0 / $0.</span>
            </div>
            <button type="button" className="button button-outline" onClick={() => onNavigate('free')}>
              <Sparkles size={15} /> Switch to Free Bot Hosting <ArrowRight size={14} />
            </button>
          </div>
        )}
        <Stepper steps={['Choose Runtime', 'Select Plan']} current={paidStep} onStepClick={(s) => setPaidStep(s as 1 | 2)} />

        {paidStep === 1 ? (
          <div className="step-panel step-stage">
            <div>
              <span className="section-kicker">STEP 01 · RUNTIME ENVIRONMENT</span>
              <h2 style={{ margin: '8px 0 14px', fontFamily: 'var(--font-display)' }}>Choose your bot language</h2>
              <div className="bot-runtime-options" role="group" aria-label="Choose bot runtime">
                {botRuntimes.map((rt) => (
                  <button
                    type="button"
                    key={rt.id}
                    className={`location-option${runtime === rt.id ? ' location-option-active' : ''}`}
                    aria-pressed={runtime === rt.id}
                    onClick={() => setRuntime(rt.id)}
                  >
                    <span className="runtime-icon-box"><RuntimeLogo runtime={rt.id} size={20} /></span>
                    <span className="location-copy"><strong>{rt.label}</strong><small>{rt.detail}</small></span>
                    <i className="location-radio" />
                  </button>
                ))}
              </div>
            </div>

            <div className="location-options">
              <div className="location-option location-option-active" style={{ cursor: 'default' }}>
                <span className="location-flag"><LocationFlag place="America" /></span>
                <span className="location-copy"><strong>America</strong><small className="cpu-inline-chip"><IntelLogo size={13} /> Platinum 8160 · Low Discord API latency</small></span>
                <i className="location-radio" />
              </div>
            </div>

            <div className="step-panel-actions">
              <span className="client-muted">Selected runtime: <b>{runtime}</b> · Instant panel creation upon checkout</span>
              <button
                type="button"
                className="button button-fire button-large"
                onClick={() => { setPaidStep(2); window.scrollTo({ top: 0, behavior: 'smooth' }); }}
              >
                Continue with {runtime} <ArrowRight size={16} />
              </button>
            </div>
          </div>
        ) : (
          <div className="step-stage">
            <div className="step-selection-summary">
              <div>
                <span className="section-kicker">SELECTED STACK</span>
                <strong className="cpu-inline-chip"><DiscordBotLogo size={18} /> {runtime} Container · America (<IntelLogo size={13} /> Platinum 8160)</strong>
                <span>Auto-provisions immediately after UPI or Crypto settlement</span>
              </div>
              <button type="button" className="button button-outline" onClick={() => setPaidStep(1)}>
                <ArrowLeft size={15} /> Change Runtime
              </button>
            </div>

            <div className="plan-grid">
              {botPlans.map((plan, idx) => {
                const line: CartSelection = {
                  key: `bot-${plan.name.toLowerCase()}-${runtimeSlug}`,
                  catalogKey: `bot-${plan.name.toLowerCase()}`,
                  runtime,
                  options: [`Runtime: ${runtime}`],
                  title: `Bot ${plan.name}`,
                  service: 'Bot Hosting',
                  price: plan.price,
                  currency: 'INR',
                  location: 'America',
                  term: 1,
                };
                return (
                  <PlanCard
                    key={plan.name}
                    name={plan.name}
                    currency={displayCurrency}
                    price={convertAmount(plan.price, 'INR', displayCurrency)}
                    toneIndex={idx}
                    popular={plan.name === 'Standard'}
                    specs={[
                      ['Memory', `${plan.ram} GB`],
                      ['CPU', `${plan.cpu}%`],
                      ['Storage', `${plan.disk} GB NVMe`],
                      ['Runtime', <span className="plan-location-value"><RuntimeLogo runtime={runtime} size={15} />{runtime}</span>],
                      ['Region', <span className="plan-location-value"><LocationFlag place="America" />America</span>],
                    ]}
                    onAdd={() => addToCart(line)}
                    onCheckout={() => checkout(line)}
                  />
                );
              })}
            </div>
          </div>
        )}
      </section>
    </>
  );
}

function FeedbackPage({ authUser, onNavigate }: { authUser: AuthUser | null; onNavigate: (v: View) => void }) {
  const [feedbacks, setFeedbacks] = useState<FeedbackRecord[]>([]);
  const [averageRating, setAverageRating] = useState(5);
  const [totalCount, setTotalCount] = useState(0);
  const [discordSyncActive, setDiscordSyncActive] = useState(false);
  const [loading, setLoading] = useState(true);

  const [rating, setRating] = useState(5);
  const [service, setService] = useState('Bot Hosting');
  const [runtime, setRuntime] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const discordAuth = useDiscordOAuth();

  const loadFeedbacks = useCallback(async () => {
    try {
      const resp = await fetch('/api/feedback');
      const data = (await resp.json()) as {
        feedbacks?: FeedbackRecord[];
        averageRating?: number;
        totalCount?: number;
        discordFeedbackChannelConfigured?: boolean;
      };
      setFeedbacks(data.feedbacks || []);
      setAverageRating(Number(data.averageRating || 5));
      setTotalCount(Number(data.totalCount || 0));
      setDiscordSyncActive(Boolean(data.discordFeedbackChannelConfigured));
    } catch { /* ignore */ }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void loadFeedbacks(); }, [loadFeedbacks]);

  const submitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (message.trim().length < 10) {
      setError('Please write at least 10 characters of feedback.');
      return;
    }
    setSubmitting(true);
    try {
      const resp = await fetch('/api/feedback', {
        method: 'POST',
        credentials: 'include',
        headers: purrlixAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ rating, service, runtime, message: message.trim() }),
      });
      const data = (await resp.json()) as { ok?: boolean; feedback?: FeedbackRecord; error?: string };
      if (!resp.ok || !data.feedback) throw new Error(data.error || 'Could not submit feedback.');
      setFeedbacks((prev) => [data.feedback!, ...prev]);
      setTotalCount((c) => c + 1);
      setMessage('');
      setSuccess('Thanks! Your feedback is now live.');
      void discordAuth.refreshStatus();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to post feedback.');
    } finally {
      setSubmitting(false);
    }
  };

  const canPost = Boolean(discordAuth.status?.connected || authUser);

  return (
    <>
      <ServiceHero
        label="Community Reviews"
        title={<>Trusted by builders.<br /><span className="fire-text">Synced with Discord.</span></>}
        copy="Read verified reviews from Purrlix members or share your own experience across Bot Hosting, Cloud VPS, and Minecraft servers."
        badges={[
          `${averageRating.toFixed(1)} ★ average`,
          `${totalCount} verified reviews`,
          discordSyncActive ? 'Discord #feedback live sync' : 'Community feed',
        ]}
        backdrop={<ServiceAmbientBackdrop variant="feedback" />}
      />
      <section className="section section-compact page-width" style={{ paddingBottom: 64 }}>
        <div className="px-feedback-layout">
          <form className="client-card px-feedback-form-card" onSubmit={submitFeedback}>
            <div className="client-card-head">
              <div><span className="section-kicker">SHARE YOUR REVIEW</span><h3>Leave verified feedback</h3></div>
              <MessageSquare size={18} />
            </div>

            {!canPost ? (
              <div style={{ display: 'grid', gap: 12 }}>
                <p className="client-muted">Connect Discord or sign in with your Purrlix account to post a verified review.</p>
                <div className="px-free-connect-actions">
                  <button type="button" className="button px-discord-btn" disabled={discordAuth.connecting} onClick={() => void discordAuth.connectDiscord()}>
                    <DiscordBotLogo size={17} tone="white" /> {discordAuth.connecting ? 'Connecting…' : 'Connect Discord'}
                  </button>
                  <button type="button" className="button button-outline" onClick={() => onNavigate('login')}>Sign in</button>
                </div>
                {discordAuth.oauthError && <p className="auth-error">{discordAuth.oauthError}</p>}
              </div>
            ) : (
              <>
                <div className="px-verified-pill">
                  <CheckCircle2 size={15} />
                  <span>Posting as {discordAuth.status?.discord ? `${discordAuth.status.discord.globalName} (@${discordAuth.status.discord.username})` : authUser?.name || authUser?.email}</span>
                </div>
                <div>
                  <span className="px-free-field-title">Star rating</span>
                  <StarRatingPicker value={rating} onChange={setRating} />
                </div>
                <div className="px-form-two">
                  <label className="px-field-label">
                    Service
                    <select value={service} onChange={(e) => setService(e.target.value)}>
                      <option value="Bot Hosting">Paid Bot Hosting</option>
                      <option value="Free Bot Hosting">Free Bot Hosting</option>
                      <option value="Minecraft Hosting">Minecraft Hosting</option>
                      <option value="Cloud VPS">Cloud VPS</option>
                    </select>
                  </label>
                  <label className="px-field-label">
                    Runtime (optional)
                    <select value={runtime} onChange={(e) => setRuntime(e.target.value)}>
                      <option value="">Not specified</option>
                      <option value="Node.js">Node.js</option>
                      <option value="Python">Python</option>
                      <option value="Java">Java</option>
                      <option value="Go">Go</option>
                      <option value="Bun">Bun</option>
                    </select>
                  </label>
                </div>
                <label className="px-field-label">
                  Your review (minimum 10 characters)
                  <textarea rows={4} required minLength={10} maxLength={600} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Share your experience with Purrlix…" />
                </label>
                {error && <p className="auth-error">{error}</p>}
                {success && <p className="client-success-message">{success}</p>}
                <button type="submit" className="button button-fire" disabled={submitting}><Sparkles size={15} /> {submitting ? 'Submitting…' : 'Submit Review'}</button>
              </>
            )}
          </form>

          <div style={{ display: 'grid', gap: 16 }}>
            <div className="client-card-head">
              <div><span className="section-kicker">LIVE FEED</span><h3>What members say ({totalCount})</h3></div>
            </div>
            {loading ? (
              <div className="client-loading"><i /> Loading community reviews…</div>
            ) : feedbacks.length === 0 ? (
              <div className="client-card"><p className="client-muted">No reviews posted yet.</p></div>
            ) : (
              <div className="px-feedback-grid">
                {feedbacks.map((fb) => (
                  <article key={fb.id} className="client-card px-feedback-card">
                    <div className="px-feedback-card-top">
                      <div className="px-admin-claim-user">
                        {fb.discordAvatar ? <img src={fb.discordAvatar} alt="" className="px-admin-discord-avatar" /> : <span className="px-admin-discord-fallback"><UserRound size={14} /></span>}
                        <div><strong>{fb.authorName}</strong><small className="px-admin-claim-sub">{new Date(fb.createdAt).toLocaleDateString()}</small></div>
                      </div>
                      <span className="px-feedback-stars" aria-label={`${fb.rating} out of 5 stars`}>{'★'.repeat(fb.rating)}{'☆'.repeat(Math.max(0, 5 - fb.rating))}</span>
                    </div>
                    <p className="px-feedback-copy">{fb.message}</p>
                    <div className="px-feedback-badges">
                      <span>{fb.service}{fb.runtime ? ` · ${fb.runtime}` : ''}</span>
                      <span>{fb.source === 'discord' ? 'Discord' : fb.source === 'purrlix.ai.studio' ? 'Verified' : 'Site Review'}</span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

function Footer({ navigate, isAdmin }: { navigate: (v: View) => void; isAdmin: boolean }) {
  return (
    <footer className="footer">
      <div className="page-width footer-main">
        <div className="footer-about">
          <Brand onClick={() => navigate('home')} />
          <p>High-frequency Minecraft servers, KVM Cloud VPS, and 24/7 Discord bot hosting with clear monthly pricing.</p>
          <a className="footer-discord" href={DISCORD} target="_blank" rel="noreferrer">
            <Globe2 size={15} /> Join Purrlix Discord <ArrowUpRight size={14} />
          </a>
        </div>
        <div className="footer-column">
          <h3>Hosting</h3>
          {([
            ['home', 'Home'],
            ['minecraft', 'Minecraft hosting'],
            ['vps', 'Cloud VPS hosting'],
            ['bots', 'Bot hosting'],
            ['free', 'Free bot hosting'],
          ] as Array<[View, string]>).map(([id, label]) => (
            <a href={`#${id}`} key={id} onClick={(e) => { e.preventDefault(); navigate(id); }}>{label}</a>
          ))}
        </div>
        <div className="footer-column">
          <h3>Account &amp; Tools</h3>
          <a href="#account" onClick={(e) => { e.preventDefault(); navigate('account'); }}>Client Area</a>
          <a href="#feedback" onClick={(e) => { e.preventDefault(); navigate('feedback'); }}>Community reviews</a>
          <a href={DISCORD} target="_blank" rel="noreferrer">Discord support ↗</a>
          {isAdmin && <a href="#admin" onClick={(e) => { e.preventDefault(); navigate('admin'); }}>Admin Queue</a>}
        </div>
      </div>
      <div className="page-width footer-bottom">
        <span>© 2026 Purrlix. All rights reserved.</span>
        <span>Monthly billing · Automated UPI &amp; Crypto</span>
      </div>
    </footer>
  );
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
  const [displayCurrency, setDisplayCurrency] = useState<DisplayCurrency>(() => {
    const saved = localStorage.getItem('purrlix-currency');
    return currencyOptions.find((option) => option.code === saved)?.code ?? 'USD';
  });
  const [snowEnabled, setSnowEnabled] = useState<boolean>(() => {
    try { return localStorage.getItem('purrlix-snowfall') !== 'off'; }
    catch { return true; }
  });
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<CartLine[]>(() => {
    try { return (JSON.parse(localStorage.getItem('purrlix-cart-v1') ?? '[]') as CartLine[]).filter((item) => item.service.toLowerCase().includes('bot')); }
    catch { return []; }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const addToCart = (line: CartSelection) => {
    setCart((current) => {
      const existing = current.find((item) => item.key === line.key);
      return existing ? current.map((item) => item.key === line.key ? { ...item, quantity: item.quantity + 1 } : item) : [...current, { ...line, quantity: 1 }];
    });
    setCartOpen(true);
  };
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
    fetch('/api/auth/me', { credentials: 'same-origin', headers: purrlixAuthHeaders() })
      .then((response) => response.json())
      .then((result: { user: AuthUser | null; sessionToken?: string; demoLoginEnabled?: boolean; smtpConfigured?: boolean; requireEmailVerification?: boolean }) => {
        if (active) {
          setAuthUser(result.user);
          if (result.user && result.sessionToken) setPurrlixSessionToken(result.sessionToken);
          else if (!result.user) setPurrlixSessionToken(null);
          setDemoLoginEnabled(Boolean(result.demoLoginEnabled));
          setSmtpConfigured(Boolean(result.smtpConfigured));
          setRequireEmailVerification(Boolean(result.requireEmailVerification));
        }
      })
      .catch(() => {})
      .finally(() => { if (active) setAuthReady(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const onHash = () => {
      setPayOrderParam(getPayParam());
      setSetPasswordParams(getSetPasswordParams());
      setView(getView());
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('hashchange', onHash);
    window.addEventListener('popstate', onHash);
    const timer = window.setTimeout(() => setLoading(false), 360);
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('popstate', onHash);
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => { try { localStorage.setItem('purrlix-cart-v1', JSON.stringify(cart)); } catch { /* ignore */ } }, [cart]);
  useEffect(() => { try { localStorage.setItem('purrlix-currency', displayCurrency); } catch { /* ignore */ } }, [displayCurrency]);
  useEffect(() => { try { localStorage.setItem('purrlix-snowfall', snowEnabled ? 'on' : 'off'); } catch { /* ignore */ } }, [snowEnabled]);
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
    const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (!nodes.length) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      nodes.forEach((node) => node.classList.add('is-revealed'));
      return;
    }

    const revealInView = () => {
      const limit = window.innerHeight * 0.98;
      nodes.forEach((node) => {
        if (node.classList.contains('is-revealed')) return;
        const rect = node.getBoundingClientRect();
        if (rect.top <= limit && rect.bottom >= -40) {
          node.classList.add('is-revealed');
        }
      });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            (entry.target as HTMLElement).classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.04, rootMargin: '0px 0px -16px 0px' },
    );

    nodes.forEach((node) => observer.observe(node));
    const rafId = window.requestAnimationFrame(revealInView);
    window.addEventListener('scroll', revealInView, { passive: true });
    const safetyTimer = window.setTimeout(() => {
      revealInView();
    }, 550);

    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', revealInView);
      window.clearTimeout(safetyTimer);
    };
  }, [view, loading, payOrderParam, setPasswordParams]);

  const content = useMemo(() => {
    if (payOrderParam) return <PaymentLinkPage orderNo={payOrderParam} onBackHome={() => navigate('home')} onOpenAccount={() => navigate('account')} onTrackOrder={openTrackerForOrder} />;
    if (setPasswordParams) return <SetPasswordPage email={setPasswordParams.email} token={setPasswordParams.token} onCompleted={(user) => { setAuthUser(user); setSetPasswordParams(null); navigate('account'); }} onBackToLogin={() => navigate('login')} />;
    if (view === 'minecraft') return <MinecraftPage displayCurrency={displayCurrency} />;
    if (view === 'vps') return <VpsPage displayCurrency={displayCurrency} />;
    if (view === 'bots') return <BotsPage addToCart={addToCart} checkout={checkoutSelection} displayCurrency={displayCurrency} onNavigate={navigate} />;
    if (view === 'free') return <BotsPage freeOnly addToCart={addToCart} checkout={checkoutSelection} displayCurrency={displayCurrency} authUser={authUser} onAuthenticated={(user) => setAuthUser(user)} onNavigate={navigate} />;
    if (view === 'feedback') return <FeedbackPage authUser={authUser} onNavigate={navigate} />;
    if (view === 'track-order') return <TrackOrderPage initialOrderNo={trackOrderId} onResumePayment={openPayLink} onBrowsePlans={() => navigate('home')} />;
    if (view === 'checkout') return <CheckoutPage lines={cart} displayCurrency={displayCurrency} authUser={authUser} onUpdateLine={updateCartLine} onRequireAuth={(authMode) => { setReturnToCheckout(true); navigate(authMode); }} onAuthenticated={(user) => setAuthUser(user)} onOrderCreated={(order) => { setCart([]); setActiveOrderModal(order); }} onBack={() => navigate('home')} />;
    if (view === 'admin') return <AdminQueuePage isSignedIn={Boolean(authUser)} onRequireLogin={() => navigate('login')} onOpenPayLink={openPayLink} />;
    if (view === 'login' || (view === 'account' && !authUser)) return <AuthPage mode="login" demoLoginEnabled={demoLoginEnabled} smtpConfigured={smtpConfigured} requireEmailVerification={requireEmailVerification} onAuthenticated={(user) => { setAuthUser(user); if (returnToCheckout) { setReturnToCheckout(false); navigate('checkout'); } else { navigate('account'); } }} navigate={navigate} />;
    if (view === 'register') return <AuthPage mode="register" demoLoginEnabled={demoLoginEnabled} smtpConfigured={smtpConfigured} requireEmailVerification={requireEmailVerification} onAuthenticated={(user) => { setAuthUser(user); if (returnToCheckout) { setReturnToCheckout(false); navigate('checkout'); } else { navigate('account'); } }} navigate={navigate} />;
    if (view === 'account' && authUser) return <ClientArea user={authUser} onUserChange={setAuthUser} onLogout={logout} navigate={navigate} cart={cart} displayCurrency={displayCurrency} onOpenPayLink={openPayLink} />;
    return <Home navigate={navigate} displayCurrency={displayCurrency} />;
  }, [view, payOrderParam, setPasswordParams, returnToCheckout, trackOrderId, cart, displayCurrency, authUser, demoLoginEnabled, smtpConfigured, requireEmailVerification]);

  return (
    <div className="site-shell">
      <div className="ambient-canvas" aria-hidden="true">
        <div className="ambient-aurora-top" />
        <div className="ambient-aurora-mid" />
        <div className="ambient-grid-mesh" />
      </div>
      {snowEnabled && <SnowfallCanvas />}
      <div className={loading ? 'loader active' : 'loader'} aria-hidden={!loading}>
        <div className="loader-logo"><img src="./purrlix-logo.png" alt="" /></div>
        <span>PURRLIX</span>
        <i />
      </div>
      <Nav
        view={view}
        navigate={navigate}
        cartCount={cart.reduce((sum, line) => sum + line.quantity, 0)}
        displayCurrency={displayCurrency}
        setDisplayCurrency={setDisplayCurrency}
        openCart={() => setCartOpen(true)}
        user={authUser}
        authReady={authReady}
        onLogout={logout}
      />
      <main key={payOrderParam || setPasswordParams?.token || view} className="page-content">
        {content}
      </main>
      <Footer navigate={navigate} isAdmin={Boolean(authUser?.isAdmin)} />
      <button
        type="button"
        className={`snow-fab${snowEnabled ? ' is-on' : ''}`}
        aria-pressed={snowEnabled}
        onClick={() => setSnowEnabled((prev) => !prev)}
      >
        <Snowflake size={14} />
        <span>{snowEnabled ? 'Hide Snowfall' : 'Show Snowfall'}</span>
      </button>
      <CartDrawer
        open={cartOpen}
        lines={cart}
        displayCurrency={displayCurrency}
        onClose={() => setCartOpen(false)}
        onChange={changeQuantity}
        onRemove={(key) => setCart((current) => current.filter((line) => line.key !== key))}
        onCheckout={() => { setCartOpen(false); navigate('checkout'); }}
      />
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} navigate={navigate} />
      <CheckoutModal
        order={activeOrderModal}
        onClose={() => setActiveOrderModal(null)}
        onOrderUpdated={(updated) => setActiveOrderModal(updated)}
        onOpenAccount={() => { setActiveOrderModal(null); navigate('account'); }}
        onTrackOrder={openTrackerForOrder}
      />
    </div>
  );
}
