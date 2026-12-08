// Static icon markup (never mixed with user text), drawn in the current text colour.
const speaker = (extra: string) =>
  `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4z" fill="currentColor"/>${extra}</svg>`;

export const SPEAKER_ON = speaker(`<path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>`);
export const SPEAKER_OFF = speaker(`<path d="m16 9 6 6"/><path d="m22 9-6 6"/>`);
