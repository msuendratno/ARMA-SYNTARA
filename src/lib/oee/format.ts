import { SHIFT_LEN } from "./catalog";

export function pad2(n: number): string {
  return String(Math.floor(Math.abs(n))).padStart(2, "0");
}

export function int(n: number): string {
  const sign = n < 0 ? "-" : "";
  const digits = Math.round(Math.abs(n)).toString();
  return sign + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function num(n: number, digits = 1): string {
  if (!Number.isFinite(n)) return "—";
  const sign = n < 0 ? "-" : "";
  const abs = Math.abs(n);
  const [w, f = ""] = abs.toFixed(digits).split(".");
  return sign + w.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (digits > 0 ? `.${f}` : "");
}

export function pct(n: number | null, digits = 1): string {
  if (n == null || !Number.isFinite(n)) return "—";
  return `${(n * 100).toFixed(digits)}%`;
}

export function dur(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  if (h > 0) return `${h}h ${pad2(m)}m`;
  if (m > 0) return `${m}m ${pad2(ss)}s`;
  return `${ss}s`;
}

export function plantClock(elapsed: number): string {
  const shiftOrigin = 6 * 3600;
  const shiftIndex = Math.floor(elapsed / SHIFT_LEN) % 3;
  const t = shiftOrigin + shiftIndex * SHIFT_LEN + (elapsed % SHIFT_LEN);
  const h = Math.floor(t / 3600) % 24;
  const m = Math.floor((t % 3600) / 60);
  const s = Math.floor(t % 60);
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
}

export function shiftLetter(elapsed: number): "A" | "B" | "C" {
  return (["A", "B", "C"] as const)[Math.floor(elapsed / SHIFT_LEN) % 3];
}

export function clockFromShift(offsetSec: number): string {
  const t = 6 * 3600 + offsetSec;
  const h = Math.floor(t / 3600) % 24;
  const m = Math.floor((t % 3600) / 60);
  return `${pad2(h)}:${pad2(m)}`;
}

export function plantDate(elapsed: number): string {
  const base = Date.UTC(2026, 10, 30, 6, 0, 0);
  const d = new Date(base + elapsed * 1000);
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${days[d.getUTCDay()]} ${d.getUTCDate()} ${months[d.getUTCMonth()]}`;
}
