/** Vorgefertigte Logos (Vollflächig, damit sie auch als "maskable" App-Icon funktionieren). */
export const LOGO_PRESETS: Record<string, { label: string; svg: string }> = {
  bubble: {
    label: "Keine Ausreden (Sprechblase)",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7c3aed"/><stop offset="1" stop-color="#ec4899"/></linearGradient></defs>
  <rect width="512" height="512" fill="url(#g)"/>
  <path d="M136 150h240a40 40 0 0 1 40 40v120a40 40 0 0 1-40 40H236l-70 52v-52h-30a40 40 0 0 1-40-40V190a40 40 0 0 1 40-40z" fill="#fff"/>
  <circle cx="196" cy="250" r="20" fill="#c4b5fd"/><circle cx="256" cy="250" r="20" fill="#c4b5fd"/><circle cx="316" cy="250" r="20" fill="#c4b5fd"/>
  <path d="M150 360L362 140" stroke="#fde047" stroke-width="34" stroke-linecap="round"/>
</svg>`,
  },
  calendar: {
    label: "Kalender mit Haken",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4f46e5"/><stop offset="1" stop-color="#7c3aed"/></linearGradient></defs>
  <rect width="512" height="512" fill="url(#g)"/>
  <rect x="116" y="140" width="280" height="250" rx="36" fill="#fff"/>
  <path d="M116 176a36 36 0 0 1 36-36h208a36 36 0 0 1 36 36v34H116z" fill="#f472b6"/>
  <rect x="176" y="110" width="26" height="62" rx="13" fill="#fff"/><rect x="310" y="110" width="26" height="62" rx="13" fill="#fff"/>
  <path d="M190 296l44 42 92-92" fill="none" stroke="#4f46e5" stroke-width="34" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`,
  },
  friends: {
    label: "Freundeskreis",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs><linearGradient id="g" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#0d9488"/><stop offset="1" stop-color="#22c55e"/></linearGradient></defs>
  <rect width="512" height="512" fill="url(#g)"/>
  <g fill="#fff" fill-opacity=".92">
    <circle cx="256" cy="186" r="58"/><path d="M160 356c0-60 43-100 96-100s96 40 96 100z"/>
  </g>
  <g fill="#fff" fill-opacity=".55">
    <circle cx="146" cy="216" r="44"/><path d="M70 360c0-48 34-82 76-82 22 0 40 8 54 22-20 20-32 42-36 60z"/>
    <circle cx="366" cy="216" r="44"/><path d="M442 360c0-48-34-82-76-82-22 0-40 8-54 22 20 20 32 42 36 60z"/>
  </g>
  <circle cx="370" cy="372" r="54" fill="#fde047"/>
  <path d="M346 372l18 18 32-34" fill="none" stroke="#0f766e" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`,
  },
  monogram: {
    label: "KA Monogramm",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f97316"/><stop offset="1" stop-color="#e11d48"/></linearGradient></defs>
  <rect width="512" height="512" fill="url(#g)"/>
  <circle cx="256" cy="256" r="150" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="16"/>
  <path d="M186 176v160M186 262l76-86M206 240l60 96" fill="none" stroke="#fff" stroke-width="32" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M280 336l46-160 46 160M296 286h60" fill="none" stroke="#fff" stroke-width="32" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`,
  },
};

export const DEFAULT_PRESET = "bubble";
