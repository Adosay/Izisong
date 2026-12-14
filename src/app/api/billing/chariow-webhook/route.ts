import { NextResponse } from "next/server";
import {
  discoverIziSongChariowProducts,
  getChariowConfig,
  getChariowSaleStatus,
  verifyChariowWebhookSignature,
} from "@/lib/chariow";
import { getMusicProviderStatus, submitFalMusicJob } from "@/lib/musicEngine";
import { getOrderById, getOrderByPaymentRef, saveOrder } from "@/lib/store";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  if (searchParams.get("diag") === "1") {
    const cfg = getChariowConfig();
    const music = getMusicProviderStatus();
    if (!cfg.configured) {
      return NextResponse.json({
        ok: true,
        service: "izisong-chariow-webhook",
        configured: false,
        music,
      });
    }
    try {
      const { map, totalProducts } = await discoverIziSongChariowProducts(true);
      return NextResponse.json({
        ok: true,
        service: "izisong-chariow-webhook",
        configured: true,
        totalProducts,
        matchedPacks: {
          single: Boolean(map.single),
          pack3: Boolean(map.pack3),
        },
        music,
      });
    } catch (err) {
      return NextResponse.json({
        ok: false,
        service: "izisong-chariow-webhook",
        error: err instanceof Error ? err.message : "Erreur Chariow",
        music,
      });
    }
  }
  return NextResponse.json({ ok: true, service: "izisong-chariow-webhook" });
}

export async function HEAD() {
  return new NextResponse(null, { status: 200 });
}

/**
 * Webhook Chariow Pulse dédié à IZISONG (`POST /api/billing/chariow-webhook`).
 * Ignore automatiquement IZIFOOT, IZISTAY et IZIFACTURE.
 */
export async function POST(req: Request) {
  const rawBody = await req.text();
  const cfg = getChariowConfig();

  if (cfg.webhookSecret && !verifyChariowWebhookSignature(rawBody, req.headers)) {
    return NextResponse.json({ error: "Signature Chariow invalide." }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "JSON invalide." }, { status: 400 });
  }

  const eventName = String(payload.event ?? req.headers.get("x-pulse-event") ?? "")
    .trim()
    .toLowerCase();
  const sale = (
    payload.sale && typeof payload.sale === "object"
      ? payload.sale
      : payload.data && typeof payload.data === "object"
      ? payload.data
      : payload
  ) as Record<string, unknown>;
  const product = (
    payload.product && typeof payload.product === "object"
      ? payload.product
      : sale.product && typeof sale.product === "object"
      ? sale.product
      : {}
  ) as Record<string, unknown>;
  const metadata = (
    sale.custom_metadata && typeof sale.custom_metadata === "object"
      ? sale.custom_metadata
      : payload.custom_metadata && typeof payload.custom_metadata === "object"
      ? payload.custom_metadata
      : {}
  ) as Record<string, unknown>;

  const saleId = String(sale.id ?? payload.sale_id ?? "").trim();
  const saleStatus = String(sale.status ?? "").trim().toLowerCase();
  const productId = String(product.id ?? "").trim();
  const productName = String(product.name ?? "").trim();

  const explicitIds = new Set(Object.values(cfg.explicitProductIds).filter(Boolean));
  const isIziSongSale =
    String(metadata.app ?? "").toLowerCase() === "izisong" ||
    (productId && explicitIds.has(productId)) ||
    productName.toLowerCase().includes("izisong");

  if (!isIziSongSale) {
    return NextResponse.json({ received: true, ignored: "non_izisong_product" });
  }

  const isSuccess =
    eventName === "successful.sale" ||
    eventName === "successful_sale" ||
    ["completed", "successful", "succeeded", "paid"].includes(saleStatus);

  if (isSuccess && saleId) {
    let orderId =
      typeof metadata.order_id === "string" && metadata.order_id.trim()
        ? metadata.order_id.trim()
        : "";

    if (!cfg.webhookSecret && cfg.configured) {
      const check = await getChariowSaleStatus(saleId).catch(() => null);
      if (!check || !check.paid) {
        return NextResponse.json({ error: "Vente non confirmée par API Chariow." }, { status: 400 });
      }
      if (!orderId && typeof check.metadata.order_id === "string") {
        orderId = check.metadata.order_id.trim();
      }
    }

    let order = orderId ? await getOrderById(orderId) : null;
    if (!order) order = await getOrderByPaymentRef(saleId);
    if (!order) {
      return NextResponse.json({ received: true, activated: false, reason: "order_not_found" });
    }

    if (order.status !== "ready") {
      order = await saveOrder({
        ...order,
        status: "paid",
        paidAt: order.paidAt || new Date().toISOString(),
        paymentRef: saleId,
      });

      if (getMusicProviderStatus().provider === "fal_minimax_v2") {
        try {
          const job = await submitFalMusicJob(order);
          order = await saveOrder({
            ...order,
            status: "generating",
            audioProvider: `fal_job:${JSON.stringify(job)}`,
            errorMessage: null,
          });
        } catch (err) {
          await saveOrder({
            ...order,
            status: "failed",
            errorMessage: err instanceof Error ? err.message : "Erreur soumission studio",
          });
        }
      }
    }

    return NextResponse.json({ received: true, activated: true, orderId: order.id, status: order.status });
  }

  return NextResponse.json({ received: true, ignored: true });
}
