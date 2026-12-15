// Squaddie: the app's little dumbbell buddy, drawn in SVG. Moods change the face.
export type Mood = 'happy' | 'pumped' | 'sleepy' | 'wave' | 'meh';

export function squaddie(mood: Mood, size = 96): string {
  const eyes = {
    happy: '<path d="M38 50 q4 -5 8 0 M54 50 q4 -5 8 0" class="sq-line"/>',
    pumped: '<path d="M37 47 l9 4 M63 47 l-9 4" class="sq-line"/><circle cx="42" cy="53" r="3" class="sq-ink"/><circle cx="58" cy="53" r="3" class="sq-ink"/>',
    sleepy: '<path d="M37 52 h9 M54 52 h9" class="sq-line"/>',
    wave: '<circle cx="42" cy="51" r="3.4" class="sq-ink"/><circle cx="58" cy="51" r="3.4" class="sq-ink"/><circle cx="43.2" cy="49.8" r="1.1" fill="#fff"/><circle cx="59.2" cy="49.8" r="1.1" fill="#fff"/>',
    meh: '<circle cx="42" cy="51" r="3" class="sq-ink"/><circle cx="58" cy="51" r="3" class="sq-ink"/>',
  }[mood];
  const mouth = {
    happy: '<path d="M44 60 q6 6 12 0" class="sq-line"/>',
    pumped: '<path d="M42 59 q8 9 16 0 z" class="sq-ink"/>',
    sleepy: '<ellipse cx="50" cy="62" rx="3" ry="2.4" class="sq-ink"/>',
    wave: '<path d="M44 60 q6 5 12 0" class="sq-line"/>',
    meh: '<path d="M45 61 h10" class="sq-line"/>',
  }[mood];
  const extra = mood === 'sleepy'
    ? '<text x="70" y="30" class="sq-z">z</text><text x="79" y="20" class="sq-z small">z</text>'
    : mood === 'pumped' ? '<path d="M14 22 l4 6 M86 22 l-4 6 M50 8 v7" class="sq-spark"/>' : '';
  return `<svg class="squaddie sq-${mood}" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="Squaddie looks ${mood}">
    <rect x="4" y="34" width="14" height="36" rx="5" class="sq-plate"/>
    <rect x="82" y="34" width="14" height="36" rx="5" class="sq-plate"/>
    <rect x="12" y="46" width="76" height="12" rx="6" class="sq-bar"/>
    <circle cx="50" cy="54" r="24" class="sq-body"/>
    <ellipse cx="36" cy="60" rx="4.5" ry="3" class="sq-blush"/><ellipse cx="64" cy="60" rx="4.5" ry="3" class="sq-blush"/>
    ${eyes}${mouth}${extra}
  </svg>`;
}
