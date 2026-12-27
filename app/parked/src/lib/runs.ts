import type { Convention, Difficulty } from '@snowglobe/shared';
import { getRunColorName, type RunDifficulty, type RunDifficultyConvention } from 'openskidata-format';

const HEX: Record<string, string> = { green: '#1B7D3E', blue: '#1668B8', red: '#D3342F', black: '#12222B', orange: '#D97700', grey: '#5E6B72' };
export type Shape = 'circle' | 'square' | 'diamond' | 'double' | null;
export interface RunStyle { name: string; hex: string; shape: Shape }

/** Local color for a difficulty. North America also gets its trail sign shapes, so color is never the only signal. */
export function runStyle(convention: Convention, d: Difficulty | null): RunStyle {
  const name: string = getRunColorName(convention as RunDifficultyConvention, d as RunDifficulty | null);
  const shape: Shape = convention !== 'north_america' ? null
    : d === 'novice' || d === 'easy' ? 'circle' : d === 'intermediate' ? 'square' : d === 'advanced' ? 'diamond' : d === 'expert' || d === 'freeride' || d === 'extreme' ? 'double' : null;
  return { name, hex: HEX[name] ?? HEX.grey!, shape };
}
