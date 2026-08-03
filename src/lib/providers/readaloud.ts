import type { TTSProvider } from ".";

function convertText(text: string) {
  const t = {
    "!": "%21",
    "'": "%27",
    "(": "%28",
    ")": "%29",
    "~": "%7E",
    "%20": "+",
    "%00": "\0",
  };
  return encodeURIComponent(text).replace(/[!'()~]|%20|%00/g, function (r) {
    return t[r as keyof typeof t];
  });
}

export const Readaloud: TTSProvider = async (text, options = {}) => {
  const response = await fetch(
    `https://app.readaloud.net/api/v2/synth?text=${convertText(text)}&voice=edge:en-US-AvaMultilingualNeural&preload=1`,
  );

  if (!response.ok || response.status !== 200) {
    const error = await response.json();
    const errorText =
      typeof (error as { error: string }).error === "string"
        ? (error as { error: string }).error
        : "Unknown error";
    throw new Error(errorText);
  }

  const data = (await response.json()) as { data?: { audioUrl: string } };

  if (!data || !data.data || !data.data.audioUrl) {
    console.error("No Result found", data);
    throw new Error("No Resualt found");
  }

  const audioUrl = data.data.audioUrl;

  let buffer: Buffer;

  if (audioUrl.startsWith("data:")) {
    const parts = audioUrl.split(",");
    const base64 = parts[1] || "";
    buffer = Buffer.from(base64, "base64");
  } else {
    const audioResp = await fetch(audioUrl);
    if (!audioResp.ok) {
      throw new Error(`Failed to fetch audio: ${audioResp.status}`);
    }
    const arrayBuffer = await audioResp.arrayBuffer();
    buffer = Buffer.from(arrayBuffer);
  }

  return {
    type: "mp3",
    data: buffer,
  };
};
