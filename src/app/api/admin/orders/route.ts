import { NextResponse } from "next/server";
import { getMusicProviderStatus, submitFalMusicJob } from "@/lib/musicEngine";
import { getOrderById, listOrders, saveOrder } from "@/lib/store";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

function isAuthorizedAdmin(req: Request): boolean {
  const secret = (process.env.ADMIN_SECRET || "izisong-admin-2026").trim();
  const provided = (req.headers.get("x-admin-secret") || "").trim();
  return Boolean(secret && provided && provided === secret);
}

export async function GET(req: Request) {
  if (!isAuthorizedAdmin(req)) {
    return NextResponse.json({ error: "Clé admin requise." }, { status: 401 });
  }
  const orders = await listOrders(150);
  const music = getMusicProviderStatus();
  return NextResponse.json({ orders, music });
}

/**
 * Permet à Sadikh depuis /admin de débloquer & générer en 1 clic toute commande
 * payée par WhatsApp / Wave direct, ou de relancer la génération studio.
 */
export async function POST(req: Request) {
  if (!isAuthorizedAdmin(req)) {
    return NextResponse.json({ error: "Clé admin requise." }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    orderId?: string;
    action?: "unlock_and_generate" | "attach_audio";
    audioUrl?: string;
  };
  if (!body.orderId) {
    return NextResponse.json({ error: "orderId requis." }, { status: 400 });
  }
  let order = await getOrderById(body.orderId);
  if (!order) {
    return NextResponse.json({ error: "Commande introuvable." }, { status: 404 });
  }

  if (body.action === "attach_audio" && body.audioUrl?.trim()) {
    order = await saveOrder({
      ...order,
      status: "ready",
      paidAt: order.paidAt || new Date().toISOString(),
      paymentProvider: order.paymentProvider || "manual_whatsapp",
      audioUrl: body.audioUrl.trim(),
      audioProvider: "manual_upload",
      errorMessage: null,
    });
    return NextResponse.json({ order });
  }

  // Débloquer + générer via fal.ai / ElevenLabs
  order = await saveOrder({
    ...order,
    status: "paid",
    paidAt: order.paidAt || new Date().toISOString(),
    paymentProvider: order.paymentProvider || "manual_whatsapp",
    errorMessage: null,
  });

  if (!getMusicProviderStatus().configured) {
    return NextResponse.json({
      order,
      warning:
        "Commande marquée payée ! Ajoute FAL_KEY (fal.ai) ou ELEVENLABS_API_KEY pour la génération vocale automatique, ou colle un lien MP3 manuel.",
    });
  }

  try {
    const job = await submitFalMusicJob(order);
    order = await saveOrder({
      ...order,
      status: "generating",
      audioProvider: `fal_job:${JSON.stringify(job)}`,
      errorMessage: null,
    });
    return NextResponse.json({
      order,
      warning:
        "Job studio lancé sur fal.ai (~2 min) ! Ouvre la Carte Cadeau pour voir l'avancement en direct et écouter le MP3 dès qu'il est prêt.",
    });
  } catch (err) {
    order = await saveOrder({
      ...order,
      status: "failed",
      errorMessage: err instanceof Error ? err.message : "Erreur génération",
    });
    return NextResponse.json({ order, error: order.errorMessage }, { status: 502 });
  }
}
