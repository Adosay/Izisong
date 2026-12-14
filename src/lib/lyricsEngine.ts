import {
  MUSIC_STYLES,
  OCCASIONS,
  type MusicStyle,
  type SongLanguage,
  type SongOccasion,
  type VoiceGender,
} from "@/lib/types";

export interface LyricsInput {
  occasion: SongOccasion;
  recipientName: string;
  recipientAge: string;
  relationship: string;
  senderName: string;
  personalDetails: string;
  musicStyle: MusicStyle;
  voiceGender: VoiceGender;
  language: SongLanguage;
}

export interface GeneratedLyrics {
  songTitle: string;
  lyrics: string;
  musicPrompt: string;
  mode: "gemini" | "template";
}

function buildMusicPrompt(input: LyricsInput): string {
  const styleDef =
    MUSIC_STYLES.find((s) => s.id === input.musicStyle) || MUSIC_STYLES[0];
  const voiceTag =
    input.voiceGender === "male"
      ? "warm expressive male lead vocals"
      : "tender radiant female lead vocals";
  const langTag = input.language === "en" ? "English lyrics" : "clear natural French lyrics";
  return `${styleDef.promptHint}, ${voiceTag}, ${langTag}, heartfelt personal dedication`;
}

function buildFallbackLyrics(input: LyricsInput): GeneratedLyrics {
  const name = input.recipientName.trim() || "Mon Cœur";
  const sender = input.senderName.trim() || "Ta famille";
  const agePart = input.recipientAge.trim() ? `, ${input.recipientAge.trim()} de pure lumière` : "";
  const detailSnippet = input.personalDetails.trim()
    ? input.personalDetails.trim().slice(0, 120)
    : "ton sourire qui illumine chaque journée";
  const occ = OCCASIONS.find((o) => o.id === input.occasion) || OCCASIONS[0];

  if (input.language === "en") {
    const title =
      input.occasion === "noel"
        ? `Christmas Magic for ${name}`
        : `A Special Song for ${name}`;
    return {
      songTitle: title,
      lyrics: `[Verse 1]
Tonight the stars are shining bright and clear,
Celebrating someone we hold so dear.
Dear ${name}${input.recipientAge ? `, ${input.recipientAge} of wonder and grace` : ""},
You bring pure sunshine into every place.

[Chorus]
${input.occasion === "noel" ? `Merry Christmas, wonderful ${name}!` : `Warmest wishes, wonderful ${name}!`}
Every star tonight is singing out your name.
With all the love from ${sender}'s heart to you,
May every single dream you hold come true.

[Verse 2]
We love the little things that make you shine,
${detailSnippet}.
So keep on laughing, dreaming bold and free,
You are the greatest gift we'll ever see.

[Final Chorus]
${input.occasion === "noel" ? `Merry Christmas, wonderful ${name}!` : `All our love forever, ${name}!`}
Every star tonight is singing out your name.
From ${sender} with a love that never fades,
Forever shining through all coming days.`,
      musicPrompt: buildMusicPrompt(input),
      mode: "template",
    };
  }

  const title =
    input.occasion === "noel"
      ? `Noël Magique pour ${name}`
      : input.occasion === "nouvel_an"
      ? `Mille Vœux 2027 pour ${name}`
      : input.occasion === "anniversaire"
      ? `Joyeux Anniversaire ${name}`
      : `Pour Toi, ${name}`;

  const chorusHook =
    input.occasion === "noel"
      ? `Joyeux Noël, merveilleux cœur de ${name} !`
      : input.occasion === "nouvel_an"
      ? `Bonne année, mille étoiles pour ${name} !`
      : input.occasion === "anniversaire"
      ? `Joyeux anniversaire, rayonnante étoile ${name} !`
      : `Cette chanson bat rien que pour toi, ${name} !`;

  return {
    songTitle: title,
    lyrics: `[Couplet 1]
Ce soir les étoiles s'allument dans le ciel,
Pour célébrer quelqu'un d'exceptionnel.
Cher ${name}${agePart},
Tu fais briller la vie comme une belle histoire.

[Refrain]
${chorusHook}
Mille vœux de bonheur s'envolent vers toi !
De la part de ${sender}, avec tout notre amour,
Que la magie t'entoure aujourd'hui et toujours.

[Couplet 2]
On garde en mémoire chaque précieux instant,
${detailSnippet}.
Pour ${occ.label.toLowerCase()}, écoute bien ce refrain,
Tu es un vrai trésor sur notre chemin.

[Refrain final]
${chorusHook}
Mille vœux de bonheur s'envolent vers toi !
Signé ${sender}, du plus profond du cœur,
Que ta route soit remplie de joie et de douceur.`,
    musicPrompt: buildMusicPrompt(input),
    mode: "template",
  };
}

export async function generatePersonalizedLyrics(
  input: LyricsInput
): Promise<GeneratedLyrics> {
  const apiKey = (process.env.GEMINI_API_KEY || process.env.LLM_API_KEY || "").trim();
  const model = (process.env.GEMINI_MODEL || process.env.LLM_MODEL || "gemini-flash-lite-latest").trim();
  const musicPrompt = buildMusicPrompt(input);

  if (!apiKey) {
    return buildFallbackLyrics(input);
  }

  const occ = OCCASIONS.find((o) => o.id === input.occasion) || OCCASIONS[0];
  const styleDef =
    MUSIC_STYLES.find((s) => s.id === input.musicStyle) || MUSIC_STYLES[0];
  const langLabel = input.language === "en" ? "English" : "French";

  const prompt = `You are a world-class songwriter specializing in emotional, radio-ready personalized gift songs (like Songfinch).
Write a deeply moving, joyful, rhyming song in ${langLabel} for this real person:
- Occasion: ${occ.label} (${occ.tagline})
- Recipient first name: ${input.recipientName}
- Recipient age: ${input.recipientAge || "not specified"}
- Relationship: ${input.relationship || "loved one"}
- From (sender): ${input.senderName}
- Personal memories / details to weave naturally into the lyrics: ${input.personalDetails}
- Musical style: ${styleDef.label} (${styleDef.desc})

STRICT RULES:
1. Mention the recipient's name "${input.recipientName}" naturally in the chorus and verses.
2. Weave in their age (if given) and personal details vividly so the listener feels genuine emotion and tears of joy.
3. Keep it singable and rhythmic (~140 to 210 words total, ideal for a 1m30–2m00 AI-sung track).
4. Use clean section headers: [Verse 1], [Chorus], [Verse 2], [Bridge], [Final Chorus] (or [Couplet 1], [Refrain], [Couplet 2], [Pont], [Refrain final] in French).
5. Return ONLY valid JSON with exact keys: {"songTitle":"...","lyrics":"..."} — no markdown code fences.`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.85,
            maxOutputTokens: 700,
            responseMimeType: "application/json",
          },
        }),
        signal: AbortSignal.timeout(18000),
      }
    );

    if (!res.ok) {
      return buildFallbackLyrics(input);
    }

    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const raw = json.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const cleaned = raw.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
    const parsed = JSON.parse(cleaned) as { songTitle?: string; lyrics?: string };

    if (parsed.songTitle && parsed.lyrics && parsed.lyrics.length > 60) {
      return {
        songTitle: parsed.songTitle.trim().slice(0, 90),
        lyrics: parsed.lyrics.trim(),
        musicPrompt,
        mode: "gemini",
      };
    }
  } catch {
    // Graceful fallback
  }

  return buildFallbackLyrics(input);
}
