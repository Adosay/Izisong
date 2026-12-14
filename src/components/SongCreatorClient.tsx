"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Check,
  CreditCard,
  Gift,
  Heart,
  Loader2,
  MessageCircle,
  Music,
  Play,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Wand2,
} from "lucide-react";
import { trackMetaEvent } from "@/lib/metaPixel";
import {
  MUSIC_STYLES,
  OCCASIONS,
  SONG_PACKS,
  type MusicStyle,
  type SongLanguage,
  type SongOccasion,
  type SongOrder,
  type SongPack,
  type VoiceGender,
} from "@/lib/types";

const WHATSAPP_SUPPORT = (
  process.env.NEXT_PUBLIC_WHATSAPP_SUPPORT_NUMBER || "221778771818"
).replace(/\D/g, "");

const COUNTRIES = [
  { code: "SN", flag: "🇸🇳", label: "Sénégal", dial: "+221", placeholder: "77 123 45 67" },
  { code: "CI", flag: "🇨🇮", label: "Côte d'Ivoire", dial: "+225", placeholder: "07 12 34 56 78" },
  { code: "FR", flag: "🇫🇷", label: "France", dial: "+33", placeholder: "6 12 34 56 78" },
  { code: "BE", flag: "🇧🇪", label: "Belgique", dial: "+32", placeholder: "470 12 34 56" },
  { code: "MA", flag: "🇲🇦", label: "Maroc", dial: "+212", placeholder: "6 12 34 56 78" },
  { code: "CA", flag: "🇨🇦", label: "Canada", dial: "+1", placeholder: "514 123 4567" },
  { code: "BJ", flag: "🇧🇯", label: "Bénin", dial: "+229", placeholder: "01 97 12 34 56" },
  { code: "OTHER", flag: "🌍", label: "Autre", dial: "+", placeholder: "+237 6 70 12 34 56" },
] as const;

export function SongCreatorClient({
  initialCountry,
}: {
  initialCountry?: string | null;
}) {
  const [occasion, setOccasion] = useState<SongOccasion>("noel");
  const [recipientName, setRecipientName] = useState("");
  const [recipientAge, setRecipientAge] = useState("");
  const [relationship, setRelationship] = useState("Ma fille / Mon fils");
  const [senderName, setSenderName] = useState("");
  const [personalDetails, setPersonalDetails] = useState("");
  const [musicStyle, setMusicStyle] = useState<MusicStyle>("christmas_magic");
  const [voiceGender, setVoiceGender] = useState<VoiceGender>("female");
  const [language, setLanguage] = useState<SongLanguage>("fr");

  const [generatingLyrics, setGeneratingLyrics] = useState(false);
  const [lyricsError, setLyricsError] = useState<string | null>(null);
  const [draftOrder, setDraftOrder] = useState<SongOrder | null>(null);
  const [editedTitle, setEditedTitle] = useState("");
  const [editedLyrics, setEditedLyrics] = useState("");

  const [selectedPack, setSelectedPack] = useState<SongPack>("single");
  const [country, setCountry] = useState<string>(() => {
    const known = new Set<string>(COUNTRIES.map((c) => c.code));
    const init = (initialCountry || "").toUpperCase();
    return known.has(init) ? init : "SN";
  });
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [checkoutBusy, setCheckoutBusy] = useState<"mobile_money" | "card" | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const activeCountry = COUNTRIES.find((c) => c.code === country) || COUNTRIES[0];

  function fillExample() {
    setOccasion("noel");
    setRecipientName("Maya");
    setRecipientAge("6 ans");
    setRelationship("Ma fille adorée");
    setSenderName("Maman");
    setPersonalDetails(
      "Adore les licornes, dessine des étoiles partout, très gentille avec son grand frère Léo et rêve de voir le Père Noël."
    );
    setMusicStyle("christmas_magic");
    setVoiceGender("female");
    setLanguage("fr");
  }

  async function handleGenerateLyrics(e: React.FormEvent) {
    e.preventDefault();
    setLyricsError(null);
    setCheckoutError(null);
    setGeneratingLyrics(true);
    try {
      const res = await fetch("/api/lyrics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          occasion,
          recipientName,
          recipientAge,
          relationship,
          senderName: senderName || "Ta famille",
          personalDetails,
          musicStyle,
          voiceGender,
          language,
        }),
      });
      const data = (await res.json()) as { order?: SongOrder; error?: string };
      if (!res.ok || !data.order) {
        setLyricsError(data.error || "Impossible de créer les paroles.");
        return;
      }
      setDraftOrder(data.order);
      setEditedTitle(data.order.songTitle);
      setEditedLyrics(data.order.lyrics);
      trackMetaEvent("ViewContent", {
        content_name: data.order.songTitle || "IZISONG Paroles",
        content_category: occasion,
        content_type: "product",
        value: SONG_PACKS[selectedPack].priceEur,
        currency: "EUR",
      });
      setTimeout(() => {
        document.getElementById("lyrics-preview")?.scrollIntoView({ behavior: "smooth" });
      }, 100);
    } catch {
      setLyricsError("Erreur réseau. Réessaie dans un instant.");
    } finally {
      setGeneratingLyrics(false);
    }
  }

  async function handleCheckout(method: "mobile_money" | "card") {
    if (!draftOrder) return;
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 7) {
      setCheckoutError(
        `Indique ton vrai numéro de téléphone (${activeCountry.dial} ${activeCountry.placeholder}) pour recevoir ta chanson.`
      );
      return;
    }
    setCheckoutError(null);
    setCheckoutBusy(method);
    trackMetaEvent("InitiateCheckout", {
      content_name: SONG_PACKS[selectedPack].name,
      content_ids: [selectedPack],
      content_type: "product",
      num_items: selectedPack === "pack3" ? 3 : 1,
      value: SONG_PACKS[selectedPack].priceEur,
      currency: "EUR",
    });
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: draftOrder.id,
          pack: selectedPack,
          method,
          customerPhone: phone.trim(),
          customerEmail: email.trim() || undefined,
          customerCountry: country === "OTHER" ? undefined : country,
          editedTitle,
          editedLyrics,
        }),
      });
      const data = (await res.json()) as { checkoutUrl?: string; error?: string };
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
        return;
      }
      setCheckoutError(
        data.error ||
          "Paiement auto indisponible — clique sur WhatsApp Express ci-dessous pour recevoir ta chanson en 2 min !"
      );
    } catch {
      setCheckoutError("Erreur réseau. Réessaie ou clique sur WhatsApp Express.");
    } finally {
      setCheckoutBusy(null);
    }
  }

  const packInfo = SONG_PACKS[selectedPack];
  const waExpressHref = draftOrder
    ? `https://wa.me/${WHATSAPP_SUPPORT}?text=${encodeURIComponent(
        `Bonjour IZISONG 🎄🎵 ! Je souhaite recevoir la chanson chantée "${editedTitle || draftOrder.songTitle}" pour ${draftOrder.recipientName} (${packInfo.name} — ${packInfo.priceXof.toLocaleString("fr-FR")} FCFA / ${packInfo.priceEur} €). Référence : ${draftOrder.id}`
      )}`
    : `https://wa.me/${WHATSAPP_SUPPORT}`;

  return (
    <div className="min-h-screen bg-[#080C1D] text-slate-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#080C1D]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-rose-500 font-black text-[#080C1D] text-sm shadow-lg shadow-rose-500/20">
              IS
            </span>
            <div className="leading-tight">
              <span className="block text-base font-black tracking-tight text-white">
                IZI<span className="text-amber-400">SONG</span>
              </span>
              <span className="block text-[10px] font-bold uppercase tracking-widest text-amber-300/80">
                Noël &amp; Émotions IA
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <Link
              href="/gift/noel-magique-maya"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-400/10 px-3.5 py-2 text-xs font-bold text-amber-200 hover:bg-amber-400/20 transition"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Voir un exemple cadeau
            </Link>
            <a
              href="#createur"
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-amber-400 to-amber-300 px-4 py-2 text-xs font-black text-[#080C1D] hover:brightness-105 transition"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Créer ma chanson
            </a>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-white/10">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(245,196,81,0.18),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(225,29,72,0.16),transparent_50%)]" />
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
          <div className="mx-auto max-w-3xl text-center space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-400/10 px-4 py-1.5 text-xs font-bold text-amber-200">
              <span>🎄 Spécial Noël &amp; Vœux 2027</span>
              <span className="text-white/40">•</span>
              <span>Livré en 60 secondes</span>
            </div>

            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-[1.08]">
              Transformez son prénom et vos vœux en une{" "}
              <span className="bg-gradient-to-r from-amber-300 via-amber-400 to-rose-400 bg-clip-text text-transparent">
                vraie chanson magique
              </span>
              .
            </h1>

            <p className="mx-auto max-w-2xl text-sm sm:text-base text-slate-300 leading-relaxed">
              Imaginez les yeux de votre enfant, de votre maman ou de votre moitié en entendant{" "}
              <strong className="text-white">son prénom, son âge et vos souvenirs</strong> chantés dans
              une vraie chanson studio — prête à offrir en 1 clic sur WhatsApp.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <a
                href="#createur"
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-400 px-6 py-3.5 text-sm font-black text-[#080C1D] shadow-xl shadow-rose-500/25 hover:brightness-105 transition"
              >
                <Wand2 className="h-4 w-4" />
                Composer les paroles gratuitement
              </a>
              <Link
                href="/gift/noel-magique-maya"
                className="inline-flex items-center gap-2 rounded-2xl border border-white/15 bg-white/5 px-5 py-3.5 text-sm font-bold text-white hover:bg-white/10 transition"
              >
                <Gift className="h-4 w-4 text-amber-300" />
                Déballer la démo « Maya, 6 ans »
              </Link>
            </div>

            {/* Live Real Sung Audio Demo right in the Hero! */}
            <div className="mx-auto max-w-xl rounded-2xl border border-amber-400/40 bg-[#10162F]/90 p-4 text-left space-y-2.5 shadow-xl shadow-black/30">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300">
                    <Music className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-xs font-black text-white">
                      🎧 Écoutez une vraie chanson créée par IZISONG
                    </p>
                    <p className="text-[11px] text-amber-200/80">
                      « Les Étoiles de Noël de Maya (6 ans) » — chantée 100 % par IA
                    </p>
                  </div>
                </div>
                <Link
                  href="/gift/noel-magique-maya"
                  className="shrink-0 text-[11px] font-bold text-amber-300 underline hover:text-white"
                >
                  Ouvrir la carte →
                </Link>
              </div>
              <audio controls src="/demo-maya-noel.mp3" className="w-full h-10" />
            </div>

            <div className="grid grid-cols-3 gap-3 pt-4 max-w-xl mx-auto text-center">
              <div className="rounded-2xl border border-white/10 bg-[#10162F]/80 p-3">
                <p className="text-lg font-black text-amber-300">100 % Gratuit</p>
                <p className="text-[11px] text-slate-400">Aperçu paroles en 3s</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#10162F]/80 p-3">
                <p className="text-lg font-black text-white">3 000 FCFA</p>
                <p className="text-[11px] text-slate-400">4,99 € · MP3 + Cadeau</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#10162F]/80 p-3">
                <p className="text-lg font-black text-rose-400">60 sec</p>
                <p className="text-[11px] text-slate-400">Prêt sur WhatsApp</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Creator Studio */}
      <section id="createur" className="mx-auto max-w-5xl px-4 py-12 sm:px-6 space-y-8">
        <div className="rounded-3xl border border-amber-400/30 bg-[#10162F] p-5 sm:p-8 shadow-2xl shadow-black/40 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div>
              <p className="text-[11px] font-black uppercase tracking-widest text-amber-400">
                Étape 1 · 100 % Gratuit et sans inscription
              </p>
              <h2 className="text-xl sm:text-2xl font-black text-white">
                Créez les paroles personnalisées de votre chanson
              </h2>
            </div>
            <button
              type="button"
              onClick={fillExample}
              className="rounded-xl border border-amber-400/35 bg-amber-400/10 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-400/20 transition"
            >
              ✨ Remplir l&apos;exemple « Maya, 6 ans »
            </button>
          </div>

          <form onSubmit={handleGenerateLyrics} className="space-y-6">
            {/* Occasion */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-300">
                1. Pour quelle occasion ?
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {OCCASIONS.map((o) => {
                  const active = occasion === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => setOccasion(o.id)}
                      className={`rounded-2xl border p-3 text-left transition ${
                        active
                          ? "border-amber-400 bg-amber-400/15 text-white shadow-lg shadow-amber-500/10"
                          : "border-white/10 bg-[#0A0F24] text-slate-300 hover:border-white/25"
                      }`}
                    >
                      <span className="text-xl block">{o.emoji}</span>
                      <span className="mt-1 block text-xs font-black">{o.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Recipient info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-200">
                  Prénom du destinataire <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={recipientName}
                  onChange={(e) => setRecipientName(e.target.value)}
                  placeholder="Ex : Maya, Aminata, Léo…"
                  className="w-full rounded-xl border border-white/15 bg-[#080C1D] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-200">Âge (optionnel)</label>
                <input
                  type="text"
                  value={recipientAge}
                  onChange={(e) => setRecipientAge(e.target.value)}
                  placeholder="Ex : 6 ans, 30 ans…"
                  className="w-full rounded-xl border border-white/15 bg-[#080C1D] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-200">Qui est-ce pour vous ?</label>
                <input
                  type="text"
                  value={relationship}
                  onChange={(e) => setRelationship(e.target.value)}
                  placeholder="Ex : Ma fille, Ma maman…"
                  className="w-full rounded-xl border border-white/15 bg-[#080C1D] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-200">
                  De la part de <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  placeholder="Ex : Maman, Papa, Tonton…"
                  className="w-full rounded-xl border border-white/15 bg-[#080C1D] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            {/* Personal Details */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-200">
                2. Racontez 2 ou 3 détails qui vont lui faire chaud au cœur{" "}
                <span className="text-rose-400">*</span>
              </label>
              <textarea
                rows={3}
                required
                value={personalDetails}
                onChange={(e) => setPersonalDetails(e.target.value)}
                placeholder="Ex : Elle adore les licornes, elle fait de super dessins, elle est très gentille avec son petit frère, je lui souhaite un Noël merveilleux plein de santé et de joie…"
                className="w-full rounded-2xl border border-white/15 bg-[#080C1D] px-4 py-3 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            {/* Music style */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-300">
                3. Choisissez le style musical
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {MUSIC_STYLES.map((st) => {
                  const active = musicStyle === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setMusicStyle(st.id)}
                      className={`rounded-2xl border p-3 text-left transition ${
                        active
                          ? "border-amber-400 bg-amber-400/15 text-white"
                          : "border-white/10 bg-[#0A0F24] text-slate-300 hover:border-white/25"
                      }`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-lg">{st.emoji}</span>
                        <span className="text-xs font-black">{st.label}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400">{st.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Voice & Language */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">Voix du chanteur</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setVoiceGender("female")}
                    className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                      voiceGender === "female"
                        ? "border-amber-400 bg-amber-400/15 text-amber-200"
                        : "border-white/10 bg-[#080C1D] text-slate-400"
                    }`}
                  >
                    🎤 Voix Féminine douce
                  </button>
                  <button
                    type="button"
                    onClick={() => setVoiceGender("male")}
                    className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                      voiceGender === "male"
                        ? "border-amber-400 bg-amber-400/15 text-amber-200"
                        : "border-white/10 bg-[#080C1D] text-slate-400"
                    }`}
                  >
                    🎙️ Voix Masculine chaude
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-300">Langue de la chanson</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setLanguage("fr")}
                    className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                      language === "fr"
                        ? "border-amber-400 bg-amber-400/15 text-amber-200"
                        : "border-white/10 bg-[#080C1D] text-slate-400"
                    }`}
                  >
                    🇫🇷 Français
                  </button>
                  <button
                    type="button"
                    onClick={() => setLanguage("en")}
                    className={`rounded-xl border py-2.5 text-xs font-bold transition ${
                      language === "en"
                        ? "border-amber-400 bg-amber-400/15 text-amber-200"
                        : "border-white/10 bg-[#080C1D] text-slate-400"
                    }`}
                  >
                    🇬🇧 English
                  </button>
                </div>
              </div>
            </div>

            {lyricsError && (
              <div className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
                ⚠️ {lyricsError}
              </div>
            )}

            <button
              type="submit"
              disabled={generatingLyrics}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-amber-300 to-rose-400 py-4 text-sm font-black text-[#080C1D] shadow-xl shadow-amber-500/20 hover:brightness-105 transition disabled:opacity-60"
            >
              {generatingLyrics ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Écriture de votre chanson magique en cours…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Créer les paroles magiques (100 % Gratuit)
                </>
              )}
            </button>
          </form>
        </div>

        {/* Step 2: Lyrics Preview + Instant Unlock Checkout */}
        {draftOrder && (
          <div
            id="lyrics-preview"
            className="rounded-3xl border-2 border-amber-400/60 bg-gradient-to-b from-[#161B3B] to-[#0D122A] p-5 sm:p-8 shadow-2xl space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1 text-[11px] font-black text-amber-300">
                  <Music className="h-3.5 w-3.5" />
                  Étape 2 · Vos paroles uniques sont prêtes !
                </span>
                <h3 className="mt-2 text-xl sm:text-2xl font-black text-white">
                  {editedTitle}
                </h3>
              </div>
              <span className="text-xs text-slate-400">
                Vous pouvez retoucher un mot avant de lancer le chant studio ✏️
              </span>
            </div>

            <div className="space-y-3">
              <input
                type="text"
                value={editedTitle}
                onChange={(e) => setEditedTitle(e.target.value)}
                className="w-full rounded-xl border border-white/15 bg-[#080C1D] px-4 py-2.5 text-sm font-bold text-amber-300 focus:border-amber-400 focus:outline-none"
              />
              <textarea
                rows={11}
                value={editedLyrics}
                onChange={(e) => setEditedLyrics(e.target.value)}
                className="w-full rounded-2xl border border-white/15 bg-[#080C1D] p-4 font-sans text-sm leading-relaxed text-slate-100 focus:border-amber-400 focus:outline-none"
              />
            </div>

            {/* Pack Selection */}
            <div className="space-y-4 border-t border-white/10 pt-6">
              <div className="text-center space-y-1">
                <p className="text-xs font-black uppercase tracking-widest text-rose-400">
                  Étape 3 · Transformez ces paroles en vraie chanson chantée
                </p>
                <h4 className="text-lg sm:text-xl font-black text-white">
                  Choisissez votre formule &amp; recevez votre chanson en 60 secondes
                </h4>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(["single", "pack3"] as const).map((pid) => {
                  const p = SONG_PACKS[pid];
                  const active = selectedPack === pid;
                  return (
                    <button
                      key={pid}
                      type="button"
                      onClick={() => setSelectedPack(pid)}
                      className={`relative rounded-2xl border p-5 text-left transition space-y-3 ${
                        active
                          ? "border-amber-400 bg-amber-400/10 ring-1 ring-amber-400/40"
                          : "border-white/10 bg-[#0A0F24] hover:border-white/25"
                      }`}
                    >
                      {p.badge && (
                        <span className="absolute -top-2.5 right-4 rounded-full bg-rose-500 px-3 py-0.5 text-[10px] font-black uppercase text-white">
                          {p.badge}
                        </span>
                      )}
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-base font-black text-white">{p.name}</span>
                        <div className="text-right">
                          <span className="text-xl font-black text-amber-300">
                            {p.priceXof.toLocaleString("fr-FR")} FCFA
                          </span>
                          <span className="block text-[11px] text-slate-400">
                            ≈ {p.priceEur.toFixed(2).replace(".", ",")} €
                          </span>
                        </div>
                      </div>
                      <ul className="space-y-1.5 text-xs text-slate-300">
                        {p.features.map((f) => (
                          <li key={f} className="flex items-start gap-2">
                            <Check className="h-3.5 w-3.5 text-amber-400 shrink-0 mt-0.5" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </button>
                  );
                })}
              </div>

              {/* Country + Real Phone + Email */}
              <div className="rounded-2xl border border-white/10 bg-[#080C1D] p-4 space-y-3.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-bold text-slate-300 mr-1">Pays :</span>
                  {COUNTRIES.map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => setCountry(c.code)}
                      className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                        country === c.code
                          ? "border-amber-400 bg-amber-400/15 text-amber-200"
                          : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-white"
                      }`}
                    >
                      {c.flag} {c.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-200">
                      Votre numéro WhatsApp / Mobile Money <span className="text-rose-400">*</span>
                    </label>
                    <div className="flex items-center gap-1.5">
                      <span className="rounded-xl border border-white/15 bg-[#10162F] px-2.5 py-2 text-xs font-bold text-amber-300">
                        {activeCountry.dial}
                      </span>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder={activeCountry.placeholder}
                        className="flex-1 rounded-xl border border-white/15 bg-[#10162F] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-200">
                      Votre email (pour le reçu &amp; lien MP3)
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="exemple@gmail.com"
                      className="w-full rounded-xl border border-white/15 bg-[#10162F] px-3 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {checkoutError && (
                <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
                  ⚠️ {checkoutError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  disabled={checkoutBusy !== null}
                  onClick={() => void handleCheckout("mobile_money")}
                  className="flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-300 py-3.5 text-sm font-black text-[#080C1D] hover:brightness-105 transition disabled:opacity-50"
                >
                  <Smartphone className="h-4 w-4" />
                  {checkoutBusy === "mobile_money"
                    ? "Redirection sécurisée…"
                    : `Wave / Orange Money (${packInfo.priceXof.toLocaleString("fr-FR")} F)`}
                </button>

                <button
                  type="button"
                  disabled={checkoutBusy !== null}
                  onClick={() => void handleCheckout("card")}
                  className="flex items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/10 py-3.5 text-sm font-black text-white hover:bg-white/15 transition disabled:opacity-50"
                >
                  <CreditCard className="h-4 w-4 text-amber-300" />
                  {checkoutBusy === "card"
                    ? "Redirection sécurisée…"
                    : `Carte bancaire (${packInfo.priceEur.toFixed(2).replace(".", ",")} €)`}
                </button>
              </div>

              <a
                href={waExpressHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#25D366]/45 bg-[#25D366]/10 py-3 text-xs font-bold text-[#4ADE80] hover:bg-[#25D366]/20 transition"
              >
                <MessageCircle className="h-4 w-4" />
                Commande Express WhatsApp (Wave / OM en 2 minutes)
              </a>

              <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
                <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
                Paiement 100 % sécurisé via Chariow (boutique Adosay) · Livraison studio immédiate 24h/24
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Why people cry tears of joy */}
      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 border-t border-white/10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            {
              icon: Heart,
              title: "Une émotion inoubliable",
              desc: "Rien ne vaut la surprise d'un enfant ou d'un parent qui entend son propre prénom et ses souvenirs chantés dans une vraie chanson.",
            },
            {
              icon: Music,
              title: "Vraie qualité studio IA",
              desc: "Voix chantée réaliste + vrais instruments (clochettes de Noël, piano, guitare, Afrobeat, pop) téléchargeable en MP3 HD.",
            },
            {
              icon: Gift,
              title: "Page Cadeau à déballer sur WhatsApp",
              desc: "Vous recevez un lien magique avec un paquet cadeau animé à ouvrir sur téléphone, même à des milliers de kilomètres.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-3xl border border-white/10 bg-[#10162F]/80 p-6 space-y-3"
              >
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-black text-white">{item.title}</h3>
                <p className="text-xs leading-relaxed text-slate-300">{item.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      <footer className="border-t border-white/10 py-8 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} IZISONG — Offrez de l&apos;émotion en musique 🎄🎵 ·{" "}
        <Link href="/admin" className="hover:text-slate-300">
          Espace Admin
        </Link>
      </footer>
    </div>
  );
}
