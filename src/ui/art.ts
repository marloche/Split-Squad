// Ring the Bell: every drawn piece of the carnival, as SVG strings.
export type Mood = 'ok' | 'joy' | 'sleep' | 'oops';

/** Shared gradients. Rendered once; every other SVG refers to these ids. */
export const DEFS = `<svg width="0" height="0" class="defs" aria-hidden="true"><defs>
  <radialGradient id="vig" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="#ff7a5c" stop-opacity=".28"/><stop offset=".55" stop-color="#5a0a22" stop-opacity=".12"/><stop offset="1" stop-color="#2b0413" stop-opacity=".78"/></radialGradient>
  <linearGradient id="gold" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff0a8"/><stop offset=".45" stop-color="#ffc83d"/><stop offset="1" stop-color="#c47f10"/></linearGradient>
  <linearGradient id="teal" x1="0" x2="1"><stop offset="0" stop-color="#137473"/><stop offset="1" stop-color="#0d6163"/></linearGradient>
  <radialGradient id="blb" cx=".4" cy=".35"><stop offset="0" stop-color="#fffdf0"/><stop offset="1" stop-color="#ffd75a"/></radialGradient>
</defs></svg>`;

export const TENT = (() => {
  const at = (deg: number) => {
    const a = (deg * Math.PI) / 180;
    return `${(187 + Math.cos(a) * 1300).toFixed(0)} ${(-70 + Math.sin(a) * 1300).toFixed(0)}`;
  };
  const rays = Array.from({ length: 18 }, (_, i) => `<path d="M187 -70L${at(i * 10 + 2)}L${at(i * 10 + 7)}z" fill="#a81e3b"/>`).join('');
  return `<svg class="tent" viewBox="0 0 375 812" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${rays}<rect x="-800" width="2000" height="1600" fill="url(#vig)"/></svg>`;
})();

export const STAGE = `<svg class="stage" viewBox="0 0 375 172" preserveAspectRatio="none" aria-hidden="true"><path d="M0 18q187-34 375 0v154H0z" fill="#5b2412"/>${Array.from({ length: 9 }, (_, i) => `<path d="M${(i + 0.5) * 42} 9L${187 + (i - 4) * 74} 172" stroke="#41170a" stroke-width="2"/>`).join('')}<path d="M0 18q187-34 375 0v10q-187-34-375 0z" fill="url(#gold)"/></svg>`;

export const AWNING = `<svg class="awning" viewBox="0 0 375 52" preserveAspectRatio="none" aria-hidden="true">${Array.from({ length: 10 }, (_, i) => `<path d="M${i * 37.5} 0h37.500v32a18.750 18.750 0 0 1-37.500 0z" fill="${i % 2 ? '#fff3da' : '#d32f4b'}"/>`).join('')}<rect width="375" height="6" fill="url(#gold)"/></svg>`;

const BELL = `<path d="M-25 17q6-6 6-21a19 19 0 0 1 38 0q0 15 6 21z" fill="url(#gold)" stroke="#7a4706" stroke-width="2"/><path d="M-12 8q2-8 2-14a9 9 0 0 1 6-8" fill="none" stroke="#fffbe0" stroke-width="3.5" stroke-linecap="round"/><circle cy="21" r="5.5" fill="#c47f10" stroke="#7a4706" stroke-width="1.5"/><circle cy="-26" r="4.5" fill="url(#gold)" stroke="#7a4706" stroke-width="1.5"/>`;
export const bell = `<svg class="bell" viewBox="-30 -33 60 62" aria-hidden="true">${BELL}</svg>`;

const EYES: Record<Mood, string> = {
  ok: '<circle cx="-14" cy="-2" r="4.8"/><circle cx="15" cy="-2" r="4.8"/><circle cx="-12.5" cy="-4" r="1.7" fill="#fff"/><circle cx="16.5" cy="-4" r="1.7" fill="#fff"/>',
  joy: '<path d="M-20 0q6-8 12 0M8 0q6-8 12 0" class="ink-line"/>',
  sleep: '<path d="M-20-2q6 6 12 0M8-2q6 6 12 0" class="ink-line"/>',
  oops: '<circle cx="-14" cy="-2" r="5.5"/><circle cx="15" cy="-2" r="5.5"/><path d="M-22-13l10-4M23-13l-10-4" class="ink-line"/>',
};
const MOUTH: Record<Mood, string> = {
  ok: '<path d="M-7 29q7 5 15 0" class="ink-line"/>',
  joy: '<path d="M-10 27q10 13 21 0z"/>',
  sleep: '<ellipse cx="0" cy="31" rx="4" ry="3"/>',
  oops: '<path d="M-6 32q6-5 13 0" class="ink-line"/>',
};
const head = (m: Mood) => `<circle r="43" fill="#ffd23f" stroke="#34101d" stroke-width="3"/><path d="M-36.5 22a43 43 0 0 0 78-12a60 60 0 0 1-78 12z" fill="#f0ac25"/><path d="M-40.5-13q4-31 40-33 37 2 41 33-18-19-35-19 5 6 3 10-16-13-49 9z" fill="#6b3012"/><ellipse cx="-27" cy="9" rx="7" ry="4.5" fill="#ff8f8f"/><ellipse cx="27" cy="9" rx="7" ry="4.5" fill="#ff8f8f"/><g fill="#34101d">${EYES[m]}</g><path d="M0 13q-9-8-19 0-7 7-14-1 1 13 14 13 13 0 19-9 6 9 19 9 13 0 14-13-7 8-14 1-10-8-19 0z" fill="#6b3012"/><g fill="#34101d">${MOUTH[m]}</g>`;

/** Squaddie's face, for the lifting bar and small panels. */
export const face = (m: Mood) => `<svg class="face" viewBox="-46 -48 92 94" role="img" aria-label="Squaddie">${head(m)}</svg>`;

const ball = (x: number, y: number, r: number) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#1a1522"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.32}" fill="#8a8597" opacity=".55"/>`;

/** Squaddie standing. `lift` holds the barbell overhead; `extra` adds a ringing bell or sleepy z's. */
export function strongman(m: Mood, lift: boolean, extra: 'bell' | 'zzz' | '' = ''): string {
  const arms = lift
    ? `<path d="M149 188L109 120M226 188L266 120" stroke="#34101d" stroke-width="20" stroke-linecap="round"/><path d="M149 188L109 120M226 188L266 120" stroke="#ffd23f" stroke-width="14" stroke-linecap="round"/><rect x="65" y="110" width="245" height="12" rx="6" fill="#e4e0ee"/>${ball(53, 116, 31)}${ball(322, 116, 31)}`
    : `<rect x="112" y="283" width="150" height="9" rx="4" fill="#c9c3d6"/>${ball(95, 281, 25)}${ball(280, 281, 25)}`;
  const confetti = Array.from({ length: 40 }, (_, i) => {
    const x = (i * 83) % 368, y = -90 + ((i * 137) % 380);
    return `<rect x="${x}" y="${y}" width="7" height="12" rx="2" transform="rotate(${i * 41} ${x} ${y})" fill="${['#ffd75a', '#35a3a0', '#ff8f8f', '#fff3da'][i % 4]}"/>`;
  }).join('');
  const add = extra === 'bell'
    ? `${confetti}<circle cx="187" cy="-15" r="76" fill="#ffd75a" opacity=".22"/><circle cx="187" cy="-15" r="56" fill="#ffd75a" opacity=".25"/><g transform="translate(187 -18) scale(2.1)"><g class="ringing">${BELL}</g></g>`
    : extra === 'zzz' ? '<g fill="#ffe6a6" class="zzz"><text x="246" y="120" font-size="26">z</text><text x="268" y="92" font-size="34">z</text><text x="296" y="56" font-size="44">z</text></g>' : '';
  const top = extra === 'bell' ? -96 : extra === 'zzz' ? 18 : 78;
  return `<svg class="strongman" viewBox="0 ${top} 375 ${316 - top}" role="img" aria-label="Squaddie the strongman">${add}
    <ellipse cx="187" cy="303" rx="80" ry="8" fill="#2b0413" opacity=".5"/>
    <path d="M167 230V294M207 230V294" stroke="#34101d" stroke-width="24"/><path d="M167 230V294M207 230V294" stroke="#0f7f7d" stroke-width="18"/>
    <path d="M147 300q2-15 17-15h14v15zM227 300q-2-15-17-15h-14v15z" fill="#34101d"/>${arms}<g transform="translate(187 182) scale(1.34)">${head(m)}</g></svg>`;
}

/** A pointed wooden sign, drawn at its real pixel size so the ends never stretch. */
export function signSVG(w: number, h: number, gold: boolean): string {
  const edge = `M0 ${h / 2}L18 0H${w - 8}q-7 ${h / 4} 0 ${h / 2}t0 ${h / 2}H18z`;
  return `<svg class="sign" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><path d="${edge}" transform="translate(0 4)" fill="#2b0413" opacity=".5"/><path d="${edge}" fill="url(#${gold ? 'gold' : 'teal'})"/><path d="M8 ${h / 2}L22 4.5H${w - 15}q-5 ${h / 4 - 2} 0 ${h / 2 - 4.5}t0 ${h / 2 - 4.5}H22z" fill="none" stroke="${gold ? '#8e1631' : '#ffc83d'}" stroke-width="${gold ? 2 : 1.3}"/></svg>`;
}

/** One small tower per muscle. The gold band is the target range; its bell lights inside or past it. */
export function towers(rows: { name: string; sets: number }[], low: number, high: number): string {
  const U = 5.7;
  const parts = rows.map(({ name, sets }, k) => {
    const foot = 160 + (k > 4 ? 200 : 0), x = 46 + (k % 5) * 71, lit = sets >= low;
    const y = foot - Math.min(sets, 22) * U;
    return `<rect x="${x - 12}" y="${foot - 124}" width="30" height="134" rx="6" fill="#2b0413" opacity=".45"/><rect x="${x - 15}" y="${foot - 128}" width="30" height="134" rx="6" fill="url(#teal)"/>
      <rect x="${x - 15}" y="${foot - high * U}" width="30" height="${(high - low) * U}" fill="url(#gold)"/><rect x="${x - 4}" y="${foot - 122}" width="8" height="122" rx="4" fill="#07383a"/>
      <g opacity="${lit ? 1 : 0.5}">${lit ? `<circle cx="${x}" cy="${foot - 137}" r="25" fill="#ffd75a" opacity=".3"/>` : ''}<g transform="translate(${x} ${foot - 138}) scale(.62)">${BELL}</g></g>
      <path d="M${x - 22} ${foot + 6}h44l5 9h-54z" fill="url(#gold)"/><rect x="${x - 20}" y="${y - 9}" width="40" height="19" rx="6" fill="#c61f3b" stroke="#ffe6a6" stroke-width="2"/>
      <text x="${x}" y="${y + 5.5}" text-anchor="middle" font-size="14.5" font-weight="800" fill="#fff">${sets}</text><text x="${x}" y="${foot + 32}" text-anchor="middle" font-size="13.5" font-weight="600" fill="#fff3da">${name}</text>`;
  }).join('');
  const label = rows.map((r) => `${r.name} ${r.sets}`).join(', ');
  return `<svg class="towers" viewBox="0 0 375 398" role="img" aria-label="Hard sets per muscle: ${label}. Goal ${low} to ${high}.">${parts}</svg>`;
}

export const ticket = (on: boolean) => `<svg viewBox="-1 -1 48 30" aria-hidden="true"><path d="M0 0h46v9a5 5 0 0 0 0 10v9H0v-9a5 5 0 0 0 0-10z" fill="${on ? 'url(#gold)' : 'none'}" stroke="#ffc83d" stroke-width="${on ? 0 : 1.5}" stroke-dasharray="4 3"/>${on ? '<path d="M23 6l2.500 5.400 5.900.7-4.400 4 1.200 5.900-5.200-3-5.200 3 1.200-5.900-4.400-4 5.900-.7z" fill="#8e1631"/>' : ''}</svg>`;

const icon = (d: string) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
export const GEAR = icon('<circle cx="12" cy="12" r="3.4"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>');
export const LEFT = icon('<path d="M15 5l-7 7 7 7"/>');
export const RIGHT = icon('<path d="M9 5l7 7-7 7"/>');
export const TAB_ICONS = {
  today: icon('<path d="M3 12h4l2.5-6 4.5 12 2.5-6h4.5"/>'),
  progress: icon('<path d="M5 20V11M12 20V4M19 20v-6"/>'),
  splits: icon('<path d="M5 6h14M5 12h14M5 18h9"/>'),
  guide: icon('<path d="M12 6c-2-1.6-5-2-8-2v14c3 0 6 .4 8 2 2-1.6 5-2 8-2V4c-3 0-6 .4-8 2zM12 6v14"/>'),
};
