"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Download,
  Gift,
  Heart,
  Loader2,
  MessageCircle,
  Music,
  Share2,
  Sparkles,
  Volume2,
} from "lucide-react";
import { trackMetaEvent } from "@/lib/metaPixel";
import { OCCASIONS, type SongOrder } from "@/lib/types";

function playMagicalChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = freq;
      const start = ctx.currentTime + i * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.14, start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.65);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.7);
    });
  } catch {
    // ignore browser audio restrictions
  }
}

export function GiftRevealClient({
  initialOrder,
  isPaymentReturn,
  saleParam,
}: {
  initialOrder: SongOrder;
  isPaymentReturn: boolean;
  saleParam: string;
}) {
  const [order, setOrder] = useState<SongOrder>(initialOrder);
  const [opened, setOpened] = useState(isPaymentReturn || initialOrder.status === "generating");
  const [verifying, setVerifying] = useState(
    isPaymentReturn && initialOrder.status !== "ready"
  );
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const occ = OCCASIONS.find((o) => o.id === order.occasion) || OCCASIONS[0];

  // Track Meta Purchase once per real paid order (never on demo)
  useEffect(() => {
    if (order.id === "demo-maya-noel") return;
    if (!["paid", "generating", "ready"].includes(order.status)) return;
    try {
      const storageKey = `izisong_meta_purchase_${order.id}`;
      if (window.sessionStorage.getItem(storageKey)) return;
      window.sessionStorage.setItem(storageKey, "1");
    } catch {
      // ignore storage errors
    }
    trackMetaEvent("Purchase", {
      content_name: order.songTitle || "IZISONG Chanson",
      content_ids: [order.pack],
      content_type: "product",
      num_items: order.pack === "pack3" ? 3 : 1,
      value: Number(order.amountEur) || 4.99,
      currency: "EUR",
    });
  }, [order.id, order.status, order.songTitle, order.pack, order.amountEur]);

  useEffect(() => {
    if (order.status === "ready" && order.audioUrl) return;
    if (!isPaymentReturn && order.status !== "paid" && order.status !== "generating") return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    setVerifying(true);

    const pollOnce = async () => {
      try {
        const q = new URLSearchParams({ slug: order.slug });
        if (saleParam) q.set("sale", saleParam);
        const res = await fetch(`/api/billing/verify?${q.toString()}`, { cache: "no-store" });
        const data = (await res.json()) as {
          verified?: boolean;
          generating?: boolean;
          musicPendingConfig?: boolean;
          order?: SongOrder;
        };
        if (cancelled) return;
        if (data.order) {
          setOrder(data.order);
          if (data.order.status === "ready" && data.order.audioUrl) {
            setVerifying(false);
            return;
          }
          if (data.order.status === "failed") {
            setVerifying(false);
            return;
          }
          if (data.musicPendingConfig) {
            setStatusNote(
              "Paiement confirmé ✅ ! Notre studio finalise votre chanson et vous l'envoie très vite."
            );
            setVerifying(false);
            return;
          }
          if (data.generating || data.order.status === "generating" || data.order.status === "paid") {
            timer = setTimeout(() => void pollOnce(), 5000);
            return;
          }
        }
        setVerifying(false);
      } catch {
        if (!cancelled) {
          timer = setTimeout(() => void pollOnce(), 6000);
        }
      }
    };

    void pollOnce();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [isPaymentReturn, order.slug, order.status, order.audioUrl, saleParam]);

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/gift/${order.slug}`
      : `https://www.izisong.com/gift/${order.slug}`;

  const waShareHref = `https://wa.me/?text=${encodeURIComponent(
    `${occ.emoji} Surprise magique pour ${order.recipientName} ! Ouvre ton cadeau musical personnalisé ici 👉 ${shareUrl}`
  )}`;

  function handleOpenGift() {
    playMagicalChime();
    setOpened(true);
  }

  function handleCopyLink() {
    void navigator.clipboard.writeText(shareUrl).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    });
  }

  return (
    <div className="min-h-screen bg-[#080C1D] text-slate-100 relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(245,196,81,0.20),transparent_55%),radial-gradient(ellipse_at_bottom,rgba(225,29,72,0.15),transparent_55%)]" />

      <div className="relative mx-auto max-w-2xl px-4 py-10 sm:py-16 space-y-8">
        {/* Top brand */}
        <div className="text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-bold text-amber-200 hover:bg-white/10 transition"
          >
            <span>✨ IZISONG</span>
            <span className="text-white/30">•</span>
            <span>{occ.emoji} {occ.label}</span>
          </Link>
        </div>

        {!opened ? (
          /* Wrapped Gift Box State */
          <div className="rounded-3xl border-2 border-amber-400/50 bg-[#10162F]/95 p-8 sm:p-12 text-center shadow-2xl space-y-6">
            <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-rose-500 to-amber-400 text-[#080C1D] shadow-2xl shadow-amber-400/30 animate-float-slow">
              <Gift className="h-12 w-12" />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-black uppercase tracking-widest text-amber-300">
                Un cadeau musical unique t&apos;attend
              </p>
              <h1 className="text-3xl sm:text-4xl font-black text-white">
                Pour {order.recipientName} {order.recipientAge ? `(${order.recipientAge})` : ""} 🎁
              </h1>
              <p className="text-sm text-slate-300">
                Offert avec amour par <strong className="text-amber-300">{order.senderName}</strong>
              </p>
            </div>

            <button
              type="button"
              onClick={handleOpenGift}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-rose-400 px-8 py-4 text-sm font-black text-[#080C1D] shadow-xl shadow-amber-500/30 hover:scale-[1.02] transition"
            >
              <Sparkles className="h-4 w-4" />
              Ouvrir mon cadeau musical
            </button>
          </div>
        ) : (
          /* Unwrapped Song Experience */
          <div className="space-y-6">
            <div className="rounded-3xl border-2 border-amber-400/50 bg-[#10162F]/95 p-6 sm:p-8 shadow-2xl space-y-6">
              <div className="text-center space-y-2">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-3 py-1 text-xs font-bold text-rose-300">
                  <Heart className="h-3.5 w-3.5 fill-current" />
                  De la part de {order.senderName}
                </div>
                <h1 className="text-2xl sm:text-3xl font-black text-white">
                  {order.songTitle}
                </h1>
                <p className="text-xs text-amber-200/90">
                  Chanson unique composée spécialement pour {order.recipientName}
                  {order.recipientAge ? ` · ${order.recipientAge}` : ""}
                </p>
              </div>

              {/* Audio Player or Live Generating State */}
              {verifying || order.status === "generating" ? (
                <div className="rounded-2xl border border-amber-400/35 bg-[#080C1D] p-6 text-center space-y-3">
                  <Loader2 className="mx-auto h-8 w-8 animate-spin text-amber-400" />
                  <p className="text-sm font-bold text-white">
                    🎹 Notre studio IA enregistre la voix et la musique pour {order.recipientName}…
                  </p>
                  <p className="text-xs text-slate-400">
                    Cela prend environ 45 à 60 secondes. Garde cette page ouverte !
                  </p>
                </div>
              ) : order.audioUrl ? (
                <div className="rounded-2xl border border-amber-400/40 bg-[#080C1D] p-5 space-y-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                    <Music className="h-4 w-4" />
                    <span>Écoutez votre chanson studio complète</span>
                  </div>
                  <audio controls src={order.audioUrl} className="w-full" />
                  <div className="flex flex-wrap gap-2.5">
                    <a
                      href={order.audioUrl}
                      download={`${order.slug}.mp3`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-black text-[#080C1D] hover:bg-amber-300 transition"
                    >
                      <Download className="h-4 w-4" />
                      Télécharger le MP3
                    </a>
                    <a
                      href={waShareHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 py-2.5 text-xs font-black text-[#05110D] hover:brightness-105 transition"
                    >
                      <MessageCircle className="h-4 w-4" />
                      Envoyer sur WhatsApp
                    </a>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-amber-400/30 bg-[#080C1D] p-5 text-center space-y-3">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-amber-400/15 text-amber-300">
                    <Volume2 className="h-5 w-5" />
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {statusNote ||
                      (order.id.startsWith("demo-")
                        ? "Ceci est un aperçu interactif de la page cadeau ! Dès qu'une chanson est commandée, le lecteur MP3 chanté en studio apparaît exactement ici."
                        : order.errorMessage
                        ? `Génération en cours de reprise : ${order.errorMessage}`
                        : "Ta chanson est prête à être enregistrée en studio dès validation du paiement.")}
                  </p>
                  <button
                    type="button"
                    onClick={playMagicalChime}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-400/10 px-4 py-2 text-xs font-bold text-amber-200 hover:bg-amber-400/20 transition"
                  >
                    ✨ Rejouer la mélodie boîte à musique
                  </button>
                </div>
              )}

              {/* Lyrics Display */}
              <div className="rounded-2xl border border-white/10 bg-[#080C1D]/90 p-5 space-y-3">
                <p className="text-[11px] font-black uppercase tracking-widest text-amber-300">
                  Paroles officielles de la chanson
                </p>
                <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed text-slate-200">
                  {order.lyrics}
                </pre>
              </div>

              {/* Share bar */}
              <div className="flex flex-wrap gap-2.5">
                <a
                  href={waShareHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-[#25D366]/45 bg-[#25D366]/15 py-2.5 text-xs font-bold text-[#4ADE80] hover:bg-[#25D366]/25 transition"
                >
                  <MessageCircle className="h-4 w-4" />
                  Partager cette carte sur WhatsApp
                </a>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-xs font-bold text-white hover:bg-white/10 transition"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  {copiedLink ? "Lien copié !" : "Copier le lien"}
                </button>
              </div>
            </div>

            {/* Viral Acquisition Footer */}
            <div className="rounded-3xl border border-amber-400/30 bg-gradient-to-r from-amber-400/15 to-rose-500/15 p-6 text-center space-y-3">
              <p className="text-sm font-black text-white">
                🎄 Vous aussi, faites pleurer de joie un proche pour Noël !
              </p>
              <p className="text-xs text-slate-300">
                Créez votre chanson personnalisée en 60 secondes sur IZISONG (paroles 100 % gratuites).
              </p>
              <Link
                href="/#createur"
                className="inline-flex items-center gap-2 rounded-2xl bg-amber-400 px-6 py-3 text-xs font-black text-[#080C1D] hover:bg-amber-300 transition"
              >
                <Sparkles className="h-4 w-4" />
                Créer ma propre chanson magique
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
