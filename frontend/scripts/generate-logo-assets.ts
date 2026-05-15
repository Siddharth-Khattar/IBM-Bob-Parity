// ABOUTME: Regenerates favicon, PWA, and in-app logo PNGs from the repo-root source logo.
// ABOUTME: Writes glowing transparent and boxed families into a structured `frontend/public/` tree.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import pngToIco from "png-to-ico";
import sharp from "sharp";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const FRONTEND_ROOT = join(__dirname, "..");
const REPO_ROOT = join(FRONTEND_ROOT, "..");
const SOURCE_LOGO = join(REPO_ROOT, "assets", "logo.png");
const OUT_DIR = join(FRONTEND_ROOT, "public");

const THEME_COLOR = "#f8f7f4";
const MANIFEST_NAME = "Parity";

/** High-quality downscale kernel for raster resizes (see sharp resize docs). */
const RESIZE_KERNEL = sharp.kernel.lanczos3;

/** Outputs this size or larger skip supersampling (already enough pixels for clean edges). */
const SUPERSAMPLE_SKIP_AT_OR_ABOVE = 384;
/** Intermediate canvas size bounds when supersampling small icons. */
const SUPERSAMPLE_INTERMEDIATE_MIN = 320;
const SUPERSAMPLE_INTERMEDIATE_MAX = 720;

/** Balanced corner radius for boxed favicons (fraction of canvas edge length). */
const BOX_CORNER_RATIO = 0.15;
/** Extra alpha gain on blurred glow layers. */
const GLOW_ALPHA_GAIN_WIDE = 1.55;
const GLOW_ALPHA_GAIN_TIGHT = 1.25;

const OUT_PATHS = {
  brandTransparent: join(OUT_DIR, "brand", "transparent"),
  brandBoxed: join(OUT_DIR, "brand", "boxed"),
  faviconTransparent: join(OUT_DIR, "icons", "favicon", "transparent"),
  faviconBoxed: join(OUT_DIR, "icons", "favicon", "boxed"),
  pwaTransparent: join(OUT_DIR, "icons", "pwa", "transparent"),
  pwaBoxed: join(OUT_DIR, "icons", "pwa", "boxed"),
} as const;

type ResizeOptions = {
  /** Fraction of canvas reserved as transparent margin (each side scales with this). */
  paddingRatio: number;
};

type RgbColor = {
  r: number;
  g: number;
  b: number;
};

const pngLossless = { compressionLevel: 6, effort: 10 } as const;

function clampColor(channel: number): number {
  return Math.max(0, Math.min(255, Math.round(channel)));
}

function mixTowardWhite(channel: number, whiteRatio: number): number {
  return clampColor(channel * (1 - whiteRatio) + 255 * whiteRatio);
}

/**
 * Samples visible pixels from the source logo and derives a light blue glow tint
 * anchored in the logo's dominant blue hues.
 */
async function deriveGlowColor(source: Buffer): Promise<RgbColor> {
  const { data, info } = await sharp(source)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const channels = info.channels;

  let totalWeight = 0;
  let accumR = 0;
  let accumG = 0;
  let accumB = 0;
  let brightWeight = 0;
  let brightR = 0;
  let brightG = 0;
  let brightB = 0;

  const sampleStep = Math.max(1, Math.round(Math.min(info.width, info.height) / 600));
  const pixelStride = channels * sampleStep;

  for (let i = 0; i + 3 < data.length; i += pixelStride) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    if (a < 12) {
      continue;
    }

    // Bias toward saturated blue pixels while still sampling cyan gradients.
    const blueScore = Math.max(0, b - r * 0.6) + Math.max(0, b - g * 0.35);
    if (blueScore <= 0) {
      continue;
    }

    const weight = blueScore * (a / 255);
    totalWeight += weight;
    accumR += r * weight;
    accumG += g * weight;
    accumB += b * weight;

    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (luminance >= 72) {
      brightWeight += weight;
      brightR += r * weight;
      brightG += g * weight;
      brightB += b * weight;
    }
  }

  if (totalWeight <= 0) {
    return { r: 96, g: 136, b: 214 };
  }

  const deepR = accumR / totalWeight;
  const deepG = accumG / totalWeight;
  const deepB = accumB / totalWeight;

  const hasBright = brightWeight > 0;
  const highlightR = hasBright ? brightR / brightWeight : deepR;
  const highlightG = hasBright ? brightG / brightWeight : deepG;
  const highlightB = hasBright ? brightB / brightWeight : deepB;

  const blendedR = deepR * 0.58 + highlightR * 0.42;
  const blendedG = deepG * 0.58 + highlightG * 0.42;
  const blendedB = deepB * 0.58 + highlightB * 0.42;

  return {
    r: mixTowardWhite(blendedR, 0.17),
    g: mixTowardWhite(blendedG, 0.13),
    b: mixTowardWhite(blendedB, 0.09),
  };
}

function roundedWhiteSvg(size: number): string {
  const rx = Math.max(2, Math.round(size * BOX_CORNER_RATIO));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${rx}" ry="${rx}" fill="#ffffff"/></svg>`;
}

async function renderRoundedWhiteBackground(size: number): Promise<Buffer> {
  return sharp(Buffer.from(roundedWhiteSvg(size), "utf8"))
    .png(pngLossless)
    .toBuffer();
}

/**
 * Renders the logo into an exact `canvasSize` square with transparent padding.
 * Uses Lanczos3 on the primary resize from the source artwork.
 */
async function renderBaseTransparentPngCore(
  source: Buffer,
  canvasSize: number,
  options: ResizeOptions,
): Promise<Buffer> {
  const { paddingRatio } = options;
  const margin = Math.max(0, Math.round((canvasSize * paddingRatio) / 2));
  const inner = Math.max(1, canvasSize - margin * 2);

  return sharp(source)
    .resize(inner, inner, {
      fit: "contain",
      kernel: RESIZE_KERNEL,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .extend({
      top: margin,
      bottom: margin,
      left: margin,
      right: margin,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png(pngLossless)
    .toBuffer();
}

async function colorizeAlphaMask(
  alphaMask: Buffer,
  size: number,
  color: RgbColor,
  gain: number,
): Promise<Buffer> {
  const boostedAlpha = await sharp(alphaMask).linear(gain).toBuffer();
  return sharp({
    create: {
      width: size,
      height: size,
      channels: 3,
      background: color,
    },
  })
    .joinChannel(boostedAlpha)
    .png(pngLossless)
    .toBuffer();
}

/**
 * Adds a soft light-blue glow around the transparent logo while preserving alpha output.
 */
async function renderGlowingTransparentPngCore(
  source: Buffer,
  canvasSize: number,
  options: ResizeOptions,
  glowColor: RgbColor,
): Promise<Buffer> {
  const logo = await renderBaseTransparentPngCore(source, canvasSize, options);
  const alphaMask = await sharp(logo).extractChannel("alpha").toBuffer();

  const [glowWideAlpha, glowTightAlpha] = await Promise.all([
    sharp(alphaMask)
      .blur(Math.max(0.9, canvasSize * 0.065))
      .toBuffer(),
    sharp(alphaMask)
      .blur(Math.max(0.6, canvasSize * 0.032))
      .toBuffer(),
  ]);

  const [glowWide, glowTight] = await Promise.all([
    colorizeAlphaMask(glowWideAlpha, canvasSize, glowColor, GLOW_ALPHA_GAIN_WIDE),
    colorizeAlphaMask(glowTightAlpha, canvasSize, glowColor, GLOW_ALPHA_GAIN_TIGHT),
  ]);

  return sharp({
    create: {
      width: canvasSize,
      height: canvasSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([
      { input: glowWide, blend: "over" },
      { input: glowTight, blend: "over" },
      { input: logo, blend: "over" },
    ])
    .png(pngLossless)
    .toBuffer();
}

/**
 * White rounded square background with the glowing logo composited on top.
 */
async function renderBoxedPngCore(
  source: Buffer,
  canvasSize: number,
  options: ResizeOptions,
  glowColor: RgbColor,
): Promise<Buffer> {
  const [background, glowingLogo] = await Promise.all([
    renderRoundedWhiteBackground(canvasSize),
    renderGlowingTransparentPngCore(source, canvasSize, options, glowColor),
  ]);

  return sharp(background)
    .composite([{ input: glowingLogo, blend: "over" }])
    .png(pngLossless)
    .toBuffer();
}

/**
 * For small outputs, rasterize at a larger square first then downscale for cleaner edges.
 */
async function supersampleFromCore(
  renderCore: (canvasSize: number) => Promise<Buffer>,
  size: number,
): Promise<Buffer> {
  if (size >= SUPERSAMPLE_SKIP_AT_OR_ABOVE) {
    return renderCore(size);
  }

  const intermediate = Math.min(
    SUPERSAMPLE_INTERMEDIATE_MAX,
    Math.max(SUPERSAMPLE_INTERMEDIATE_MIN, size * 4),
  );
  if (intermediate <= size + 4) {
    return renderCore(size);
  }

  const big = await renderCore(intermediate);
  return sharp(big)
    .resize(size, size, {
      fit: "fill",
      kernel: RESIZE_KERNEL,
    })
    .png(pngLossless)
    .toBuffer();
}

async function renderTransparentPng(
  source: Buffer,
  size: number,
  options: ResizeOptions,
  glowColor: RgbColor,
): Promise<Buffer> {
  return supersampleFromCore(
    (canvasSize) => renderGlowingTransparentPngCore(source, canvasSize, options, glowColor),
    size,
  );
}

async function renderBoxedPng(
  source: Buffer,
  size: number,
  options: ResizeOptions,
  glowColor: RgbColor,
): Promise<Buffer> {
  return supersampleFromCore(
    (canvasSize) => renderBoxedPngCore(source, canvasSize, options, glowColor),
    size,
  );
}

async function writeWebManifest(): Promise<void> {
  const manifest = {
    name: MANIFEST_NAME,
    short_name: MANIFEST_NAME,
    description: "Parity web application",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: THEME_COLOR,
    theme_color: THEME_COLOR,
    icons: [
      {
        src: "/icons/pwa/transparent/android-chrome-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/pwa/transparent/android-chrome-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/pwa/transparent/android-chrome-512x512-maskable.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  } as const;

  await writeFile(
    join(OUT_DIR, "site.webmanifest"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8",
  );
}

async function main(): Promise<void> {
  await mkdir(OUT_DIR, { recursive: true });
  await Promise.all(
    Object.values(OUT_PATHS).map((directoryPath) => mkdir(directoryPath, { recursive: true })),
  );

  const source = await readFile(SOURCE_LOGO);
  const glowColor = await deriveGlowColor(source);

  const favicon16 = await renderTransparentPng(source, 16, { paddingRatio: 0.18 }, glowColor);
  const favicon32 = await renderTransparentPng(source, 32, { paddingRatio: 0.16 }, glowColor);
  const favicon48 = await renderTransparentPng(source, 48, { paddingRatio: 0.14 }, glowColor);

  const transparentFavicon16Path = join(OUT_PATHS.faviconTransparent, "favicon-16x16.png");
  const transparentFavicon32Path = join(OUT_PATHS.faviconTransparent, "favicon-32x32.png");
  const transparentFavicon48Path = join(OUT_PATHS.faviconTransparent, "favicon-48x48.png");

  await writeFile(transparentFavicon16Path, favicon16);
  await writeFile(transparentFavicon32Path, favicon32);
  await writeFile(transparentFavicon48Path, favicon48);

  const icoBuffer = await pngToIco([
    transparentFavicon16Path,
    transparentFavicon32Path,
    transparentFavicon48Path,
  ]);
  await writeFile(join(OUT_PATHS.faviconTransparent, "favicon.ico"), icoBuffer);

  const faviconBoxed16 = await renderBoxedPng(source, 16, { paddingRatio: 0.18 }, glowColor);
  const faviconBoxed32 = await renderBoxedPng(source, 32, { paddingRatio: 0.16 }, glowColor);
  const faviconBoxed48 = await renderBoxedPng(source, 48, { paddingRatio: 0.14 }, glowColor);

  const boxedFavicon16Path = join(OUT_PATHS.faviconBoxed, "favicon-16x16.png");
  const boxedFavicon32Path = join(OUT_PATHS.faviconBoxed, "favicon-32x32.png");
  const boxedFavicon48Path = join(OUT_PATHS.faviconBoxed, "favicon-48x48.png");

  await writeFile(boxedFavicon16Path, faviconBoxed16);
  await writeFile(boxedFavicon32Path, faviconBoxed32);
  await writeFile(boxedFavicon48Path, faviconBoxed48);

  const icoBoxedBuffer = await pngToIco([
    boxedFavicon16Path,
    boxedFavicon32Path,
    boxedFavicon48Path,
  ]);
  await writeFile(join(OUT_PATHS.faviconBoxed, "favicon.ico"), icoBoxedBuffer);

  const appleTouch = await renderTransparentPng(source, 180, { paddingRatio: 0.12 }, glowColor);
  await writeFile(join(OUT_PATHS.pwaTransparent, "apple-touch-icon.png"), appleTouch);

  const appleTouchBoxed = await renderBoxedPng(source, 180, { paddingRatio: 0.12 }, glowColor);
  await writeFile(join(OUT_PATHS.pwaBoxed, "apple-touch-icon.png"), appleTouchBoxed);

  const android192 = await renderTransparentPng(source, 192, { paddingRatio: 0.12 }, glowColor);
  const android512 = await renderTransparentPng(source, 512, { paddingRatio: 0.12 }, glowColor);
  const android512Maskable = await renderTransparentPng(
    source,
    512,
    { paddingRatio: 0.26 },
    glowColor,
  );

  await writeFile(join(OUT_PATHS.pwaTransparent, "android-chrome-192x192.png"), android192);
  await writeFile(join(OUT_PATHS.pwaTransparent, "android-chrome-512x512.png"), android512);
  await writeFile(
    join(OUT_PATHS.pwaTransparent, "android-chrome-512x512-maskable.png"),
    android512Maskable,
  );

  const android192Boxed = await renderBoxedPng(source, 192, { paddingRatio: 0.12 }, glowColor);
  const android512Boxed = await renderBoxedPng(source, 512, { paddingRatio: 0.12 }, glowColor);
  const android512MaskableBoxed = await renderBoxedPng(
    source,
    512,
    { paddingRatio: 0.26 },
    glowColor,
  );

  await writeFile(join(OUT_PATHS.pwaBoxed, "android-chrome-192x192.png"), android192Boxed);
  await writeFile(join(OUT_PATHS.pwaBoxed, "android-chrome-512x512.png"), android512Boxed);
  await writeFile(
    join(OUT_PATHS.pwaBoxed, "android-chrome-512x512-maskable.png"),
    android512MaskableBoxed,
  );

  const logoMark64 = await renderTransparentPng(source, 64, { paddingRatio: 0.1 }, glowColor);
  const logoMark128 = await renderTransparentPng(source, 128, { paddingRatio: 0.1 }, glowColor);
  const logoMark256 = await renderTransparentPng(source, 256, { paddingRatio: 0.1 }, glowColor);

  await writeFile(join(OUT_PATHS.brandTransparent, "logo-mark-64.png"), logoMark64);
  await writeFile(join(OUT_PATHS.brandTransparent, "logo-mark-128.png"), logoMark128);
  await writeFile(join(OUT_PATHS.brandTransparent, "logo-mark-256.png"), logoMark256);

  const logoMark64Boxed = await renderBoxedPng(source, 64, { paddingRatio: 0.1 }, glowColor);
  const logoMark128Boxed = await renderBoxedPng(source, 128, { paddingRatio: 0.1 }, glowColor);
  const logoMark256Boxed = await renderBoxedPng(source, 256, { paddingRatio: 0.1 }, glowColor);

  await writeFile(join(OUT_PATHS.brandBoxed, "logo-mark-64.png"), logoMark64Boxed);
  await writeFile(join(OUT_PATHS.brandBoxed, "logo-mark-128.png"), logoMark128Boxed);
  await writeFile(join(OUT_PATHS.brandBoxed, "logo-mark-256.png"), logoMark256Boxed);

  await writeWebManifest();

  // Clean previous flat-file outputs now replaced by structured directories.
  await Promise.all(
    [
      "favicon.ico",
      "favicon-16x16.png",
      "favicon-32x32.png",
      "favicon-48x48.png",
      "favicon-boxed.ico",
      "favicon-boxed-16x16.png",
      "favicon-boxed-32x32.png",
      "favicon-boxed-48x48.png",
      "apple-touch-icon.png",
      "apple-touch-icon-boxed.png",
      "android-chrome-192x192.png",
      "android-chrome-512x512.png",
      "android-chrome-512x512-maskable.png",
      "android-chrome-192x192-boxed.png",
      "android-chrome-512x512-boxed.png",
      "android-chrome-512x512-maskable-boxed.png",
      "logo-mark-64.png",
      "logo-mark-128.png",
      "logo-mark-256.png",
      "logo-mark-64-boxed.png",
      "logo-mark-128-boxed.png",
      "logo-mark-256-boxed.png",
    ].map((legacyFile) => rm(join(OUT_DIR, legacyFile), { force: true })),
  );

  console.log(
    `Wrote glowing transparent + boxed logo assets to ${OUT_DIR} from ${SOURCE_LOGO} (glow rgb: ${glowColor.r},${glowColor.g},${glowColor.b})`,
  );
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
