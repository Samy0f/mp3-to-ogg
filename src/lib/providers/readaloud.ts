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

  if (!data || !data.data || data.data.audioUrl) {
    throw new Error("No Resualt found");
  }

  const buffer = Buffer.from(data.data.audioUrl, "base64");

  return {
    type: "mp3",
    data: buffer,
  };
};
