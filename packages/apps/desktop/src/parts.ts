import type { ChildProcess } from 'node:child_process';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import { isSea } from 'node:sea';

export type Part =
  | 'server'
  | 'telemetry'
  | 'parser'
  | 'mod-names'
  | 'generator';

/** The arguments that make this program run `part`. */
function toArgs(part: Part, args: readonly string[]): string[] {
  // a script run by node needs its path. the exe is the script.
  const self = isSea() ? [] : [process.argv[1]];
  return [...self, '--run', part, ...args];
}

/** How much memory the big parts can use, in MB. */
export function toHeapLimit(): number {
  const totalMb = os.totalmem() / 2 ** 20;
  return Math.max(4096, Math.min(8192, Math.round(totalMb * 0.6)));
}

export function startPart(
  part: Part,
  args: readonly string[],
  options: { env?: NodeJS.ProcessEnv; cwd?: string } = {},
): ChildProcess {
  return spawn(process.execPath, toArgs(part, args), {
    cwd: options.cwd,
    env: {
      ...process.env,
      NODE_OPTIONS: `--max-old-space-size=${toHeapLimit()}`,
      ...options.env,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
}

/**
 * Runs `part` to its end, with its output appended to `logFile`. Rejects with
 * the end of its output if it fails.
 */
export function runPart(
  part: Part,
  args: readonly string[],
  logFile: string,
): Promise<void> {
  return new Promise((resolve, reject) => {
    fs.appendFileSync(logFile, `\n> ${part} ${args.join(' ')}\n`);
    const child = startPart(part, args);
    let tail = '';
    for (const stream of [child.stdout!, child.stderr!]) {
      stream.setEncoding('utf8');
      stream.on('data', (text: string) => {
        fs.appendFileSync(logFile, text);
        tail = (tail + text).slice(-2000);
      });
    }
    child.on('error', reject);
    child.on('close', code =>
      code === 0
        ? resolve()
        : reject(new Error(`${part} failed (exit ${code}):\n${tail}`)),
    );
  });
}
