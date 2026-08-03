import type { TTSProvider } from ".";

const API_KEY = Bun.env.TTS_API_KEY;

export const Mistral: TTSProvider = async (text, options = {}) => {
  const response = await fetch(`https://api.mistral.ai/v1/audio/speech`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      input: text,
      model: options.model || "voxtral-mini-tts-2603",
      response_format: "pcm",
      voice_id: options["voice-id"] || "gb_oliver_angry",
    }),
  });

  if (!response.ok || response.status !== 200) {
    const error = await response.json();
    const errorText =
      typeof (error as { error: string }).error === "string"
        ? (error as { error: string }).error
        : "Unknown error";
    throw new Error(errorText);
  }

  const data = (await response.json()) as { audio_data: string };

  if (!data || data.audio_data) {
    throw new Error("No Resualt found");
  }

  const buffer = Buffer.from(data.audio_data, "base64");

  return {
    type: "pcm",
    data: buffer,
  };
};
