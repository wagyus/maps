import { describe, expect, it } from 'vitest';
import type { ExitSign, SignBoard } from '../exit-names';
import { calculateExitNames } from '../exit-names';

const exit = (uid: bigint, text: string, opts?: Partial<ExitSign>) => ({
  uid,
  text,
  x: 0,
  y: 0,
  rotation: 0,
  ...opts,
});
const board = (textItems: string[], opts?: Partial<SignBoard>) => ({
  textItems,
  name: 'us side board green 390x360',
  x: -200,
  y: 0,
  rotation: 0,
  ...opts,
});
const namesOf = (textItems: string[], places: string[] = []) =>
  calculateExitNames(
    [exit(1n, '7')],
    [board([...textItems, 'EXIT 7'])],
    new Set(places),
  ).get(1n);

describe('calculateExitNames', () => {
  it('keeps only names', () => {
    expect(
      namesOf(['½ MILE', 'WEST', '/def/sign/atlas/us_20.sii', 'Higgins Rd']),
    ).toEqual(['Higgins Rd']);
    expect(namesOf(['Minden', 'Dubberly'])).toEqual(['Minden', 'Dubberly']);
    expect(namesOf(['NEXT RIGHT', '25'])).toBeUndefined();
  });

  it('joins names that are split up', () => {
    expect(namesOf(['21st', 'Street'])).toEqual(['21st Street']);
    expect(namesOf(['Ave', 'Carrie'])).toEqual(['Carrie Ave']);
    expect(namesOf(['Mountain', 'Springs Rd'])).toEqual([
      'Mountain Springs Rd',
    ]);
    expect(namesOf(['Falls', 'Klamath'], ['Klamath Falls'])).toEqual([
      'Klamath Falls',
    ]);
    expect(namesOf(['Stockton', 'Charter Way'], ['Stockton'])).toEqual([
      'Stockton',
      'Charter Way',
    ]);
    // unclear what belongs together
    expect(namesOf(['Garrity', 'Blvd', 'Idaho', 'Center'])).toBeUndefined();
  });

  it('uses the closest board for the same exit and direction of travel', () => {
    const names = calculateExitNames(
      [exit(1n, 'EXIT 7 A')],
      [
        board(['Far', 'EXIT 7A'], { x: -900 }),
        board(['Near', 'EXIT 7 A']),
        board(['Other exit', 'EXIT 8'], { x: -10 }),
        board(['Other way', 'EXIT 7A'], { x: 10, rotation: Math.PI }),
        board(['Too far', 'EXIT 7A'], { x: -2000 }),
      ],
      new Set(),
    );
    expect(names.get(1n)).toEqual(['Near']);
  });

  it('ignores boards with other destinations, and services', () => {
    for (const name of [
      'fwy3 ovh board 05-1',
      'il overhead stand 01 4fw 24m',
      'us serv side board 04',
    ]) {
      expect(
        calculateExitNames(
          [exit(1n, '7')],
          [board(['Memphis', 'EXIT 7'], { name })],
          new Set(),
        ),
      ).toEqual(new Map());
    }
  });

  it('rules out the names of other exits on the same board', () => {
    const shared = board(
      ['½ MILE', 'Port of Tacoma', '20 St E', 'EXIT 136B', 'EXIT 136A'],
      { name: 'fwy2 ovh board 01-1 04-1' },
    );
    const exits = [exit(1n, '136A'), exit(2n, '136B', { x: 100 })];
    expect(calculateExitNames(exits, [shared], new Set())).toEqual(new Map());
    expect(
      calculateExitNames(
        exits,
        [shared, board(['Port of Tacoma', 'EXIT 136B'])],
        new Set(),
      ),
    ).toEqual(
      new Map([
        [1n, ['20 St E']],
        [2n, ['Port of Tacoma']],
      ]),
    );
  });
});
