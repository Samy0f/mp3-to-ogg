export async function getMinecraftSkinBase64(
  username: string,
): Promise<{ data: string; slim: boolean } | null> {
  const profileRes = await fetch(
    `https://api.mojang.com/users/profiles/minecraft/${encodeURIComponent(username)}`,
  );

  if (!profileRes.ok) {
    return null;
  }

  const { id } = (await profileRes.json()) as { id: string };

  const sessionRes = await fetch(
    `https://sessionserver.mojang.com/session/minecraft/profile/${id}`,
  );

  if (!sessionRes.ok) {
    return null;
  }

  const session = (await sessionRes.json()) as {
    properties: { name: string; value: string }[];
  };

  const textures = session.properties.find((p) => p.name === "textures");
  if (!textures) {
    return null;
  }

  const decoded = JSON.parse(
    Buffer.from(textures.value, "base64").toString("utf8"),
  ) as {
    textures: {
      SKIN?: {
        url: string;
        metadata?: {
          model: "slim";
        };
      };
    };
  };

  const skinUrl = decoded.textures.SKIN?.url;
  if (!skinUrl) {
    return null;
  }

  const skinRes = await fetch(skinUrl);

  if (!skinRes.ok) {
    return null;
  }

  const buffer = Buffer.from(await skinRes.arrayBuffer());

  return {
    data: `data:image/png;base64,${buffer.toString("base64")}`,
    slim: decoded.textures.SKIN?.metadata?.model === "slim",
  };
}
