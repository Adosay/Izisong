import type { Metadata } from "next";
import { MetaPixel } from "@/components/MetaPixel";
import { getCanonicalSiteUrl } from "@/lib/types";
import "./globals.css";

const SITE_URL = getCanonicalSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "IZISONG — Offrez une Chanson Magique Personnalisée pour Noël & vos Proches",
    template: "%s | IZISONG",
  },
  description:
    "Transformez un prénom, un âge et vos souvenirs en une vraie chanson studio chantée par IA en 60 secondes. Le cadeau de Noël, Vœux 2027 et Anniversaire le plus émouvant à partager sur WhatsApp.",
  keywords: [
    "IZISONG",
    "chanson personnalisée Noël",
    "chanson IA prénom enfant",
    "cadeau Noël émotionnel",
    "chanson anniversaire personnalisée",
    "chanson vœux 2027",
    "cadeau original WhatsApp",
  ],
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: SITE_URL,
    siteName: "IZISONG",
    title: "IZISONG — Transformez un prénom et vos vœux en vraie chanson magique 🎄🎵",
    description:
      "Tapez son prénom, son âge et 2 souvenirs : notre studio IA compose et chante sa chanson unique en 60 secondes. Paroles gratuites immédiatement !",
  },
  twitter: {
    card: "summary_large_image",
    title: "IZISONG — Chanson Magique Personnalisée par IA 🎄🎵",
    description:
      "Faites pleurer de joie un enfant ou un proche à Noël avec sa propre chanson personnalisée.",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="fr">
      <body className="min-h-screen antialiased selection:bg-amber-400/30 selection:text-amber-100">
        <MetaPixel />
        {children}
      </body>
    </html>
  );
}
