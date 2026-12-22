import { describe, expect, it } from 'vitest';
import { toGameDir } from '../game';

describe('toGameDir', () => {
  const game = 'C:\\Games\\American Truck Simulator';

  it('accepts the game folder, quoted or not', () => {
    expect(toGameDir(game)).toBe(game);
    expect(toGameDir(` "${game}" `)).toBe(game);
  });

  it("goes up from the game's exe and its folder", () => {
    expect(toGameDir(`${game}\\bin\\win_x64\\amtrucks.exe`)).toBe(game);
    expect(toGameDir(`${game}\\bin\\win_x64`)).toBe(game);
  });
});
