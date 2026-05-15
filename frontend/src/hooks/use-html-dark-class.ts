// ABOUTME: Subscribes to `document.documentElement` class changes so UI can mirror the active light or dark appearance.
// ABOUTME: Pairs with `ThemeProvider` when it uses `attribute="class"` and the default `dark` class from next-themes.

import { useSyncExternalStore } from "react";

/**
 * Class name next-themes applies to the root element in class mode for dark appearance.
 * Keep in sync with `ThemeProvider` in `app/providers.tsx` (`attribute="class"`).
 */
const HTML_DARK_THEME_CLASS = "dark" as const;

function subscribeToRootClass(onStoreChange: () => void): () => void {
  if (typeof document === "undefined") {
    return () => {};
  }
  const root = document.documentElement;
  const observer = new MutationObserver(onStoreChange);
  observer.observe(root, { attributes: true, attributeFilter: ["class"] });
  return () => observer.disconnect();
}

function readHtmlHasDarkClass(): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  return document.documentElement.classList.contains(HTML_DARK_THEME_CLASS);
}

/** Fixed server snapshot so SSR and the first client pass can agree before real DOM reads run. */
function readHtmlHasDarkClassOnServer(): boolean {
  return false;
}

/**
 * Returns whether the document root currently carries the dark theme class.
 * Uses `useSyncExternalStore` so the value stays correct if the class changes outside React.
 */
export function useHtmlDarkClass(): boolean {
  return useSyncExternalStore(
    subscribeToRootClass,
    readHtmlHasDarkClass,
    readHtmlHasDarkClassOnServer,
  );
}
