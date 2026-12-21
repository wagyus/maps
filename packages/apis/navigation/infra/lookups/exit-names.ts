import { distance } from '@truckermudgeon/base/geom';

interface PlacedSign {
  x: number;
  y: number;
  rotation: number;
}

export interface ExitSign extends PlacedSign {
  uid: bigint;
  /** E.g., "136A" or "EXIT 136 A". */
  text: string;
}

export interface SignBoard extends PlacedSign {
  /** The name of the sign's description, e.g., "fwy2 ovh board 01-1 04-1". */
  name: string;
  /** Without markup. */
  textItems: readonly string[];
}

/** How far before an exit its boards can be, in game meters. */
const maxBoardDistance = 1500;
/** How much a highway can bend between a board and its exit. */
const maxBoardAngle = Math.PI / 3;
const maxNames = 2;

const exitRegex = /\bEXIT\s+(\d+\s*[A-Z]?)\b(?!\s*-)/i;
const streetTypes =
  'Street|St|Road|Rd|Drive|Dr|Avenue|Ave|Boulevard|Blvd|Way|Wy|Highway|Hwy|Parkway|Pkwy|Lane|Ln|Expressway|Expwy|Trafficway|Trfwy|Bridge';
const streetTypeRegex = new RegExp(`^(?:${streetTypes})\\.?$`, 'i');
const streetRegex = new RegExp(
  `\\s(?:${streetTypes})\\.?(?:\\s+[NSEW]{1,2})?$`,
  'i',
);

/**
 * Returns the streets and places that exits lead to, by exit sign uid, as
 * written on the boards that announce the exits.
 *
 * @param places Names of known places, to tell apart "Klamath / Falls", which
 * is one name on two lines, and "Peoria / El Paso", which are two names.
 */
export function calculateExitNames(
  exits: readonly ExitSign[],
  boards: readonly SignBoard[],
  places: ReadonlySet<string>,
): Map<bigint, string[]> {
  const candidates = boards.flatMap(board => {
    if (/\b(?:serv|blue)\b/.test(board.name)) {
      return [];
    }
    const numbers = new Set(
      board.textItems
        .map(item => exitRegex.exec(item)?.[1])
        .filter(n => n != null)
        .map(toExitNumber),
    );
    // boards that hang over a highway can have panels for other destinations,
    // and there's no telling which text is on which panel.
    const panels = /fwy?(\d)|(\d)fwy?\b/.exec(board.name);
    if (
      numbers.size === 0 ||
      Number(panels?.[1] ?? panels?.[2] ?? 1) > numbers.size
    ) {
      return [];
    }
    const names = toNames(board.textItems, places, numbers.size === 1);
    return names.length ? [{ board, numbers, names }] : [];
  });

  const boardsByExit = new Map(
    exits.map(exit => {
      const number = toExitNumber(exit.text);
      return [
        exit.uid,
        candidates
          .filter(
            ({ board, numbers }) =>
              numbers.has(number) &&
              distance(board, exit) <= maxBoardDistance &&
              toAngleBetween(board, exit) <= maxBoardAngle,
          )
          .sort((a, b) => distance(a.board, exit) - distance(b.board, exit)),
      ];
    }),
  );

  const namesByExit = new Map<bigint, string[]>();
  for (const [uid, exitBoards] of boardsByExit) {
    const board = exitBoards.find(
      b => b.numbers.size === 1 && b.names.length <= maxNames,
    );
    if (board) {
      namesByExit.set(uid, board.names);
    }
  }

  // for boards with several exits, rule out the names of the other exits.
  const ruledOut = new Map<bigint, string[]>();
  for (const exit of exits) {
    if (namesByExit.has(exit.uid)) {
      continue;
    }
    const number = toExitNumber(exit.text);
    for (const { board, numbers, names } of boardsByExit.get(exit.uid)!) {
      const others = [...numbers]
        .filter(n => n !== number)
        .map(n =>
          exits.find(
            e =>
              toExitNumber(e.text) === n &&
              namesByExit.has(e.uid) &&
              distance(e, board) <= maxBoardDistance &&
              toAngleBetween(e, board) <= maxBoardAngle,
          ),
        );
      if (!others.length || others.some(e => e == null)) {
        continue;
      }
      const otherNames = others.flatMap(e => namesByExit.get(e!.uid)!);
      const remaining = names.filter(n => !otherNames.includes(n));
      if (
        remaining.length > 0 &&
        remaining.length <= maxNames &&
        otherNames.every(n => names.includes(n))
      ) {
        ruledOut.set(exit.uid, remaining);
        break;
      }
    }
  }
  return new Map([...namesByExit, ...ruledOut]);
}

function toNames(
  textItems: readonly string[],
  places: ReadonlySet<string>,
  isForOneExit: boolean,
): string[] {
  const names = [
    ...new Set(
      textItems.filter(
        item =>
          // ignore paths, e.g., /def or /font, and traffic rules.
          !/^\/|traffic_rule/.test(item) &&
          // ignore exit numbers, and distances like "½ MILE".
          !/\bEXITS?\b|\bMILES?\b/i.test(item) &&
          // ignore directions and instructions, which are in all caps, and
          // numbers.
          /[a-z]/.test(item) &&
          !/^\d+\s*(?:mi|ft|km|m)$/i.test(item),
      ),
    ),
  ];
  if (names.length !== 2) {
    // a street type on its own means that some names are split up.
    return names.some(n => streetTypeRegex.test(n)) ? [] : names;
  }

  const [a, b] = names;
  for (const joined of [`${a} ${b}`, `${b} ${a}`]) {
    if (places.has(joined)) {
      return [joined];
    }
  }
  if (!isForOneExit) {
    // the names are probably for different exits, so don't guess.
    return names.some(n => streetTypeRegex.test(n)) ? [] : names;
  }
  if (streetTypeRegex.test(a)) {
    return [`${b} ${a}`];
  }
  if (
    streetTypeRegex.test(b) ||
    // e.g., "Mountain / Springs Rd"
    (streetRegex.test(b) && !streetRegex.test(a) && !places.has(a))
  ) {
    return [`${a} ${b}`];
  }
  return names;
}

function toExitNumber(text: string): string {
  return text
    .replace(/^EXITS?/i, '')
    .replaceAll(/\s/g, '')
    .toUpperCase();
}

function toAngleBetween(a: PlacedSign, b: PlacedSign): number {
  const delta = a.rotation - b.rotation;
  return Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta)));
}
