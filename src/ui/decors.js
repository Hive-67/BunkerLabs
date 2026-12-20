// Petites scènes dessinées en silhouettes (SVG) pour les souvenirs d'Eli et le message du kino.
// Dessins originaux, volontairement vagues : ce sont des souvenirs abîmés, sans visage reconnaissable.

const perso = (x, y, h, penche = 0, extra = '') => `<g transform="translate(${x} ${y}) rotate(${penche}) scale(${h / 100})" fill="#0b0b0c">${extra}<circle cx="0" cy="-88" r="11"/><path d="M-14 -74 Q0 -80 14 -74 L17 -30 L11 0 L3 0 L0 -26 L-3 0 L-11 0 L-17 -30 Z"/></g>`;
const coureur = (x, y, h, delai) => `<g transform="translate(${x} ${y}) scale(${h / 100})" fill="#0b0b0c"><g><animateTransform attributeName="transform" type="translate" values="0 0; 60 -2; 120 0" dur="1.6s" begin="${delai}s" repeatCount="indefinite"/><circle cx="6" cy="-86" r="10"/><path d="M-6 -74 L14 -78 L18 -42 L6 -38 Z"/><path d="M6 -40 L26 -10 L20 -6 L0 -34 Z"/><path d="M4 -40 L-16 -8 L-10 -4 L10 -36 Z"/><path d="M10 -72 L30 -56 L27 -52 L8 -64 Z"/></g></g>`;

export const DECORS = {
  // Eli à vingt ans, la nuit, devant son écran. L'écran s'illumine ; on frappe à la porte.
  bureau: `<svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="lum" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#9a9a9a"/><stop offset="1" stop-color="#1a1a1a" stop-opacity="0"/></radialGradient></defs>
    <rect width="800" height="450" fill="#161617"/><rect x="0" y="330" width="800" height="120" fill="#0e0e0f"/>
    <circle cx="330" cy="205" r="250" fill="url(#lum)" opacity=".5"><animate attributeName="opacity" values=".35;.4;.38;1" keyTimes="0;.5;.62;1" dur="5.5s" fill="freeze"/><animate attributeName="r" values="220;230;420" keyTimes="0;.6;1" dur="5.5s" fill="freeze"/></circle>
    <rect x="235" y="150" width="190" height="120" rx="4" fill="#d8d8d8"><animate attributeName="fill" values="#8c8c8c;#9a9a9a;#ffffff" keyTimes="0;.6;1" dur="5.5s" fill="freeze"/></rect>
    <g fill="none" stroke="#2a2a2a" stroke-width="3"><circle cx="330" cy="210" r="38"/><circle cx="330" cy="210" r="22"><animateTransform attributeName="transform" type="rotate" from="0 330 210" to="360 330 210" dur="3s" repeatCount="indefinite"/></circle><path d="M330 172v-12M368 210h12M330 248v12M292 210h-12M303 183l-8-8M357 183l8-8M357 237l8 8M303 237l-8 8"/></g>
    <rect x="318" y="270" width="24" height="26" fill="#0b0b0c"/><rect x="150" y="296" width="380" height="14" fill="#0b0b0c"/>
    ${perso(330, 440, 240, 0, '<path d="M-26 -60 Q0 -72 26 -60 L30 -10 L-30 -10 Z"/>')}
    <g opacity="0"><animate attributeName="opacity" values="0;0;1" keyTimes="0;.62;.74" dur="5.5s" fill="freeze"/><rect x="610" y="90" width="120" height="300" fill="#e9e9e9"/><rect x="604" y="84" width="132" height="312" fill="none" stroke="#0b0b0c" stroke-width="10"/>${perso(650, 392, 250)}${perso(700, 392, 262)}</g></svg>`,
  // Des gens courent vers la porte ; quelqu'un crie le temps qui reste.
  course: `<svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="eau" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#fff"/><stop offset=".7" stop-color="#bdbdbd"/><stop offset="1" stop-color="#6a6a6a"/></radialGradient></defs>
    <rect width="800" height="450" fill="#1b1b1c"/><rect y="352" width="800" height="98" fill="#0c0c0d"/>
    <circle cx="610" cy="215" r="250" fill="#fff" opacity=".12"/><circle cx="610" cy="215" r="128" fill="url(#eau)"><animate attributeName="r" values="126;130;126" dur=".9s" repeatCount="indefinite"/></circle>
    <circle cx="610" cy="215" r="146" fill="none" stroke="#0b0b0c" stroke-width="34"/>
    <g fill="#e0e0e0">${[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => { const a = (i / 9) * Math.PI * 2 - Math.PI / 2; return `<rect x="${610 + Math.cos(a) * 146 - 9}" y="${215 + Math.sin(a) * 146 - 9}" width="18" height="18" transform="rotate(${(a * 180) / Math.PI + 90} ${610 + Math.cos(a) * 146} ${215 + Math.sin(a) * 146})"/>`; }).join('')}</g>
    <path d="M360 352 L800 352 L800 372 L330 372 Z" fill="#2a2a2b"/>
    ${coureur(60, 356, 200, 0)}${coureur(170, 360, 215, -0.5)}${coureur(-40, 362, 225, -0.9)}${coureur(270, 356, 190, -0.3)}
    <text x="120" y="96" font-size="70" font-family="monospace" fill="#f2f2f2" opacity=".85">00:30<animate attributeName="opacity" values=".85;.3;.85" dur=".8s" repeatCount="indefinite"/></text></svg>`,
  // Micro-souvenirs : flous, deux secondes.
  voix: `<svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice"><rect width="800" height="450" fill="#232324"/><g fill="none" stroke="#d0d0d0" stroke-width="6">${[60, 110, 170, 240, 320].map((r, i) => `<circle cx="400" cy="225" r="${r}" opacity="${0.8 - i * 0.14}"><animate attributeName="r" values="${r};${r + 40}" dur="2s" fill="freeze"/></circle>`).join('')}</g>${perso(400, 470, 330)}</svg>`,
  main: `<svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice"><rect width="800" height="450" fill="#2a2a2b"/><circle cx="560" cy="150" r="260" fill="#fff" opacity=".16"/>${perso(560, 480, 420)}<path d="M470 250 L290 290 Q262 296 250 280 L236 262 Q250 258 262 268 L286 266 L470 214 Z" fill="#0b0b0c"><animateTransform attributeName="transform" type="translate" values="40 0; 0 0" dur="2s" fill="freeze"/></path></svg>`,
  baie: `<svg viewBox="0 0 800 450" preserveAspectRatio="xMidYMid slice"><rect width="800" height="450" fill="#111112"/><rect x="90" y="50" width="620" height="300" fill="#4a4a4b"/>${Array.from({ length: 60 }, (_, i) => `<circle cx="${100 + ((i * 97) % 600)}" cy="${60 + ((i * 53) % 280)}" r="${1 + (i % 3)}" fill="#fff"/>`).join('')}<g stroke="#0b0b0c" stroke-width="14"><path d="M90 50h620v300h-620zM297 50v300M503 50v300"/></g>${perso(420, 440, 250)}</svg>`,
  // Eli plus âgé, face à la caméra du kino.
  message: `<svg viewBox="0 0 300 220" preserveAspectRatio="xMidYMax meet"><g fill="#0e151a"><ellipse cx="150" cy="78" rx="38" ry="46"/><path d="M60 220 Q70 136 124 126 L176 126 Q230 136 240 220 Z"/></g><g fill="none" stroke="#6fe3e1" stroke-width="1.2" opacity=".7"><ellipse cx="150" cy="78" rx="38" ry="46"/><path d="M60 220 Q70 136 124 126 L176 126 Q230 136 240 220"/><path d="M128 74h14M158 74h14M140 100q10 5 20 0"><animate attributeName="d" values="M128 74h14M158 74h14M140 100q10 5 20 0;M128 74h14M158 74h14M140 100q10 9 20 0;M128 74h14M158 74h14M140 100q10 3 20 0" dur=".5s" repeatCount="indefinite"/></path></g></svg>`,
};
