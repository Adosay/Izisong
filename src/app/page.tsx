import { headers } from "next/headers";
import { SongCreatorClient } from "@/components/SongCreatorClient";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const hdrs = await headers();
  const initialCountry = (hdrs.get("x-vercel-ip-country") || "").trim().toUpperCase() || null;

  return <SongCreatorClient initialCountry={initialCountry} />;
}
