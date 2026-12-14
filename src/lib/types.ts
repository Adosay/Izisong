export type SongOccasion =
  | "noel"
  | "nouvel_an"
  | "anniversaire"
  | "amour"
  | "famille";

export type MusicStyle =
  | "christmas_magic"
  | "pop_joy"
  | "lullaby_soft"
  | "afrobeat_festive"
  | "acoustic_guitar"
  | "rnb_emotion";

export type VoiceGender = "female" | "male";
export type SongLanguage = "fr" | "en";
export type SongPack = "single" | "pack3";
export type OrderStatus =
  | "draft"
  | "pending_payment"
  | "paid"
  | "generating"
  | "ready"
  | "failed";

export interface SongOrder {
  id: string;
  slug: string;
  status: OrderStatus;
  pack: SongPack;
  occasion: SongOccasion;
  recipientName: string;
  recipientAge: string;
  relationship: string;
  senderName: string;
  personalDetails: string;
  musicStyle: MusicStyle;
  voiceGender: VoiceGender;
  language: SongLanguage;
  songTitle: string;
  lyrics: string;
  musicPrompt: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  customerCountry?: string | null;
  paymentProvider?: string | null;
  paymentRef?: string | null;
  amountXof: number;
  amountEur: number;
  audioUrl?: string | null;
  audioProvider?: string | null;
  errorMessage?: string | null;
  viewsCount: number;
  paidAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export const SONG_PACKS: Record<
  SongPack,
  {
    id: SongPack;
    name: string;
    subtitle: string;
    priceXof: number;
    priceEur: number;
    songsIncluded: number;
    badge?: string;
    features: string[];
  }
> = {
  single: {
    id: "single",
    name: "1 Chanson Magique",
    subtitle: "Idéal pour surprendre un proche à Noël",
    priceXof: 3000,
    priceEur: 4.99,
    songsIncluded: 1,
    features: [
      "Vraie chanson studio chantée (voix + instruments HD)",
      "Paroles 100 % personnalisées (prénom, âge, souvenirs)",
      "Fichier MP3 téléchargeable à vie",
      "Page cadeau animée partageable sur WhatsApp en 1 clic",
    ],
  },
  pack3: {
    id: "pack3",
    name: "Pack Famille (3 Chansons)",
    subtitle: "Enfants, parents, couple — le plus choisi",
    priceXof: 6500,
    priceEur: 9.99,
    songsIncluded: 3,
    badge: "Meilleure offre · -30 %",
    features: [
      "3 chansons studio personnalisées complètes",
      "Valable pour Noël, Vœux 2027 & Anniversaires",
      "3 fichiers MP3 HD + 3 pages cadeaux animées",
      "Priorité génération studio + support WhatsApp VIP",
    ],
  },
};

export const OCCASIONS: {
  id: SongOccasion;
  emoji: string;
  label: string;
  tagline: string;
}[] = [
  { id: "noel", emoji: "🎄", label: "Noël Magique", tagline: "Vœux féeriques sous le sapin" },
  { id: "nouvel_an", emoji: "🥂", label: "Vœux 2027", tagline: "Bonne année pleine de lumière" },
  { id: "anniversaire", emoji: "🎂", label: "Anniversaire", tagline: "Un refrain inoubliable" },
  { id: "amour", emoji: "❤️", label: "Amour / Couple", tagline: "Déclaration tendre & unique" },
  { id: "famille", emoji: "💐", label: "Maman / Famille", tagline: "Merci du fond du cœur" },
];

export const MUSIC_STYLES: {
  id: MusicStyle;
  emoji: string;
  label: string;
  desc: string;
  promptHint: string;
}[] = [
  {
    id: "christmas_magic",
    emoji: "✨",
    label: "Magie de Noël",
    desc: "Clochettes, piano doux & orchestre chaleureux",
    promptHint:
      "Warm magical Christmas orchestral pop ballad, gentle sleigh bells, sparkling piano, soft strings, cozy festive glow, emotional heartfelt vocals, 92 BPM, studio mastered",
  },
  {
    id: "pop_joy",
    emoji: "🎉",
    label: "Pop Joyeuse",
    desc: "Rythme entraînant & refrain lumineux",
    promptHint:
      "Uplifting joyful modern French pop, bright acoustic guitar, clap percussion, catchy sing-along chorus, radiant smiling vocals, 114 BPM, crisp radio studio mix",
  },
  {
    id: "lullaby_soft",
    emoji: "🌙",
    label: "Berceuse Enfant",
    desc: "Douce, féerique et tendre pour les petits",
    promptHint:
      "Gentle magical children lullaby, music box celesta, warm harp, soft acoustic guitar, tender soothing loving vocals, 78 BPM, dreamy Disney-style warmth",
  },
  {
    id: "afrobeat_festive",
    emoji: "🥁",
    label: "Afrobeat Festif",
    desc: "Chaleureux, dansant & plein de joie",
    promptHint:
      "Warm joyful melodic Afrobeat celebration, smooth log drums, sunny guitar riffs, uplifting festive groove, soulful heartfelt vocals, 106 BPM, clean studio production",
  },
  {
    id: "acoustic_guitar",
    emoji: "🎸",
    label: "Acoustique Émotion",
    desc: "Guitare-voix intime qui donne des frissons",
    promptHint:
      "Intimate emotional acoustic pop ballad, fingerpicked warm guitar, subtle cello swelling in chorus, tender expressive close-mic vocals, 84 BPM, studio quality",
  },
  {
    id: "rnb_emotion",
    emoji: "💫",
    label: "R&B / Soul Doux",
    desc: "Velouté, romantique et moderne",
    promptHint:
      "Smooth romantic modern R&B soul ballad, warm Rhodes electric piano, soft mellow beat, silky emotional vocals with lush harmonies, 88 BPM, hi-fi studio mix",
  },
];

export const SITE_URL_DEFAULT = "https://www.izisong.com";

export function getCanonicalSiteUrl(): string {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL || "").trim();
  if (configured && !configured.includes("localhost")) {
    return configured.replace(/\/+$/, "");
  }
  return SITE_URL_DEFAULT;
}
