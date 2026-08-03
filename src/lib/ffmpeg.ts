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

export const pcmToOgg = (pcm: Buffer) =>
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

export const pcmToSvcPcm = (pcm: Buffer) =>
  convert(pcm, MISTRAL_PCM_INPUT_ARGS, [
    "-f",
    "s16le",
    "-ar",
    "48000",
    "-ac",
    "1",
  ]);

export const mp3ToSvcPcm = (mp3: Buffer) =>
  convert(mp3, [], ["-f", "s16le", "-ar", "48000", "-ac", "1"]);

export const mp3ToOgg = async (mp3: Buffer) =>
  convert(
    mp3,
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

export const convertBuffer = (
  from: "mp3" | "pcm",
  to: "svc-pcm" | "ogg",
  data: Buffer,
) => {
  if (from === "mp3") {
    if (to === "svc-pcm") return mp3ToSvcPcm(data);
    return mp3ToOgg(data);
  }
  if (to === "svc-pcm") return pcmToSvcPcm(data);
  return pcmToOgg(data);
};
