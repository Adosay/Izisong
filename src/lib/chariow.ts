import crypto from "node:crypto";
import { SONG_PACKS, type SongPack } from "@/lib/types";

const CHARIOW_API_BASE_DEFAULT = "https://api.chariow.com/v1";
const PRODUCT_CACHE_TTL_MS = 10 * 60 * 1000;

export interface ChariowConfig {
  apiKey: string;
  webhookSecret: string;
  apiUrl: string;
  configured: boolean;
  explicitProductIds: Partial<Record<SongPack, string>>;
}

export function getChariowConfig(): ChariowConfig {
  const apiKey = (process.env.CHARIOW_API_KEY || "").trim();
  const webhookSecret = (process.env.CHARIOW_WEBHOOK_SECRET || "").trim();
  const apiUrl = (process.env.CHARIOW_API_URL || CHARIOW_API_BASE_DEFAULT)
    .trim()
    .replace(/\/$/, "");

  const explicitProductIds: Partial<Record<SongPack, string>> = {};
  const singleId = (process.env.CHARIOW_PRODUCT_ID_SINGLE || "").trim();
  const pack3Id = (process.env.CHARIOW_PRODUCT_ID_PACK3 || "").trim();
  if (singleId) explicitProductIds.single = singleId;
  if (pack3Id) explicitProductIds.pack3 = pack3Id;

  return {
    apiKey,
    webhookSecret,
    apiUrl,
    configured: Boolean(apiKey),
    explicitProductIds,
  };
}

let cachedProducts: {
  expiresAt: number;
  map: Partial<Record<SongPack, string>>;
} | null = null;

function extractStatusString(raw: unknown): string {
  if (typeof raw === "string") return raw.trim().toLowerCase();
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    return extractStatusString(obj.value ?? obj.slug ?? obj.name ?? obj.label);
  }
  return "";
}

function classifyIziSongProduct(item: Record<string, unknown>): SongPack | null {
  const name = String(item.name ?? item.title ?? "").toLowerCase();
  const slug = String(item.slug ?? "").toLowerCase();
  const status = extractStatusString(item.status);
  if (status && ["draft", "unpublished", "archived", "deleted", "inactive"].includes(status)) {
    return null;
  }
  if (!name.includes("izisong") && !slug.includes("izisong")) return null;
  if (
    name.includes("pack") ||
    name.includes("famille") ||
    name.includes("3 chanson") ||
    slug.includes("pack")
  ) {
    return "pack3";
  }
  return "single";
}

function unwrapProductsArray(body: Record<string, unknown>): Record<string, unknown>[] {
  if (Array.isArray(body.data)) return body.data as Record<string, unknown>[];
  if (body.data && typeof body.data === "object") {
    const nested = body.data as Record<string, unknown>;
    if (Array.isArray(nested.data)) return nested.data as Record<string, unknown>[];
    if (Array.isArray(nested.items)) return nested.items as Record<string, unknown>[];
    if (Array.isArray(nested.products)) return nested.products as Record<string, unknown>[];
  }
  if (Array.isArray(body.products)) return body.products as Record<string, unknown>[];
  return [];
}

function extractChariowError(body: Record<string, unknown>, status: number): string {
  const msg = typeof body.message === "string" ? body.message : "";
  const errors =
    body.errors && typeof body.errors === "object"
      ? Object.values(body.errors as Record<string, unknown>)
          .flat()
          .map(String)
          .filter(Boolean)
          .join(" ")
      : "";
  const detail = [msg, errors].filter(Boolean).join(" — ");
  return detail ? `Chariow (${status}): ${detail}` : `Erreur Chariow (${status}).`;
}

export async function discoverIziSongChariowProducts(forceRefresh = false): Promise<{
  map: Partial<Record<SongPack, string>>;
  totalProducts: number;
}> {
  const cfg = getChariowConfig();
  if (!cfg.configured) throw new Error("CHARIOW_API_KEY non configurée.");

  if (!forceRefresh && cachedProducts && Date.now() < cachedProducts.expiresAt) {
    return { map: cachedProducts.map, totalProducts: Object.keys(cachedProducts.map).length };
  }

  const discovered: Partial<Record<SongPack, string>> = { ...cfg.explicitProductIds };
  let nextUrl: string | null = `${cfg.apiUrl}/products?per_page=50`;
  let pages = 0;
  let totalProducts = 0;

  while (nextUrl && pages < 5) {
    pages += 1;
    const res = await fetch(nextUrl, {
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      throw new Error(extractChariowError(errBody, res.status));
    }
    const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const items = unwrapProductsArray(body);
    totalProducts += items.length;
    for (const item of items) {
      const id = String(item.id ?? "").trim();
      if (!id) continue;
      const pack = classifyIziSongProduct(item);
      if (pack && !discovered[pack]) discovered[pack] = id;
    }
    if (discovered.single && discovered.pack3) break;
    const pagination =
      body.pagination && typeof body.pagination === "object"
        ? (body.pagination as Record<string, unknown>)
        : {};
    nextUrl =
      pagination.has_more_pages && typeof pagination.next_page_url === "string"
        ? pagination.next_page_url
        : null;
  }

  cachedProducts = { expiresAt: Date.now() + PRODUCT_CACHE_TTL_MS, map: discovered };
  return { map: discovered, totalProducts };
}

const COUNTRY_PHONE_META: Record<string, { iso: string; dial: string; prefix: string }> = {
  SN: { iso: "SN", dial: "+221", prefix: "221" },
  CI: { iso: "CI", dial: "+225", prefix: "225" },
  BJ: { iso: "BJ", dial: "+229", prefix: "229" },
  TG: { iso: "TG", dial: "+228", prefix: "228" },
  NE: { iso: "NE", dial: "+227", prefix: "227" },
  CM: { iso: "CM", dial: "+237", prefix: "237" },
  ML: { iso: "ML", dial: "+223", prefix: "223" },
  BF: { iso: "BF", dial: "+226", prefix: "226" },
  MA: { iso: "MA", dial: "+212", prefix: "212" },
  FR: { iso: "FR", dial: "+33", prefix: "33" },
  BE: { iso: "BE", dial: "+32", prefix: "32" },
  CH: { iso: "CH", dial: "+41", prefix: "41" },
  HT: { iso: "HT", dial: "+509", prefix: "509" },
  US: { iso: "US", dial: "+1", prefix: "1" },
  CA: { iso: "CA", dial: "+1", prefix: "1" },
};

function resolveChariowPhone(
  rawPhone?: string | null,
  countryCode?: string | null,
  method: "card" | "mobile_money" = "mobile_money"
): { number: string; iso: string; dial: string } {
  const digits = (rawPhone || "").replace(/\D/g, "").replace(/^00/, "");
  if (digits.length < 7) {
    throw new Error(
      "Indique ton vrai numéro de téléphone (au moins 7 chiffres) pour recevoir la confirmation."
    );
  }

  const prefixes = Object.values(COUNTRY_PHONE_META).sort(
    (a, b) => b.prefix.length - a.prefix.length
  );
  for (const meta of prefixes) {
    if (digits.startsWith(meta.prefix) && digits.length >= meta.prefix.length + 7) {
      return {
        number:
          digits.slice(meta.prefix.length).replace(/^0+/, "") ||
          digits.slice(meta.prefix.length),
        iso: meta.iso,
        dial: meta.dial,
      };
    }
  }

  const cc = (countryCode || "").trim().toUpperCase();
  const fallbackMeta =
    COUNTRY_PHONE_META[cc] ||
    (method === "card" ? COUNTRY_PHONE_META.FR : COUNTRY_PHONE_META.SN);
  const localNum =
    fallbackMeta.iso === "FR" || fallbackMeta.iso === "MA" || fallbackMeta.iso === "BE"
      ? digits.replace(/^0/, "")
      : digits;

  return { number: localNum, iso: fallbackMeta.iso, dial: fallbackMeta.dial };
}

export async function createIziSongChariowCheckout(params: {
  orderId: string;
  slug: string;
  pack: SongPack;
  method: "card" | "mobile_money";
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerCountry?: string | null;
  customerIp?: string | null;
  redirectUrl: string;
}): Promise<{ saleId: string; checkoutUrl: string; productId: string }> {
  const cfg = getChariowConfig();
  if (!cfg.configured) throw new Error("CHARIOW_API_KEY non configurée.");

  const { map } = await discoverIziSongChariowProducts(false);
  const productId = map[params.pack];
  if (!productId) {
    throw new Error(
      `Produit Chariow "IZISONG ${SONG_PACKS[params.pack].name}" introuvable sur la boutique Chariow.`
    );
  }

  const parts = (params.customerName || "Client").trim().split(/\s+/);
  const firstName = (parts[0] || "Client").slice(0, 40);
  const lastName = (parts.slice(1).join(" ") || "IZISONG").slice(0, 60);
  const phoneInfo = resolveChariowPhone(
    params.customerPhone,
    params.customerCountry,
    params.method
  );

  const safeEmail =
    params.customerEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(params.customerEmail.trim())
      ? params.customerEmail.trim()
      : `gift.${params.orderId.slice(0, 8)}@izisong.com`;

  const basePayload: Record<string, unknown> = {
    product_id: productId,
    email: safeEmail,
    first_name: firstName,
    last_name: lastName,
    phone: { number: phoneInfo.number, country_code: phoneInfo.iso },
    redirect_url: params.redirectUrl,
    custom_metadata: {
      app: "izisong",
      order_id: params.orderId,
      slug: params.slug,
      pack: params.pack,
      method: params.method,
      country: phoneInfo.iso,
    },
  };

  if (params.method === "card") {
    basePayload.payment_currency = "EUR";
  }
  const cleanIp = (params.customerIp || "").trim();
  if (cleanIp && cleanIp !== "127.0.0.1" && cleanIp !== "::1") {
    basePayload.customer_ip = cleanIp;
  }

  const headers = {
    Authorization: `Bearer ${cfg.apiKey}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };

  let res = await fetch(`${cfg.apiUrl}/checkout`, {
    method: "POST",
    headers,
    body: JSON.stringify(basePayload),
    signal: AbortSignal.timeout(20000),
  });

  if (!res.ok && (res.status === 400 || res.status === 422)) {
    const retryPayload: Record<string, unknown> = {
      ...basePayload,
      phone: { number: phoneInfo.number, country_code: phoneInfo.dial },
    };
    delete retryPayload.customer_ip;
    res = await fetch(`${cfg.apiUrl}/checkout`, {
      method: "POST",
      headers,
      body: JSON.stringify(retryPayload),
      signal: AbortSignal.timeout(20000),
    });
  }

  if (!res.ok && (res.status === 400 || res.status === 422)) {
    const minimalPayload: Record<string, unknown> = {
      product_id: productId,
      email: safeEmail,
      first_name: firstName,
      last_name: lastName,
      phone: { number: phoneInfo.number, country_code: phoneInfo.iso },
      custom_metadata: basePayload.custom_metadata,
    };
    res = await fetch(`${cfg.apiUrl}/checkout`, {
      method: "POST",
      headers,
      body: JSON.stringify(minimalPayload),
      signal: AbortSignal.timeout(20000),
    });
  }

  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new Error(extractChariowError(json, res.status));

  const data =
    json.data && typeof json.data === "object" ? (json.data as Record<string, unknown>) : json;
  const sale =
    data.sale && typeof data.sale === "object" ? (data.sale as Record<string, unknown>) : {};
  const purchase =
    data.purchase && typeof data.purchase === "object"
      ? (data.purchase as Record<string, unknown>)
      : {};
  const payment =
    data.payment && typeof data.payment === "object"
      ? (data.payment as Record<string, unknown>)
      : purchase.payment && typeof purchase.payment === "object"
      ? (purchase.payment as Record<string, unknown>)
      : {};

  const saleId = String(sale.id ?? purchase.id ?? data.sale_id ?? data.id ?? "").trim();
  const checkoutUrl = String(payment.checkout_url ?? payment.url ?? data.checkout_url ?? "").trim();

  if (!checkoutUrl) {
    throw new Error("Réponse Chariow incomplète (checkout_url manquante).");
  }
  return { saleId, checkoutUrl, productId };
}

export async function getChariowSaleStatus(saleId: string): Promise<{
  paid: boolean;
  failed: boolean;
  status: string;
  metadata: Record<string, unknown>;
}> {
  const cfg = getChariowConfig();
  if (!cfg.configured) throw new Error("CHARIOW_API_KEY non configurée.");

  const res = await fetch(`${cfg.apiUrl}/sales/${encodeURIComponent(saleId)}`, {
    headers: {
      Authorization: `Bearer ${cfg.apiKey}`,
      Accept: "application/json",
    },
    signal: AbortSignal.timeout(15000),
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) throw new Error(extractChariowError(json, res.status));

  const data =
    json.data && typeof json.data === "object" ? (json.data as Record<string, unknown>) : json;
  const saleObj =
    data.sale && typeof data.sale === "object" ? (data.sale as Record<string, unknown>) : data;

  const status = String(saleObj.status ?? data.status ?? "pending").toLowerCase();
  const paid =
    ["completed", "successful", "succeeded", "paid", "settled"].includes(status) ||
    Boolean(saleObj.completed_at);
  const failed =
    ["failed", "abandoned", "canceled", "cancelled", "expired", "refunded"].includes(status) ||
    Boolean(saleObj.failed_at);
  const metadata = (
    saleObj.custom_metadata && typeof saleObj.custom_metadata === "object"
      ? saleObj.custom_metadata
      : data.custom_metadata && typeof data.custom_metadata === "object"
      ? data.custom_metadata
      : {}
  ) as Record<string, unknown>;

  return { paid, failed, status, metadata };
}

export function verifyChariowWebhookSignature(rawBody: string, headers: Headers): boolean {
  const { webhookSecret } = getChariowConfig();
  if (!webhookSecret) return true;
  const sig = (
    headers.get("x-chariow-signature") ||
    headers.get("x-pulse-signature") ||
    headers.get("x-webhook-signature") ||
    ""
  ).trim();
  if (!sig) return false;
  const expected = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  const clean = sig.replace(/^sha256=/i, "");
  try {
    return crypto.timingSafeEqual(Buffer.from(clean, "utf8"), Buffer.from(expected, "utf8"));
  } catch {
    return false;
  }
}
