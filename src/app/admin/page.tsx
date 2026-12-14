"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  Music,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import type { SongOrder } from "@/lib/types";

export default function AdminOrdersPage() {
  const [secret, setSecret] = useState("");
  const [authed, setAuthed] = useState(false);
  const [orders, setOrders] = useState<SongOrder[]>([]);
  const [musicStatus, setMusicStatus] = useState<{ configured: boolean; provider: string } | null>(
    null
  );
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function loadOrders(adminKey = secret) {
    setErr(null);
    const res = await fetch("/api/admin/orders", {
      headers: { "x-admin-secret": adminKey },
      cache: "no-store",
    });
    const data = (await res.json()) as {
      orders?: SongOrder[];
      music?: { configured: boolean; provider: string };
      error?: string;
    };
    if (!res.ok) {
      setErr(data.error || "Accès refusé.");
      setAuthed(false);
      return;
    }
    setAuthed(true);
    setOrders(data.orders || []);
    setMusicStatus(data.music || null);
  }

  async function unlockAndGenerate(orderId: string) {
    setBusyId(orderId);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-secret": secret,
        },
        body: JSON.stringify({ orderId, action: "unlock_and_generate" }),
      });
      const data = (await res.json()) as { order?: SongOrder; warning?: string; error?: string };
      if (data.error) setErr(data.error);
      else if (data.warning) setMsg(data.warning);
      else setMsg("Chanson débloquée et générée en studio avec succès ✅");
      await loadOrders();
    } catch {
      setErr("Erreur réseau.");
    } finally {
      setBusyId(null);
    }
  }

  const paidOrders = orders.filter((o) =>
    ["paid", "generating", "ready"].includes(o.status) && !o.id.startsWith("demo-")
  );
  const totalXof = paidOrders.reduce((sum, o) => sum + (o.amountXof || 0), 0);

  return (
    <div className="min-h-screen bg-[#080C1D] text-slate-100 p-4 sm:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black text-white">
              Admin <span className="text-amber-400">IZISONG</span>
            </h1>
            <p className="text-xs text-slate-400">
              Suivi des commandes, revenus &amp; génération studio en 1 clic
            </p>
          </div>
          <Link
            href="/"
            className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-bold text-white hover:bg-white/10"
          >
            ← Retour au site
          </Link>
        </div>

        {!authed ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void loadOrders();
            }}
            className="mx-auto max-w-md rounded-3xl border border-white/10 bg-[#10162F] p-6 space-y-4"
          >
            <div className="flex items-center gap-2 text-amber-300 font-bold text-sm">
              <Lock className="h-4 w-4" />
              Connexion Admin IZISONG
            </div>
            <input
              type="password"
              value={secret}
              onChange={(e) => setSecret(e.target.value)}
              placeholder="Clé ADMIN_SECRET (défaut: izisong-admin-2026)"
              className="w-full rounded-xl border border-white/15 bg-[#080C1D] px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
            {err && <p className="text-xs text-rose-400">⚠️ {err}</p>}
            <button
              type="submit"
              className="w-full rounded-xl bg-amber-400 py-2.5 text-sm font-black text-[#080C1D]"
            >
              Ouvrir le tableau de bord
            </button>
          </form>
        ) : (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl border border-white/10 bg-[#10162F] p-4">
                <p className="text-[11px] text-slate-400">Commandes totales</p>
                <p className="text-2xl font-black text-white">{orders.length}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#10162F] p-4">
                <p className="text-[11px] text-slate-400">Commandes payées</p>
                <p className="text-2xl font-black text-emerald-400">{paidOrders.length}</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#10162F] p-4">
                <p className="text-[11px] text-slate-400">Revenu total</p>
                <p className="text-2xl font-black text-amber-300">
                  {totalXof.toLocaleString("fr-FR")} F
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-[#10162F] p-4">
                <p className="text-[11px] text-slate-400">Moteur Vocal IA</p>
                <p className="text-sm font-black mt-1 text-white">
                  {musicStatus?.configured ? `✅ ${musicStatus.provider}` : "⚠️ Clé FAL_KEY manquante"}
                </p>
              </div>
            </div>

            {msg && (
              <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-200">
                {msg}
              </div>
            )}
            {err && (
              <div className="rounded-xl border border-rose-400/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
                ⚠️ {err}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void loadOrders()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-white/10"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Actualiser
              </button>
            </div>

            <div className="space-y-3">
              {orders.map((o) => (
                <div
                  key={o.id}
                  className="rounded-2xl border border-white/10 bg-[#10162F] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-black text-white">{o.songTitle}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${
                          o.status === "ready"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : o.status === "paid" || o.status === "generating"
                            ? "bg-amber-400/20 text-amber-300"
                            : "bg-white/10 text-slate-300"
                        }`}
                      >
                        {o.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">
                      Pour <strong>{o.recipientName}</strong> ({o.recipientAge || "âge n/c"}) · De{" "}
                      <strong>{o.senderName}</strong> · {o.amountXof.toLocaleString("fr-FR")} F
                    </p>
                    <p className="text-[11px] text-slate-400">
                      ID: {o.id} · Tel: {o.customerPhone || "—"} · Email: {o.customerEmail || "—"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/gift/${o.slug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-bold text-white hover:bg-white/10"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Carte cadeau
                    </Link>

                    {!o.id.startsWith("demo-") && (
                      <button
                        type="button"
                        disabled={busyId === o.id}
                        onClick={() => void unlockAndGenerate(o.id)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-black text-[#080C1D] hover:bg-amber-300 disabled:opacity-50"
                      >
                        {busyId === o.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : o.status === "ready" ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <Sparkles className="h-3.5 w-3.5" />
                        )}
                        {o.status === "ready" ? "Régénérer studio" : "Débloquer & Générer"}
                      </button>
                    )}

                    {o.audioUrl && (
                      <a
                        href={o.audioUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/20 px-3 py-2 text-xs font-bold text-emerald-300"
                      >
                        <Music className="h-3.5 w-3.5" />
                        MP3
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
