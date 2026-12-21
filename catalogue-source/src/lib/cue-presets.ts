import type { TurnCueOptions } from './turn-cue';

/**
 * The page-turn cue, in five characters.
 *
 * All five are the same event — a sheet coming off a stack — heard from
 * different stock and at different distances. None of them has any content
 * below about 1.2 kHz, because a veneer sheet has no mass to thump with; that
 * constraint is what keeps every one of them a lift rather than a knock.
 *
 * These exist so Woodlark can pick one. Once they have, keep the chosen preset,
 * delete the rest, and drop the selector (see `review.ts`).
 */
export type CuePresetId = 'lift' | 'crisp' | 'soft' | 'sweep' | 'hush';

export type CuePreset = {
  id: CuePresetId;
  /** Shown in the selector. */
  name: string;
  /** One line, in plain language, for whoever is choosing. */
  note: string;
  options: TurnCueOptions;
};

export const CUE_PRESETS: CuePreset[] = [
  {
    id: 'lift',
    name: 'Lift',
    note: 'A sheet taken off the top of a stack. The reference.',
    options: { brightness: 0.5, level: 0.55, attackScale: 1, tailScale: 1, edge: 0.5, grainMs: 2.6 },
  },
  {
    id: 'crisp',
    name: 'Crisp',
    note: 'Thinner stock, released faster. Drier and more immediate.',
    options: { brightness: 0.9, level: 0.5, attackScale: 0.7, tailScale: 0.72, edge: 0.75, grainMs: 1.9 },
  },
  {
    id: 'soft',
    name: 'Soft',
    note: 'Heavier stock, taken slowly. Warmer, with more body to the rustle.',
    options: { brightness: 0.12, level: 0.6, attackScale: 1.35, tailScale: 1.3, edge: 0.28, grainMs: 3.4 },
  },
  {
    id: 'sweep',
    name: 'Sweep',
    note: 'More air than paper — the page travelling rather than separating.',
    options: { brightness: 0.42, level: 0.5, attackScale: 1.7, tailScale: 1.65, edge: 0.12, grainMs: 4.5 },
  },
  {
    id: 'hush',
    name: 'Hush',
    note: 'Barely there. For anyone reading this in an open-plan studio.',
    options: { brightness: 0.62, level: 0.26, attackScale: 1.1, tailScale: 0.8, edge: 0.3, grainMs: 2.6 },
  },
];

export const DEFAULT_CUE: CuePresetId = 'lift';

export function cuePreset(id: string | null | undefined): CuePreset {
  return CUE_PRESETS.find((p) => p.id === id) ?? CUE_PRESETS[0];
}
