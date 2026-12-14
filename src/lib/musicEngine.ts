import type { SongOrder } from "@/lib/types";

export interface MusicGenerationResult {
  audioUrl: string;
  provider: "fal_minimax_v2" | "elevenlabs_music_v2";
}

export interface FalQueuedJob {
  requestId: string;
  statusUrl: string;
  responseUrl: string;
}

export function getMusicProviderStatus(): {
  configured: boolean;
  provider: "fal_minimax_v2" | "elevenlabs_music_v2" | "none";
} {
  if ((process.env.FAL_KEY || "").trim()) {
    return { configured: true, provider: "fal_minimax_v2" };
  }
  if ((process.env.ELEVENLABS_API_KEY || "").trim()) {
    return { configured: true, provider: "elevenlabs_music_v2" };
  }
  return { configured: false, provider: "none" };
}

/**
 * Soumet un job asynchrone MiniMax Music v2 sur queue.fal.run (réponse en < 1 sec,
 * zéro risque de timeout sur Vercel !).
 */
export async function submitFalMusicJob(order: SongOrder): Promise<FalQueuedJob> {
  const falKey = (process.env.FAL_KEY || "").trim();
  const falModel = (process.env.FAL_MUSIC_MODEL || "fal-ai/minimax-music/v2").trim();
  if (!falKey) {
    throw new Error("FAL_KEY non configurée.");
  }

  const res = await fetch(`https://queue.fal.run/${falModel}`, {
    method: "POST",
    headers: {
      Authorization: `Key ${falKey}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      prompt: order.musicPrompt.slice(0, 1500),
      lyrics_prompt: order.lyrics.slice(0, 2900),
    }),
    signal: AbortSignal.timeout(20000),
  });

  const data = (await res.json().catch(() => ({}))) as {
    request_id?: string;
    status_url?: string;
    response_url?: string;
    detail?: string;
    message?: string;
  };

  if (!res.ok || !data.status_url || !data.response_url) {
    throw new Error(
      `fal.ai Queue (${res.status}): ${data.detail || data.message || "Échec soumission audio."}`
    );
  }

  return {
    requestId: data.request_id || "",
    statusUrl: data.status_url,
    responseUrl: data.response_url,
  };
}

export async function pollFalMusicJob(job: FalQueuedJob): Promise<
  | { state: "pending"; rawStatus: string }
  | { state: "completed"; audioUrl: string }
  | { state: "failed"; error: string }
> {
  const falKey = (process.env.FAL_KEY || "").trim();
  if (!falKey) return { state: "failed", error: "FAL_KEY non configurée." };

  const stRes = await fetch(job.statusUrl, {
    headers: { Authorization: `Key ${falKey}`, Accept: "application/json" },
    signal: AbortSignal.timeout(15000),
  });
  const stJson = (await stRes.json().catch(() => ({}))) as {
    status?: string;
    error?: string;
  };

  const st = String(stJson.status || "IN_PROGRESS").toUpperCase();
  if (st === "COMPLETED") {
    const outRes = await fetch(job.responseUrl, {
      headers: { Authorization: `Key ${falKey}`, Accept: "application/json" },
      signal: AbortSignal.timeout(20000),
    });
    const outJson = (await outRes.json().catch(() => ({}))) as {
      audio?: { url?: string };
      audio_file?: { url?: string };
      data?: { audio?: { url?: string } };
      detail?: string;
    };
    const audioUrl =
      outJson.audio?.url || outJson.audio_file?.url || outJson.data?.audio?.url || "";
    if (!audioUrl) {
      return { state: "failed", error: outJson.detail || "Audio manquant dans la réponse fal.ai." };
    }
    return { state: "completed", audioUrl };
  }
  if (st === "FAILED") {
    return { state: "failed", error: stJson.error || "Échec génération fal.ai." };
  }
  return { state: "pending", rawStatus: st };
}

/**
 * Génère la chanson complète via queue.fal.run (avec polling propre) ou ElevenLabs Music v2.
 */
export async function generateSungTrack(order: SongOrder): Promise<MusicGenerationResult> {
  const falKey = (process.env.FAL_KEY || "").trim();
  if (falKey) {
    const job = await submitFalMusicJob(order);
    // Polling rapide jusqu'à 110 secondes (compatible maxDuration=120 sur Vercel)
    for (let i = 0; i < 26; i++) {
      await new Promise((r) => setTimeout(r, 4000));
      const res = await pollFalMusicJob(job);
      if (res.state === "completed") {
        return { audioUrl: res.audioUrl, provider: "fal_minimax_v2" };
      }
      if (res.state === "failed") {
        throw new Error(res.error);
      }
    }
    throw new Error("Génération studio encore en cours sur fal.ai — recharge la page dans 30s.");
  }

  const elKey = (process.env.ELEVENLABS_API_KEY || "").trim();
  if (elKey) {
    const promptText = `${order.musicPrompt}\n\nSing these exact lyrics:\n${order.lyrics}`;
    const res = await fetch("https://api.elevenlabs.io/v1/music/compose", {
      method: "POST",
      headers: {
        "xi-api-key": elKey,
        "Content-Type": "application/json",
        Accept: "audio/mpeg",
      },
      body: JSON.stringify({
        model_id: "music_v2",
        prompt: promptText.slice(0, 3500),
        music_length_ms: 90000,
        force_instrumental: false,
      }),
      signal: AbortSignal.timeout(120000),
    });

    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      throw new Error(`ElevenLabs Music (${res.status}): ${txt.slice(0, 180)}`);
    }

    const buf = Buffer.from(await res.arrayBuffer());
    const dataUrl = `data:audio/mpeg;base64,${buf.toString("base64")}`;
    return { audioUrl: dataUrl, provider: "elevenlabs_music_v2" };
  }

  throw new Error(
    "Aucune clé d'API musicale vocale configurée (ajoute FAL_KEY sur fal.ai ou ELEVENLABS_API_KEY)."
  );
}
