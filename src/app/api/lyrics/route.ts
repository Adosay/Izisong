import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { generatePersonalizedLyrics } from "@/lib/lyricsEngine";
import { saveOrder } from "@/lib/store";
import {
  SONG_PACKS,
  type MusicStyle,
  type SongLanguage,
  type SongOccasion,
  type SongOrder,
  type VoiceGender,
} from "@/lib/types";

export const dynamic = "force-dynamic";

function slugifyName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as {
    occasion?: SongOccasion;
    recipientName?: string;
    recipientAge?: string;
    relationship?: string;
    senderName?: string;
    personalDetails?: string;
    musicStyle?: MusicStyle;
    voiceGender?: VoiceGender;
    language?: SongLanguage;
  };

  const recipientName = (body.recipientName || "").trim().slice(0, 60);
  const senderName = (body.senderName || "").trim().slice(0, 60) || "Ta famille";
  const personalDetails = (body.personalDetails || "").trim().slice(0, 600);

  if (recipientName.length < 2) {
    return NextResponse.json(
      { error: "Indique le prénom de la personne à qui tu offres cette chanson." },
      { status: 400 }
    );
  }
  if (personalDetails.length < 6) {
    return NextResponse.json(
      { error: "Ajoute au moins 1 ou 2 détails personnels pour rendre la chanson vraiment magique !" },
      { status: 400 }
    );
  }

  const occasion: SongOccasion = body.occasion || "noel";
  const musicStyle: MusicStyle = body.musicStyle || "christmas_magic";
  const voiceGender: VoiceGender = body.voiceGender === "male" ? "male" : "female";
  const language: SongLanguage = body.language === "en" ? "en" : "fr";

  const generated = await generatePersonalizedLyrics({
    occasion,
    recipientName,
    recipientAge: (body.recipientAge || "").trim().slice(0, 30),
    relationship: (body.relationship || "").trim().slice(0, 50),
    senderName,
    personalDetails,
    musicStyle,
    voiceGender,
    language,
  });

  const id = `song_${crypto.randomBytes(6).toString("hex")}`;
  const shortCode = crypto.randomBytes(3).toString("hex");
  const slug = `${slugifyName(recipientName) || "cadeau"}-${shortCode}`;
  const now = new Date().toISOString();

  const order: SongOrder = {
    id,
    slug,
    status: "draft",
    pack: "single",
    occasion,
    recipientName,
    recipientAge: (body.recipientAge || "").trim().slice(0, 30),
    relationship: (body.relationship || "").trim().slice(0, 50),
    senderName,
    personalDetails,
    musicStyle,
    voiceGender,
    language,
    songTitle: generated.songTitle,
    lyrics: generated.lyrics,
    musicPrompt: generated.musicPrompt,
    amountXof: SONG_PACKS.single.priceXof,
    amountEur: SONG_PACKS.single.priceEur,
    viewsCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  await saveOrder(order);

  return NextResponse.json({
    order,
    mode: generated.mode,
  });
}
