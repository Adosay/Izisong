import { NextResponse } from "next/server";
import { createIziSongChariowCheckout, getChariowConfig } from "@/lib/chariow";
import { getOrderById, saveOrder } from "@/lib/store";
import { SONG_PACKS, type SongPack } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    orderId?: string;
    pack?: SongPack;
    method?: "card" | "mobile_money";
    customerPhone?: string;
    customerEmail?: string;
    customerCountry?: string;
    editedLyrics?: string;
    editedTitle?: string;
  };

  if (!body.orderId) {
    return NextResponse.json({ error: "Commande introuvable." }, { status: 400 });
  }
  const order = await getOrderById(body.orderId);
  if (!order) {
    return NextResponse.json({ error: "Chanson introuvable." }, { status: 404 });
  }

  const pack: SongPack = body.pack === "pack3" ? "pack3" : "single";
  const method: "card" | "mobile_money" =
    body.method === "card" ? "card" : "mobile_money";
  const phoneDigits = (body.customerPhone || "").replace(/\D/g, "");
  if (phoneDigits.length < 7) {
    return NextResponse.json(
      { error: "Entre ton vrai numéro de téléphone (au moins 7 chiffres) pour recevoir ta chanson." },
      { status: 400 }
    );
  }

  const vercelCountry = (req.headers.get("x-vercel-ip-country") || "").trim().toUpperCase();
  const customerCountry = (body.customerCountry || vercelCountry || "").trim().toUpperCase() || null;

  // Enregistrer les éventuelles retouches de paroles avant le paiement
  const updatedOrder = {
    ...order,
    pack,
    amountXof: SONG_PACKS[pack].priceXof,
    amountEur: SONG_PACKS[pack].priceEur,
    songTitle: body.editedTitle?.trim() ? body.editedTitle.trim().slice(0, 90) : order.songTitle,
    lyrics: body.editedLyrics?.trim() ? body.editedLyrics.trim().slice(0, 2900) : order.lyrics,
    customerPhone: body.customerPhone?.trim() || null,
    customerEmail: body.customerEmail?.trim() || null,
    customerCountry,
    status: "pending_payment" as const,
  };
  await saveOrder(updatedOrder);

  const chariow = getChariowConfig();
  if (!chariow.configured) {
    return NextResponse.json(
      {
        error:
          "Paiement automatique en cours d'activation — clique sur le bouton WhatsApp Express juste en dessous pour recevoir ta chanson en 2 minutes !",
      },
      { status: 503 }
    );
  }

  try {
    const origin = (
      process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin
    ).replace(/\/+$/, "");
    const redirectUrl = `${origin}/gift/${updatedOrder.slug}?payment=return&sale={sale_id}`;
    const forwarded = req.headers.get("x-forwarded-for") || "";
    const customerIp =
      forwarded.split(",")[0]?.trim() || req.headers.get("x-real-ip")?.trim() || null;

    const session = await createIziSongChariowCheckout({
      orderId: updatedOrder.id,
      slug: updatedOrder.slug,
      pack,
      method,
      customerName: updatedOrder.senderName,
      customerEmail: updatedOrder.customerEmail || "",
      customerPhone: body.customerPhone || "",
      customerCountry,
      customerIp,
      redirectUrl,
    });

    await saveOrder({
      ...updatedOrder,
      paymentProvider: `chariow:${method}`,
      paymentRef: session.saleId,
    });

    const isHttps =
      req.headers.get("x-forwarded-proto") === "https" || req.url.startsWith("https://");
    const res = NextResponse.json({
      status: "redirect",
      saleId: session.saleId,
      checkoutUrl: session.checkoutUrl,
    });
    if (session.saleId) {
      res.cookies.set("izisong_pending_sale", session.saleId, {
        httpOnly: true,
        sameSite: "lax",
        secure: isHttps,
        path: "/",
        maxAge: 60 * 30,
      });
    }
    return res;
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Impossible d'ouvrir le paiement Chariow. Utilise WhatsApp Express.",
      },
      { status: 502 }
    );
  }
}
