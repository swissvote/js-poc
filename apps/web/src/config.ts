const repo = "https://github.com/swissvote/js-poc";

export const version: string = import.meta.env.VITE_VERSION || "dev";
export const sha: string = import.meta.env.VITE_GIT_SHA || "";
export const basename = import.meta.env.BASE_URL;
/** Feature flag: the live election needs a tally server. `VITE_ENABLE_LIVE=false` (GitHub Pages) hides it. */
export const liveEnabled = import.meta.env.VITE_ENABLE_LIVE !== "false";

// Tally server REST API. Same-origin /api by default; in dev Vite proxies it to apps/server on :8080.
export const apiUrl: string = new URL(import.meta.env.VITE_API_URL || "/api", location.href).href;

export const links = {
  repo,
  release: version === "dev" ? repo : `${repo}/releases/tag/${version}`,
  commit: sha ? `${repo}/commit/${sha}` : repo,
  landing: "https://swissvote.github.io/landing-page/",
};
