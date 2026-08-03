import { Mistral } from "./mistral";
import { Readaloud } from "./readaloud";

export type TTSProvider = (
  text: string,
  options: Record<string, string>,
) => Promise<{
  type: "mp3" | "pcm";
  data: Buffer;
}>;

export type TTSProviderNames = "mistral" | "readaloud";

const providers: Record<TTSProviderNames, TTSProvider> = {
  mistral: Mistral,
  readaloud: Readaloud,
};

const DEFUALT_MODEL: TTSProviderNames = "readaloud";

export const TTS = async (
  text: string,
  options: Record<string, string> = {},
) => {
  const provider =
    providers[(options.provider as TTSProviderNames) || DEFUALT_MODEL];

  if (!provider) throw new Error("Provider Not Found!");

  return provider(text, options);
};
