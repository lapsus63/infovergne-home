export const DEFAULT_APP_IMAGE = '/default-app.svg';

/**
 * Image SVG de repli autonome encodée en data-URI.
 * Garantit qu'un aperçu s'affiche toujours immédiatement, même en cas
 * d'erreur réseau ou de 404 sur les fichiers statiques distants.
 */
export const FALLBACK_DEFAULT_IMAGE_DATA_URL =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 450" width="100%" height="100%">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f172a" />
      <stop offset="50%" stop-color="#1e293b" />
      <stop offset="100%" stop-color="#090d16" />
    </linearGradient>
    <linearGradient id="accent" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38bdf8" />
      <stop offset="50%" stop-color="#818cf8" />
      <stop offset="100%" stop-color="#c084fc" />
    </linearGradient>
    <linearGradient id="glow" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.25" />
      <stop offset="100%" stop-color="#818cf8" stop-opacity="0" />
    </linearGradient>
    <pattern id="grid" width="30" height="30" patternUnits="userSpaceOnUse">
      <path d="M 30 0 L 0 0 0 30" fill="none" stroke="#334155" stroke-width="0.75" stroke-opacity="0.4" />
    </pattern>
  </defs>

  <rect width="800" height="450" fill="url(#bg)" />
  <rect width="800" height="450" fill="url(#grid)" />
  <circle cx="400" cy="210" r="180" fill="url(#glow)" filter="blur(40px)" />

  <g transform="translate(240, 95)">
    <rect width="320" height="230" rx="14" fill="#1e293b" fill-opacity="0.75" stroke="#475569" stroke-width="1.5" />
    <rect width="320" height="38" rx="14" fill="#0f172a" fill-opacity="0.8" />
    <path d="M 0 38 L 320 38" stroke="#334155" stroke-width="1" />
    <circle cx="20" cy="19" r="5" fill="#f87171" fill-opacity="0.8" />
    <circle cx="36" cy="19" r="5" fill="#fbbf24" fill-opacity="0.8" />
    <circle cx="52" cy="19" r="5" fill="#34d399" fill-opacity="0.8" />
    <rect x="75" y="11" width="170" height="16" rx="4" fill="#334155" fill-opacity="0.5" />

    <g transform="translate(110, 68)">
      <polygon points="50,15 90,38 50,60 10,38" fill="url(#accent)" fill-opacity="0.9" />
      <polygon points="10,38 50,60 50,105 10,83" fill="#38bdf8" fill-opacity="0.5" />
      <polygon points="50,60 90,38 90,83 50,105" fill="#818cf8" fill-opacity="0.7" />
      <circle cx="50" cy="60" r="4" fill="#ffffff" />
    </g>

    <rect x="35" y="190" width="100" height="8" rx="4" fill="#475569" fill-opacity="0.5" />
    <rect x="35" y="205" width="60" height="6" rx="3" fill="#334155" fill-opacity="0.6" />
    <rect x="185" y="190" width="100" height="8" rx="4" fill="url(#accent)" fill-opacity="0.6" />
    <rect x="225" y="205" width="60" height="6" rx="3" fill="#334155" fill-opacity="0.6" />
  </g>

  <g transform="translate(330, 360)">
    <rect width="140" height="26" rx="13" fill="#0f172a" fill-opacity="0.8" stroke="#334155" stroke-width="1" />
    <text x="70" y="17" fill="#94a3b8" font-family="monospace, sans-serif" font-size="11" font-weight="500" text-anchor="middle" letter-spacing="1.5">APPLICATION</text>
  </g>
</svg>`);
