// Renderiza ícones e splash a partir de identity/assets/logo.svg + cores de brand.json.
// Se o projeto fornecer PNGs próprios em identity/assets/ (mesmos nomes), eles têm prioridade.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { IDENTITY_DIR, ROOT } from "../load.mjs";
import { writeGenerated } from "../write.mjs";

/** Pasta lida pelo @capacitor/assets (gerada, fora do git). */
export const GENERATED_ASSETS_DIR = join(IDENTITY_DIR, "assets", "generated");

const ICON = 1024;
const SPLASH = 2732;

async function glyph(size) {
  return sharp(readFileSync(join(IDENTITY_DIR, "assets", "logo.svg")), { density: 600 })
    .resize(size, size, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
}

function canvas(size, background) {
  return sharp({ create: { width: size, height: size, channels: 4, background } });
}

/** Bloco arredondado na cor primária com o símbolo no centro (usado na splash). */
async function tile(size, primary, radius) {
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" fill="${primary}"/></svg>`,
  );
  const inner = await glyph(Math.round(size * 0.62));
  const offset = Math.round((size - size * 0.62) / 2);
  return sharp(mask).composite([{ input: inner, top: offset, left: offset }]).png().toBuffer();
}

async function render(name, build) {
  const custom = join(IDENTITY_DIR, "assets", name);
  const buffer = existsSync(custom) ? readFileSync(custom) : await build();
  return writeGenerated(join(GENERATED_ASSETS_DIR, name), buffer);
}

export async function renderAssets({ brand }) {
  const { primary } = brand.colors;
  const centered = async (size, background, glyphRatio) => {
    const g = await glyph(Math.round(size * glyphRatio));
    const offset = Math.round((size - size * glyphRatio) / 2);
    return canvas(size, background).composite([{ input: g, top: offset, left: offset }]).png().toBuffer();
  };
  const splash = async (background) => {
    const t = await tile(560, primary, 128);
    const offset = Math.round((SPLASH - 560) / 2);
    return canvas(SPLASH, background).composite([{ input: t, top: offset, left: offset }]).png().toBuffer();
  };

  const written = [
    // Ícone completo (iOS e legado Android): sem transparência, exigência da App Store.
    await render("icon-only.png", () => centered(ICON, primary, 0.6)),
    // Ícone adaptativo Android: símbolo dentro da zona segura (~66%).
    await render("icon-foreground.png", () => centered(ICON, { r: 0, g: 0, b: 0, alpha: 0 }, 0.42)),
    await render("icon-background.png", () => canvas(ICON, primary).png().toBuffer()),
    await render("splash.png", () => splash(brand.splashBackground.light)),
    await render("splash-dark.png", () => splash(brand.splashBackground.dark)),
  ];

  // Ícones da versão web.
  const iconOnly = readFileSync(join(GENERATED_ASSETS_DIR, "icon-only.png"));
  const shellPublic = join(ROOT, "apps", "shell", "public", "brand");
  written.push(
    writeGenerated(join(shellPublic, "icon-512.png"), await sharp(iconOnly).resize(512, 512).png().toBuffer()),
    writeGenerated(join(shellPublic, "apple-touch-icon.png"), await sharp(iconOnly).resize(180, 180).png().toBuffer()),
    writeGenerated(join(shellPublic, "favicon-32.png"), await sharp(iconOnly).resize(32, 32).png().toBuffer()),
  );
  return written;
}
