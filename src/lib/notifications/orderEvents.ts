import dns from "node:dns/promises";
import net from "node:net";
import { prisma } from "@/lib/prisma";

export type OrderEventKind =
  | "FEASIBILITY_SUBMITTED"
  | "LOAN_LEAD_SUBMITTED"
  | "QUOTE_CREATED"
  | "ORDER_LOCKED"
  | "MILESTONE_UPDATED"
  | "DISPUTE_OPENED";

const BLOCKED_HOST_SUFFIXES = [".localhost", ".local", ".internal", ".arpa", ".home", ".lan"];

export function normalizeSafeHttpUrl(
  raw?: string | null,
  opts?: { requireHttps?: boolean }
): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (opts?.requireHttps ? protocol !== "https:" : protocol !== "https:" && protocol !== "http:") {
      return null;
    }
    if (parsed.username || parsed.password || !parsed.hostname) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

function parseMappedIpv4FromIpv6(ipLower: string): string | null {
  if (!ipLower.startsWith("::ffff:")) return null;
  const tail = ipLower.slice(7);
  if (net.isIPv4(tail)) return tail;
  const match = /^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(tail);
  if (!match) return null;
  const hi = Number.parseInt(match[1], 16);
  const lo = Number.parseInt(match[2], 16);
  return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
}

export function isPrivateOrLocalIp(rawIp: string): boolean {
  const ip = String(rawIp || "").trim().toLowerCase().split("%")[0];
  if (!ip) return true;

  const mappedV4 = parseMappedIpv4FromIpv6(ip);
  const v4 = net.isIPv4(ip) ? ip : mappedV4;
  if (v4) {
    const parts = v4.split(".").map((n) => Number.parseInt(n, 10));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
    const [a, b, c] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
    if (a === 169 && b === 254) return true; // Link-local / Cloud IMDS 169.254.0.0/16
    if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
    if (a === 192 && b === 168) return true; // RFC1918
    if (a === 192 && b === 0 && (c === 0 || c === 2)) return true; // IETF / TEST-NET-1
    if (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) return true;
    if (a === 203 && b === 0 && c === 113) return true;
    if (a >= 224) return true; // Multicast & reserved
    return false;
  }

  if (net.isIPv6(ip)) {
    if (ip === "::" || ip === "::1") return true;
    const firstSegment = ip.split(":")[0];
    if (!firstSegment) return true; // Leading "::" other than mapped IPv4
    const firstHextet = Number.parseInt(firstSegment, 16);
    if (Number.isNaN(firstHextet)) return true;
    // Allow only Global Unicast 2000::/3 (excluding 6to4 2002::/16 and doc 2001:db8::/32)
    if ((firstHextet & 0xe000) !== 0x2000) return true;
    if (firstHextet === 0x2002 || ip.startsWith("2001:db8:") || ip.startsWith("2001:0db8:")) {
      return true;
    }
    return false;
  }

  return true;
}

export async function resolveSafePublicWebhookUrl(raw?: string | null): Promise<string | null> {
  const normalized = normalizeSafeHttpUrl(raw, { requireHttps: true });
  if (!normalized) return null;

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    return null;
  }

  if (parsed.port && parsed.port !== "443") return null;

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    !host ||
    host === "localhost" ||
    BLOCKED_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix))
  ) {
    return null;
  }

  if (net.isIP(host)) {
    return isPrivateOrLocalIp(host) ? null : `${parsed.origin}${parsed.pathname}${parsed.search}`;
  }

  if (!host.includes(".")) return null;

  try {
    const resolved = await dns.lookup(host, { all: true });
    if (!resolved.length || resolved.some((entry) => isPrivateOrLocalIp(entry.address))) {
      return null;
    }
    return `${parsed.origin}${parsed.pathname}${parsed.search}`;
  } catch {
    return null;
  }
}

export async function notifyOrderEvent(input: {
  kind: OrderEventKind;
  entityId: string;
  countryCode?: string;
  summary: string;
  recipientEmail?: string | null;
  recipientPhone?: string | null;
  webhookUrl?: string | null;
  actorId?: string | null;
}): Promise<{ dispatched: boolean; channels: string[] }> {
  const channels: string[] = [];

  if (input.actorId) {
    try {
      await prisma.adminAuditLog.create({
        data: {
          actorId: input.actorId,
          action: input.kind,
          targetType: input.kind.includes("ORDER") || input.kind.includes("MILESTONE") ? "Order" : "Lead",
          targetId: input.entityId,
          diffJson: JSON.stringify({
            countryCode: input.countryCode || "GLOBAL",
            summary: input.summary,
            hasEmail: Boolean(input.recipientEmail),
            hasPhone: Boolean(input.recipientPhone),
          }),
        },
      });
      channels.push("audit-feed");
    } catch {
      // Audit logging never blocks buyer/seller submission
    }
  }

  const safeWebhookUrl = await resolveSafePublicWebhookUrl(input.webhookUrl);
  if (safeWebhookUrl) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    try {
      await fetch(safeWebhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        redirect: "error",
        signal: ctrl.signal,
        body: JSON.stringify({
          event: input.kind,
          entityId: input.entityId,
          countryCode: input.countryCode || "GLOBAL",
          summary: input.summary,
          timestamp: new Date().toISOString(),
        }),
      });
      channels.push("webhook");
    } catch {
      // Fail-open webhook delivery
    } finally {
      clearTimeout(timer);
    }
  }

  return { dispatched: channels.length > 0, channels };
}

export function buildWhatsAppStatusUrl(phone: string | null | undefined, message: string): string | null {
  const digits = String(phone || "").replace(/[^\d]/g, "");
  if (digits.length < 7) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}
