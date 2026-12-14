import fs from "node:fs";
import path from "node:path";
import { createAdminSupabaseClient, isSupabaseAdminConfigured } from "@/lib/supabase";
import type { SongOrder } from "@/lib/types";

const LOCAL_FILE = path.join(process.cwd(), "data", "izisong_orders.json");

const DEMO_ORDERS: SongOrder[] = [
  {
    id: "demo-maya-noel",
    slug: "noel-magique-maya",
    status: "ready",
    pack: "single",
    occasion: "noel",
    recipientName: "Maya",
    recipientAge: "6 ans",
    relationship: "Ma fille adorée",
    senderName: "Maman",
    personalDetails:
      "Adore les licornes, dessine des étoiles partout, toujours gentille avec son grand frère Léo",
    musicStyle: "christmas_magic",
    voiceGender: "female",
    language: "fr",
    songTitle: "Les Étoiles de Noël de Maya",
    lyrics: `[Intro]
(Clochettes douces et piano féerique)

[Couplet 1]
Sous les lumières du sapin qui scintillent ce soir,
Il y a une petite princesse qui illumine notre histoire.
Six ans de rires, six ans de magie dans tes grands yeux,
Petite Maya, tu rends chaque matin merveilleux.

[Refrain]
Joyeux Noël, ma douce Maya,
Mille étoiles brillent rien que pour toi !
Des licornes d'or dansent dans le ciel d'hiver,
Tu es le plus beau cadeau de toute la terre.

[Couplet 2]
Avec tes crayons tu dessines des mondes en couleurs,
Et quand tu prends la main de Léo, ça réchauffe nos cœurs.
Garde toujours ce sourire pur, ce cœur si grand,
Maman t'aime plus fort que tous les océans.

[Refrain final]
Joyeux Noël, ma douce Maya,
Mille étoiles brillent rien que pour toi !
Que cette nouvelle année t'apporte joie et merveilles,
Ma petite Maya, mon rayon de soleil.`,
    musicPrompt:
      "Warm magical Christmas orchestral pop ballad, gentle sleigh bells, sparkling piano, soft strings, tender loving female French vocals, 92 BPM",
    amountXof: 3000,
    amountEur: 4.99,
    audioUrl: "/demo-maya-noel.mp3",
    audioProvider: "fal_minimax_v2",
    viewsCount: 42,
    paidAt: "2026-12-12T18:00:00.000Z",
    createdAt: "2026-12-12T18:00:00.000Z",
    updatedAt: "2026-12-12T18:00:00.000Z",
  },
];

function readLocalOrders(): SongOrder[] {
  try {
    if (!fs.existsSync(LOCAL_FILE)) return [...DEMO_ORDERS];
    const parsed = JSON.parse(fs.readFileSync(LOCAL_FILE, "utf8")) as SongOrder[];
    if (!Array.isArray(parsed)) return [...DEMO_ORDERS];
    const hasDemo = parsed.some((o) => o.slug === "noel-magique-maya");
    return hasDemo ? parsed : [...DEMO_ORDERS, ...parsed];
  } catch {
    return [...DEMO_ORDERS];
  }
}

function writeLocalOrders(orders: SongOrder[]): void {
  try {
    fs.mkdirSync(path.dirname(LOCAL_FILE), { recursive: true });
    fs.writeFileSync(LOCAL_FILE, JSON.stringify(orders, null, 2), "utf8");
  } catch {
    // Ignore read-only FS in serverless when Supabase is configured
  }
}

function rowToOrder(row: Record<string, unknown>): SongOrder {
  return {
    id: String(row.id),
    slug: String(row.slug),
    status: row.status as SongOrder["status"],
    pack: (row.pack as SongOrder["pack"]) || "single",
    occasion: (row.occasion as SongOrder["occasion"]) || "noel",
    recipientName: String(row.recipient_name || ""),
    recipientAge: String(row.recipient_age || ""),
    relationship: String(row.relationship || ""),
    senderName: String(row.sender_name || ""),
    personalDetails: String(row.personal_details || ""),
    musicStyle: (row.music_style as SongOrder["musicStyle"]) || "christmas_magic",
    voiceGender: (row.voice_gender as SongOrder["voiceGender"]) || "female",
    language: (row.language as SongOrder["language"]) || "fr",
    songTitle: String(row.song_title || ""),
    lyrics: String(row.lyrics || ""),
    musicPrompt: String(row.music_prompt || ""),
    customerEmail: (row.customer_email as string | null) ?? null,
    customerPhone: (row.customer_phone as string | null) ?? null,
    customerCountry: (row.customer_country as string | null) ?? null,
    paymentProvider: (row.payment_provider as string | null) ?? null,
    paymentRef: (row.payment_ref as string | null) ?? null,
    amountXof: Number(row.amount_xof || 3000),
    amountEur: Number(row.amount_eur || 4.99),
    audioUrl: (row.audio_url as string | null) ?? null,
    audioProvider: (row.audio_provider as string | null) ?? null,
    errorMessage: (row.error_message as string | null) ?? null,
    viewsCount: Number(row.views_count || 0),
    paidAt: (row.paid_at as string | null) ?? null,
    createdAt: String(row.created_at || new Date().toISOString()),
    updatedAt: String(row.updated_at || new Date().toISOString()),
  };
}

function orderToRow(order: SongOrder): Record<string, unknown> {
  return {
    id: order.id,
    slug: order.slug,
    status: order.status,
    pack: order.pack,
    occasion: order.occasion,
    recipient_name: order.recipientName,
    recipient_age: order.recipientAge,
    relationship: order.relationship,
    sender_name: order.senderName,
    personal_details: order.personalDetails,
    music_style: order.musicStyle,
    voice_gender: order.voiceGender,
    language: order.language,
    song_title: order.songTitle,
    lyrics: order.lyrics,
    music_prompt: order.musicPrompt,
    customer_email: order.customerEmail ?? null,
    customer_phone: order.customerPhone ?? null,
    customer_country: order.customerCountry ?? null,
    payment_provider: order.paymentProvider ?? null,
    payment_ref: order.paymentRef ?? null,
    amount_xof: order.amountXof,
    amount_eur: order.amountEur,
    audio_url: order.audioUrl ?? null,
    audio_provider: order.audioProvider ?? null,
    error_message: order.errorMessage ?? null,
    views_count: order.viewsCount,
    paid_at: order.paidAt ?? null,
    created_at: order.createdAt,
    updated_at: order.updatedAt,
  };
}

export async function saveOrder(order: SongOrder): Promise<SongOrder> {
  const next: SongOrder = { ...order, updatedAt: new Date().toISOString() };
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const { error } = await admin
        .from("izisong_orders")
        .upsert(orderToRow(next), { onConflict: "id" });
      if (!error) return next;
    }
  }
  const all = readLocalOrders();
  const idx = all.findIndex((o) => o.id === next.id);
  if (idx >= 0) all[idx] = next;
  else all.unshift(next);
  writeLocalOrders(all);
  return next;
}

export async function getOrderById(id: string): Promise<SongOrder | null> {
  if (id === "demo-maya-noel") return DEMO_ORDERS[0];
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const { data } = await admin
        .from("izisong_orders")
        .select("*")
        .eq("id", id)
        .maybeSingle();
      if (data) return rowToOrder(data as Record<string, unknown>);
    }
  }
  return readLocalOrders().find((o) => o.id === id) || null;
}

export async function getOrderBySlug(slug: string): Promise<SongOrder | null> {
  if (slug === "noel-magique-maya") return DEMO_ORDERS[0];
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const { data } = await admin
        .from("izisong_orders")
        .select("*")
        .eq("slug", slug)
        .maybeSingle();
      if (data) return rowToOrder(data as Record<string, unknown>);
    }
  }
  return readLocalOrders().find((o) => o.slug === slug) || null;
}

export async function getOrderByPaymentRef(ref: string): Promise<SongOrder | null> {
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const { data } = await admin
        .from("izisong_orders")
        .select("*")
        .eq("payment_ref", ref)
        .maybeSingle();
      if (data) return rowToOrder(data as Record<string, unknown>);
    }
  }
  return readLocalOrders().find((o) => o.paymentRef === ref) || null;
}

export async function listOrders(limit = 100): Promise<SongOrder[]> {
  if (isSupabaseAdminConfigured()) {
    const admin = createAdminSupabaseClient();
    if (admin) {
      const { data } = await admin
        .from("izisong_orders")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (data) return (data as Record<string, unknown>[]).map(rowToOrder);
    }
  }
  return readLocalOrders().slice(0, limit);
}

export async function incrementOrderViews(order: SongOrder): Promise<void> {
  if (order.id.startsWith("demo-")) return;
  const updated = { ...order, viewsCount: order.viewsCount + 1 };
  await saveOrder(updated);
}
