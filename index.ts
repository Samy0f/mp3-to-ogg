import { getMinecraftSkinBase64 } from "./extract-skin";

const API_KEY = Bun.env.TTS_API_KEY;

const MISTRAL_PCM_INPUT_ARGS = ["-f", "f32le", "-ar", "24000", "-ac", "1"];

async function convert(
  input: Buffer,
  inputArgs: string[],
  outputArgs: string[],
) {
  const proc = Bun.spawn(
    [
      "ffmpeg",
      "-hide_banner",
      "-loglevel",
      "error",
      ...inputArgs,
      "-i",
      "pipe:0",
      ...outputArgs,
      "pipe:1",
    ],
    {
      stdin: "pipe",
      stdout: "pipe",
      stderr: "pipe",
    },
  );

  await proc.stdin.write(input);
  await proc.stdin.end();

  const [output, stderr] = await Promise.all([
    new Response(proc.stdout).arrayBuffer(),
    new Response(proc.stderr).text(),
  ]);

  const exitCode = await proc.exited;

  if (exitCode !== 0) {
    throw new Error(stderr);
  }

  return Buffer.from(output);
}

const toOgg = (pcm: Buffer) =>
  convert(pcm, MISTRAL_PCM_INPUT_ARGS, [
    "-c:a",
    "libvorbis",
    "-q:a",
    "6",
    "-ac",
    "1",
    "-map_metadata",
    "-1",
    "-f",
    "ogg",
  ]);

const toSvcPcm = (pcm: Buffer) =>
  convert(pcm, MISTRAL_PCM_INPUT_ARGS, [
    "-f",
    "s16le",
    "-ar",
    "48000",
    "-ac",
    "1",
  ]);

const mp3Base64ToOggBase64 = async (base64: string) => {
  const ogg = await convert(
    Buffer.from(base64, "base64"),
    [],
    [
      "-c:a",
      "libvorbis",
      "-q:a",
      "6",
      "-ac",
      "1",
      "-map_metadata",
      "-1",
      "-f",
      "ogg",
    ],
  );
  return ogg.toString("base64");
};

type CacheEntry = { audio_data: string; pcm_data: string; timestamp: number };

const cache = new Map<string, CacheEntry>();

const clearOldCache = () => {
  const now = Date.now();
  cache.forEach((value, key) => {
    if (value.timestamp < now - 1000 * 60 * 5) {
      // 5 minutes
      cache.delete(key);
    }
  });
};

const server = Bun.serve({
  port: 3000,
  routes: {
    "/": {
      GET: () => Response.json({ status: "ok" }, { status: 200 }),
    },
    "/tts": {
      POST: async (req) => {
        const text = await req.text();

        if (!text) {
          return Response.json({ error: "Text is required" }, { status: 400 });
        }

        const cached = cache.get(text);
        if (cached) {
          return Response.json(
            { audio_data: cached.audio_data, pcm_data: cached.pcm_data },
            { status: 200 },
          );
        }

        try {
          const response = await fetch(
            `https://api.mistral.ai/v1/audio/speech`,
            {
              method: "POST",
              headers: {
                Authorization: `Bearer ${API_KEY}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                input: text,
                model: "voxtral-mini-tts-2603",
                response_format: "pcm",
                voice_id: "gb_oliver_angry",
              }),
            },
          );

          if (!response.ok || response.status !== 200) {
            const error = await response.json();
            return Response.json(
              {
                error:
                  typeof (error as { error: string }).error === "string"
                    ? (error as { error: string }).error
                    : "Unknown error",
              },
              { status: response.status },
            );
          }

          const data = (await response.json()) as { audio_data: string };
          const mistralPcm = Buffer.from(data.audio_data, "base64");

          const [ogg, svcPcm] = await Promise.all([
            toOgg(mistralPcm),
            toSvcPcm(mistralPcm),
          ]);

          const audio_data = ogg.toString("base64");
          const pcm_data = svcPcm.toString("base64");

          cache.set(text, { audio_data, pcm_data, timestamp: Date.now() });
          clearOldCache();

          return Response.json({ audio_data, pcm_data }, { status: 200 });
        } catch (error) {
          return Response.json(
            { error: "Failed to generate audio" },
            { status: 500 },
          );
        }
      },
    },
    "/steal-skin": {
      POST: async (req) => {
        const username = await req.text();

        if (!username) {
          return Response.json(
            { error: "Username is required" },
            { status: 400 },
          );
        }

        try {
          const data = await getMinecraftSkinBase64(username);

          if (data) {
            return Response.json(data, { status: 200 });
          }

          return Response.json(
            { error: "Failed to extract skin" },
            { status: 500 },
          );
        } catch (error) {
          return Response.json(
            { error: "Failed to extract skin" },
            { status: 500 },
          );
        }
      },
    },
    "/mp3-to-ogg": {
      POST: async (req) => {
        const audio_data = await req.text();
        const oggBase64 = await mp3Base64ToOggBase64(audio_data);
        return Response.json({ audio_data: oggBase64 }, { status: 200 });
      },
    },
    "/health": {
      GET: () => Response.json({ status: "ok" }, { status: 200 }),
    },
  },
});

console.log(`Server is running on ${server.url}`);
