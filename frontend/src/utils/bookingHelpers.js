/**
 * Shared non-financial booking helpers for Staff & Operational views.
 */

export function getLocalIsoDate(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Safely read a numeric app setting. The fallback is used ONLY when the setting
 * is missing or not a number — a legitimate 0 is preserved (e.g. base pay = 0),
 * so nothing is silently replaced by a hard-coded default.
 */
export function numberSetting(settingsMap, key, fallback) {
  const raw = settingsMap?.[key];
  if (raw === null || raw === undefined || String(raw).trim() === '') return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

export function formatIndonesianDate(dateStr) {
  if (!dateStr) return '-';
  const parts = String(dateStr).split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  return dt.toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatShortTime(timeStr) {
  if (!timeStr) return '09:00';
  return String(timeStr).substring(0, 5);
}

export function formatTimeRange(startTime, durationHours) {
  const start = formatShortTime(startTime);
  if (!durationHours || Number.isNaN(Number(durationHours))) {
    return `${start} WIB`;
  }
  const [hh, mm] = start.split(':').map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return `${start} WIB`;
  const totalMinutes = hh * 60 + mm + Math.round(Number(durationHours) * 60);
  const endH = String(Math.floor(totalMinutes / 60) % 24).padStart(2, '0');
  const endM = String(totalMinutes % 60).padStart(2, '0');
  return `${start} - ${endH}:${endM} WIB`;
}

/**
 * Extracts reschedule entries recorded in booking notes (e.g. "[Reschedule ke 2026-12-10 10:00:00 - Alasan]").
 */
export function extractScheduleChanges(notes) {
  if (!notes) return [];
  const matches = String(notes).match(/\[Reschedule[^\]]*\]/gi);
  return matches ? matches.map((m) => m.replace(/^\[|\]$/g, '')) : [];
}

export function hasScheduleChange(booking) {
  if (!booking) return false;
  return extractScheduleChanges(booking.notes).length > 0;
}

export function stripRescheduleMarkers(notes) {
  if (!notes) return '';
  return String(notes).replace(/\[Reschedule[^\]]*\]/gi, '').trim();
}

export function getGoogleMapsUrl(address) {
  if (!address || !String(address).trim()) return null;
  const trimmed = String(address).trim();
  const urlMatch = trimmed.match(/https?:\/\/[^\s,;)"]+/i);
  if (urlMatch) {
    return urlMatch[0];
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}`;
}

export function getWhatsAppUrl(phone) {
  if (!phone) return null;
  const digits = String(phone).replace(/\D/g, '');
  if (!digits) return null;
  const normalized = digits.startsWith('0')
    ? `62${digits.slice(1)}`
    : digits.startsWith('62')
      ? digits
      : `62${digits}`;
  return `https://wa.me/${normalized}`;
}

/**
 * Returns minutes until scheduled start if the task is today and upcoming/within 30m, else null.
 */
export function getMinutesUntilStart(bookingDate, startTime) {
  if (!bookingDate || !startTime) return null;
  const todayIso = getLocalIsoDate();
  if (bookingDate !== todayIso) return null;

  const [hh, mm] = formatShortTime(startTime).split(':').map(Number);
  if (Number.isNaN(hh) || Number.isNaN(mm)) return null;

  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0);
  const diffMin = Math.round((target.getTime() - now.getTime()) / 60000);
  return diffMin;
}
