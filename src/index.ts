import { getMinecraftSkinBase64 } from "./lib/extract-skin";
import { convertBuffer, mp3ToOgg } from "./lib/ffmpeg";
import { TTS } from "./lib/providers";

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
  port: Bun.env.PORT || 3000,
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
          const res = await TTS(text, req.headers.toJSON());

          const [ogg, svcPcm] = await Promise.all([
            convertBuffer(res.type, "ogg", res.data),
            convertBuffer(res.type, "svc-pcm", res.data),
          ]);

          const audio_data = ogg.toString("base64");
          const pcm_data = svcPcm.toString("base64");

          cache.set(text, { audio_data, pcm_data, timestamp: Date.now() });
          clearOldCache();

          return Response.json({ audio_data, pcm_data }, { status: 200 });
        } catch (error) {
          console.error("Error generating audio:", error);
          return Response.json(
            {
              error:
                error instanceof Error
                  ? error.message
                  : "Failed to generate audio",
            },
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
        const mp3Buffer = await Buffer.from(audio_data, "base64");
        const ogg = await mp3ToOgg(mp3Buffer);
        const oggBase64 = ogg.toString("base64");
        return Response.json({ audio_data: oggBase64 }, { status: 200 });
      },
    },
    "/health": {
      GET: () => Response.json({ status: "ok" }, { status: 200 }),
    },
  },
});

console.log(`Server is running on ${server.url}`);
