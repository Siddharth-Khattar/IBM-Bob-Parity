// ABOUTME: Builds absolute URLs for files served from Vite `public/` using `import.meta.env.BASE_URL`.
// ABOUTME: Required when the app is hosted under a non-root path so `/lottie/...` resolves correctly.

/**
 * @param pathFromPublicRoot Path relative to `public/` without a leading slash (for example `lottie/file.json`).
 */
export function publicAssetUrl(pathFromPublicRoot: string): string {
  const trimmed = pathFromPublicRoot.replace(/^\/+/, "");
  const base = import.meta.env.BASE_URL;

  if (!base || base === "/") {
    return `/${trimmed}`;
  }

  const normalizedBase = base.endsWith("/") ? base.slice(0, -1) : base;
  return `${normalizedBase}/${trimmed}`;
}
