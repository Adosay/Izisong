import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getChariowConfig, getChariowSaleStatus } from "@/lib/chariow";
import {
  generateSungTrack,
  getMusicProviderStatus,
  pollFalMusicJob,
  submitFalMusicJob,
  type FalQueuedJob,
} from "@/lib/musicEngine";
import { getOrderById, getOrderByPaymentRef, getOrderBySlug, saveOrder } from "@/lib/store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function parseQueuedJob(raw?: string | null): FalQueuedJob | null {
  if (!raw || !raw.startsWith("fal_job:")) return null;
  try {
    const parsed = JSON.parse(raw.slice("fal_job:".length)) as Partial<FalQueuedJob>;
    if (parsed.statusUrl && parsed.responseUrl) {
      return {
        requestId: parsed.requestId || "",
        statusUrl: parsed.statusUrl,
        responseUrl: parsed.responseUrl,
      };
    }
  } catch {
    // ignore
  }
  return null;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const slug = (searchParams.get("slug") || "").trim();
  const rawSale = (searchParams.get("sale") || "").trim();
  const cookieStore = await cookies();
  const saleId =
    (rawSale && !rawSale.includes("{") ? rawSale : "") ||
    cookieStore.get("izisong_pending_sale")?.value ||
    "";

  let order = slug ? await getOrderBySlug(slug) : null;
  if (!order && saleId) {
    order = await getOrderByPaymentRef(saleId);
  }
  if (!order) {
    return NextResponse.json({ error: "Chanson introuvable." }, { status: 404 });
  }

  // Déjà prête !
  if (order.status === "ready" && order.audioUrl) {
    return NextResponse.json({ verified: true, order });
  }

  // 1. Si un job fal.ai asynchrone est déjà en cours → poll rapide (< 1 sec, zéro timeout Vercel !)
  const queued = parseQueuedJob(order.audioProvider);
  if (order.status === "generating" && queued) {
    const poll = await pollFalMusicJob(queued);
    if (poll.state === "completed") {
      order = await saveOrder({
        ...order,
        status: "ready",
        audioUrl: poll.audioUrl,
        audioProvider: "fal_minimax_v2",
        errorMessage: null,
      });
      return NextResponse.json({ verified: true, order });
    }
    if (poll.state === "failed") {
      order = await saveOrder({
        ...order,
        status: "failed",
        errorMessage: poll.error,
      });
      return NextResponse.json({ verified: true, order });
    }
    return NextResponse.json({ verified: true, generating: true, falStatus: poll.rawStatus, order });
  }

  // 2. Vérifier paiement Chariow si encore en attente
  if (order.status === "draft" || order.status === "pending_payment") {
    const targetSaleId = saleId || order.paymentRef || "";
    if (!targetSaleId || !getChariowConfig().configured) {
      return NextResponse.json({ verified: false, order });
    }
    const check = await getChariowSaleStatus(targetSaleId).catch(() => null);
    if (!check || !check.paid) {
      return NextResponse.json({
        verified: false,
        status: check?.status || "pending",
        order,
      });
    }
    order = await saveOrder({
      ...order,
      status: "paid",
      paidAt: order.paidAt || new Date().toISOString(),
      paymentRef: targetSaleId,
    });
  }

  // 3. Si payé et pas encore soumis → soumettre job asynchrone fal.ai (< 1 sec !)
  if ((order.status === "paid" || order.status === "failed") && !order.audioUrl) {
    const musicStatus = getMusicProviderStatus();
    if (!musicStatus.configured) {
      return NextResponse.json({ verified: true, musicPendingConfig: true, order });
    }

    if (musicStatus.provider === "fal_minimax_v2") {
      try {
        const job = await submitFalMusicJob(order);
        order = await saveOrder({
          ...order,
          status: "generating",
          audioProvider: `fal_job:${JSON.stringify(job)}`,
          errorMessage: null,
        });
        return NextResponse.json({ verified: true, generating: true, order });
      } catch (err) {
        order = await saveOrder({
          ...order,
          status: "failed",
          errorMessage: err instanceof Error ? err.message : "Erreur soumission studio",
        });
        return NextResponse.json({ verified: true, order });
      }
    }

    // Secours ElevenLabs
    order = await saveOrder({ ...order, status: "generating", errorMessage: null });
    try {
      const track = await generateSungTrack(order);
      order = await saveOrder({
        ...order,
        status: "ready",
        audioUrl: track.audioUrl,
        audioProvider: track.provider,
        errorMessage: null,
      });
    } catch (err) {
      order = await saveOrder({
        ...order,
        status: "failed",
        errorMessage: err instanceof Error ? err.message : "Erreur génération audio",
      });
    }
  }

  return NextResponse.json({ verified: true, order });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { orderId?: string };
  if (!body.orderId) return NextResponse.json({ error: "orderId requis" }, { status: 400 });
  const order = await getOrderById(body.orderId);
  if (!order) return NextResponse.json({ error: "Commande introuvable" }, { status: 404 });
  if (order.status !== "paid" && order.status !== "failed") {
    return NextResponse.json({ order });
  }
  const job = await submitFalMusicJob(order);
  const generating = await saveOrder({
    ...order,
    status: "generating",
    audioProvider: `fal_job:${JSON.stringify(job)}`,
    errorMessage: null,
  });
  return NextResponse.json({ order: generating });
}
