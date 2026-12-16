import { jsPDF } from 'jspdf';
import type {
  Customer,
  CustomerEntry,
  FirestoreTimestampLike,
  Karigar,
  KarigarTransaction,
  ShopExpense,
  WorkItem,
} from '../types/shop';

export function toMillis(ts: FirestoreTimestampLike): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') {
    const parsed = Date.parse(ts);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  if (typeof ts === 'object') {
    if ('toMillis' in ts && typeof ts.toMillis === 'function') {
      return ts.toMillis();
    }
    if ('seconds' in ts && typeof ts.seconds === 'number') {
      return ts.seconds * 1000 + Math.floor((ts.nanoseconds ?? 0) / 1e6);
    }
  }
  return 0;
}

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function currentMonthKey(): string {
  return todayISO().slice(0, 7);
}

export function getItemMonthKey(dateStr?: string, createdAt?: FirestoreTimestampLike): string {
  if (dateStr && /^\d{4}-\d{2}/.test(dateStr)) {
    return dateStr.slice(0, 7);
  }
  const ms = toMillis(createdAt);
  if (ms > 0) {
    const d = new Date(ms);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  }
  return currentMonthKey();
}

export function formatSAR(amount: number): string {
  const val = Number.isFinite(amount) ? amount : 0;
  return `SAR ${val.toLocaleString('en-US', {
    minimumFractionDigits: val % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDateShort(ts?: FirestoreTimestampLike, dateStr?: string): string {
  if (dateStr && /^\d{4}-\d{2}-\d{2}/.test(dateStr)) {
    return dateStr;
  }
  const ms = toMillis(ts);
  if (!ms) return '—';
  return new Date(ms).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function effectiveWorkPercentage(work: WorkItem, fallbackPct = 50): number {
  if (work.specialShareStatus === 'approved' && typeof work.requestedPercentage === 'number') {
    return work.requestedPercentage;
  }
  if (typeof work.karigarPercentage === 'number' && work.karigarPercentage > 0) {
    return work.karigarPercentage;
  }
  return fallbackPct;
}

export function computeWorkShares(amount: number, pct: number): { karigarShare: number; shopShare: number } {
  const karigarShare = round2((amount * pct) / 100);
  const shopShare = round2(amount - karigarShare);
  return { karigarShare, shopShare };
}

export function getWorkKarigarShare(work: WorkItem): number {
  if (work.status !== 'delivered') return 0;
  if (typeof work.karigarShare === 'number' && work.karigarShare >= 0) {
    return work.karigarShare;
  }
  const amt = work.deliveredAmount || work.bookedAmount || 0;
  return round2((amt * effectiveWorkPercentage(work)) / 100);
}

export interface KarigarSummary {
  deliveredWorkValue: number;
  bookedWorkValue: number;
  totalWorkValue: number;
  totalSuits: number;
  deliveredSuits: number;
  pendingSuits: number;
  earnedShare: number;
  advancesTotal: number;
  paymentsTotal: number;
  receivedTotal: number;
  balance: number;
}

export function calculateKarigarSummary(
  karigar: Karigar,
  works: WorkItem[],
  advances: KarigarTransaction[],
  payments: KarigarTransaction[]
): KarigarSummary {
  const myWorks = works.filter((w) => w.karigarId === karigar.id);
  const myAdvances = advances.filter((a) => a.karigarId === karigar.id);
  const myPayments = payments.filter((p) => p.karigarId === karigar.id);

  let deliveredWorkValue = 0;
  let bookedWorkValue = 0;
  let earnedShare = 0;
  let deliveredSuits = 0;
  let pendingSuits = 0;

  for (const w of myWorks) {
    if (w.status === 'delivered') {
      const amt = Number(w.deliveredAmount || w.bookedAmount || 0);
      deliveredWorkValue += amt;
      earnedShare += getWorkKarigarShare(w);
      deliveredSuits += 1;
    } else {
      bookedWorkValue += Number(w.bookedAmount || 0);
      pendingSuits += 1;
    }
  }

  const advancesTotal = myAdvances.reduce((s, a) => s + Number(a.amount || 0), 0);
  const paymentsTotal = myPayments.reduce((s, p) => s + Number(p.amount || 0), 0);
  const receivedTotal = round2(advancesTotal + paymentsTotal);
  const balance = round2(earnedShare - receivedTotal);

  return {
    deliveredWorkValue: round2(deliveredWorkValue),
    bookedWorkValue: round2(bookedWorkValue),
    totalWorkValue: round2(deliveredWorkValue + bookedWorkValue),
    totalSuits: myWorks.length,
    deliveredSuits,
    pendingSuits,
    earnedShare: round2(earnedShare),
    advancesTotal: round2(advancesTotal),
    paymentsTotal: round2(paymentsTotal),
    receivedTotal,
    balance,
  };
}

export function normalizePhotoSrc(photo?: string | null): string | undefined {
  if (!photo) return undefined;
  const trimmed = photo.trim();
  if (!trimmed) return undefined;
  if (trimmed.startsWith('data:') || trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return `data:image/jpeg;base64,${trimmed}`;
}

function stripDataUrlPrefix(dataUrl: string): string {
  const idx = dataUrl.indexOf('base64,');
  return idx >= 0 ? dataUrl.slice(idx + 7) : dataUrl;
}

function encodeCanvasUnderLimit(canvas: HTMLCanvasElement, initialQuality: number): string {
  const qualities = [initialQuality, 0.5, 0.36];
  for (const q of qualities) {
    const out = canvas.toDataURL('image/jpeg', q);
    if (out.length <= 240_000) return stripDataUrlPrefix(out);
  }
  return stripDataUrlPrefix(canvas.toDataURL('image/jpeg', 0.28));
}

export async function compressImageToBase64(file: File, maxDim = 720, quality = 0.65): Promise<string> {
  // Prefer createImageBitmap (natively handles iOS EXIF rotation & HEIC in Safari 17+ with low RAM)
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      let { width, height } = bitmap;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.max(1, Math.round((height * maxDim) / width));
          width = maxDim;
        } else {
          width = Math.max(1, Math.round((width * maxDim) / height));
          height = maxDim;
        }
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(bitmap, 0, 0, width, height);
        bitmap.close();
        const dataUrl = encodeCanvasUnderLimit(canvas, quality);
        if (dataUrl && dataUrl.length > 32) return dataUrl;
      } else {
        bitmap.close();
      }
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    const cleanup = () => URL.revokeObjectURL(objectUrl);

    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.max(1, Math.round((height * maxDim) / width));
            width = maxDim;
          } else {
            width = Math.max(1, Math.round((width * maxDim) / height));
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          cleanup();
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = encodeCanvasUnderLimit(canvas, quality);
        cleanup();
        resolve(dataUrl);
      } catch (err) {
        cleanup();
        reject(err);
      }
    };

    img.onerror = () => {
      cleanup();
      // Final fallback via FileReader
      const reader = new FileReader();
      reader.onerror = () => reject(new Error('Photo read failed on device'));
      reader.onload = () => {
        const fallbackImg = new Image();
        fallbackImg.onerror = () => reject(new Error('Unsupported photo format (try JPG/PNG)'));
        fallbackImg.onload = () => {
          let { width, height } = fallbackImg;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.max(1, Math.round((height * maxDim) / width));
              width = maxDim;
            } else {
              width = Math.max(1, Math.round((width * maxDim) / height));
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            reject(new Error('Canvas unavailable'));
            return;
          }
          ctx.drawImage(fallbackImg, 0, 0, width, height);
          resolve(encodeCanvasUnderLimit(canvas, quality));
        };
        fallbackImg.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    };

    img.src = objectUrl;
  });
}

export function exportKarigarPDF(
  shopName: string,
  karigar: Karigar,
  summary: KarigarSummary,
  works: WorkItem[],
  advances: KarigarTransaction[],
  payments: KarigarTransaction[]
) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  let y = 48;

  doc.setFillColor(139, 0, 0);
  doc.rect(0, 0, 595, 86, 'F');
  doc.setTextColor(243, 217, 126);
  doc.setFontSize(20);
  doc.text(shopName || 'Mashgal Haifat Noor', 40, 42);
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text(`Karigar Hisaab Statement · ${karigar.name} (${karigar.percentage}%)`, 40, 64);

  y = 114;
  doc.setTextColor(30, 20, 20);
  doc.setFontSize(11);
  doc.text(`Generated: ${todayISO()}`, 40, y);
  y += 24;

  const rows: Array<[string, string]> = [
    ['Delivered Work Value', formatSAR(summary.deliveredWorkValue)],
    ['Booked Work Value (Pending)', formatSAR(summary.bookedWorkValue)],
    ['Total Suits (Delivered / Pending)', `${summary.totalSuits} (${summary.deliveredSuits} / ${summary.pendingSuits})`],
    ['Karigar Share Earned', formatSAR(summary.earnedShare)],
    ['Total Advances', formatSAR(summary.advancesTotal)],
    ['Total Payments', formatSAR(summary.paymentsTotal)],
    ['Baqaya Balance (Remaining)', formatSAR(summary.balance)],
  ];

  doc.setDrawColor(212, 175, 55);
  for (const [label, val] of rows) {
    doc.setFontSize(10);
    doc.text(label, 44, y);
    doc.text(val, 420, y);
    y += 18;
  }

  y += 14;
  doc.setFontSize(13);
  doc.setTextColor(139, 0, 0);
  doc.text('Recent Works', 40, y);
  y += 16;
  doc.setTextColor(40, 40, 40);
  doc.setFontSize(9);

  for (const w of works.slice(0, 20)) {
    if (y > 760) {
      doc.addPage();
      y = 48;
    }
    const amt = w.status === 'delivered' ? w.deliveredAmount : w.bookedAmount;
    const share = w.status === 'delivered' ? getWorkKarigarShare(w) : 0;
    doc.text(
      `${formatDateShort(w.createdAt)} · ${w.title.slice(0, 34)} · ${w.status.toUpperCase()} · ${formatSAR(amt)} (Share: ${formatSAR(share)})`,
      44,
      y
    );
    y += 14;
  }

  y += 14;
  if (y > 720) {
    doc.addPage();
    y = 48;
  }
  doc.setFontSize(13);
  doc.setTextColor(139, 0, 0);
  doc.text('Advances & Payments', 40, y);
  y += 16;
  doc.setTextColor(40, 40, 40);
  doc.setFontSize(9);

  const txns = [
    ...advances.map((a) => ({ ...a, kind: 'ADVANCE' })),
    ...payments.map((p) => ({ ...p, kind: 'PAYMENT' })),
  ].sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  for (const tx of txns.slice(0, 25)) {
    if (y > 760) {
      doc.addPage();
      y = 48;
    }
    doc.text(`${tx.date || '—'} · ${tx.kind} · ${formatSAR(tx.amount)} ${tx.note ? '· ' + tx.note.slice(0, 35) : ''}`, 44, y);
    y += 14;
  }

  doc.save(`Hisaab_${karigar.name.replace(/\s+/g, '_')}_${todayISO()}.pdf`);
}

export function exportCustomerPDF(
  shopName: string,
  customer: Customer,
  entries: CustomerEntry[]
) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  doc.setFillColor(139, 0, 0);
  doc.rect(0, 0, 595, 86, 'F');
  doc.setTextColor(243, 217, 126);
  doc.setFontSize(20);
  doc.text(shopName || 'Mashgal Haifat Noor', 40, 42);
  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text(`Customer Udhaar Khata · ${customer.name} (${customer.phone || '—'})`, 40, 64);

  const totalCredit = entries.filter((e) => e.type === 'credit').reduce((s, e) => s + Number(e.amount || 0), 0);
  const totalPay = entries.filter((e) => e.type === 'payment').reduce((s, e) => s + Number(e.amount || 0), 0);
  const netBaqi = round2(totalCredit - totalPay);

  let y = 114;
  doc.setTextColor(30, 20, 20);
  doc.setFontSize(11);
  doc.text(`Kul Udhaar Diya: ${formatSAR(totalCredit)}`, 40, y);
  y += 18;
  doc.text(`Wasooli Hui: ${formatSAR(totalPay)}`, 40, y);
  y += 18;
  doc.setTextColor(139, 0, 0);
  doc.text(`Net Baqi Udhaar: ${formatSAR(netBaqi)}`, 40, y);
  y += 28;

  doc.setTextColor(40, 40, 40);
  doc.setFontSize(9);
  for (const e of entries) {
    if (y > 760) {
      doc.addPage();
      y = 48;
    }
    doc.text(
      `${e.date || formatDateShort(e.createdAt)} · ${e.type === 'credit' ? 'UDHAAR' : 'WASOOLI'} · ${formatSAR(e.amount)} ${e.note ? '· ' + e.note : ''}`,
      40,
      y
    );
    y += 15;
  }

  doc.save(`Customer_${customer.name.replace(/\s+/g, '_')}_${todayISO()}.pdf`);
}

export function buildWhatsAppKarigarUrl(karigar: Karigar, summary: KarigarSummary, shopName: string): string {
  const msg = [
    `*${shopName}* — Karigar Hisaab`,
    `Naam: ${karigar.name} (${karigar.percentage}%)`,
    `Delivered Kaam: ${formatSAR(summary.deliveredWorkValue)}`,
    `Booked Kaam: ${formatSAR(summary.bookedWorkValue)}`,
    `Aap Ka Share: ${formatSAR(summary.earnedShare)}`,
    `Advances + Payments: ${formatSAR(summary.receivedTotal)}`,
    `*Baqaya Balance: ${formatSAR(summary.balance)}*`,
  ].join('\n');
  return `https://wa.me/?text=${encodeURIComponent(msg)}`;
}

export function buildWhatsAppCustomerUrl(
  customer: Customer,
  netBaqi: number,
  shopName: string
): string {
  const cleanPhone = (customer.phone || '').replace(/[^0-9]/g, '');
  const msg = [
    `Assalam-o-Alaikum ${customer.name},`,
    `*${shopName}* se yaad-dihani:`,
    `Aap ke khate mein baqi udhaar raqam *${formatSAR(netBaqi)}* hai.`,
    `Shukriya.`,
  ].join('\n');
  const base = cleanPhone ? `https://wa.me/${cleanPhone}` : 'https://wa.me/';
  return `${base}?text=${encodeURIComponent(msg)}`;
}

// AES-GCM Encrypted JSON Backup / Restore
async function deriveAesKey(passphrase: string, salt: Uint8Array): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt.buffer as ArrayBuffer,
      iterations: 100000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export async function encryptBackupPayload(payload: unknown, passphrase: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt);
  const encoded = new TextEncoder().encode(JSON.stringify(payload));
  const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
  return JSON.stringify(
    {
      app: 'mashgal_haifat_noor',
      version: 1,
      exportedAt: new Date().toISOString(),
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv),
      data: bytesToBase64(new Uint8Array(cipher)),
    },
    null,
    2
  );
}

export async function decryptBackupPayload<T = unknown>(jsonText: string, passphrase: string): Promise<T> {
  const parsed = JSON.parse(jsonText) as { salt: string; iv: string; data: string };
  if (!parsed.salt || !parsed.iv || !parsed.data) {
    throw new Error('Invalid backup format');
  }
  const salt = base64ToBytes(parsed.salt);
  const iv = base64ToBytes(parsed.iv);
  const data = base64ToBytes(parsed.data);
  const key = await deriveAesKey(passphrase, salt);
  const plainBuf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv.buffer as ArrayBuffer }, key, data.buffer as ArrayBuffer);
  return JSON.parse(new TextDecoder().decode(plainBuf)) as T;
}

export function triggerNotification(title: string, body: string) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    try {
      new Notification(title, {
        body,
        icon: '/pwa-192x192.png',
      });
    } catch {
      // Some mobile browsers require SW registration.showNotification
      navigator.serviceWorker?.getRegistration().then((reg) => {
        reg?.showNotification(title, { body, icon: '/pwa-192x192.png' });
      });
    }
  }
}

export function summarizeExpensesTotal(expenses: ShopExpense[], advances: KarigarTransaction[], payments: KarigarTransaction[]) {
  const exp = expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
  const adv = advances.reduce((s, a) => s + Number(a.amount || 0), 0);
  const pay = payments.reduce((s, p) => s + Number(p.amount || 0), 0);
  return {
    exp: round2(exp),
    adv: round2(adv),
    pay: round2(pay),
    total: round2(exp + adv + pay),
  };
}
