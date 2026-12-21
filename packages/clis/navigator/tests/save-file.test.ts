import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import { createBalanceReader } from '../balance-reader';
import { readBalance } from '../save-file';

const u32 = (n: number) => {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(n);
  return b;
};
const i64 = (n: number) => {
  const b = Buffer.alloc(8);
  b.writeBigInt64LE(BigInt(n));
  return b;
};
const str = (s: string) => Buffer.concat([u32(s.length), Buffer.from(s)]);
const namelessId = Buffer.from([0xff, 1, 2, 3, 4, 5, 6, 7, 8]);

const binarySave = (balance: number) =>
  Buffer.concat([
    Buffer.from('BSII'),
    u32(2),
    // economy: a string, a list of int32s, and an enum
    ...[u32(0), Buffer.from([1]), u32(1), str('economy')],
    ...[u32(0x01), str('name'), u32(0x26), str('list')],
    ...[u32(0x37), str('mode'), u32(1), u32(7), str('easy'), u32(0)],
    ...[u32(1), namelessId, str('abc'), u32(2), u32(5), u32(6), u32(7)],
    // bank
    ...[u32(0), Buffer.from([1]), u32(2), str('bank')],
    ...[u32(0x31), str('money_account'), u32(0)],
    ...[u32(2), namelessId, i64(balance)],
  ]);

const encrypt = (data: Buffer) => {
  const key = Buffer.from(
    '2a5fcb1791d22fb60245b3d8369ed0b2c27371563fbf1f3c9edf6b11825a5d0a',
    'hex',
  );
  const iv = Buffer.alloc(16, 3);
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  return Buffer.concat([
    Buffer.from('ScsC'),
    Buffer.alloc(32),
    iv,
    u32(data.length),
    cipher.update(zlib.deflateSync(data)),
    cipher.final(),
  ]);
};

describe('readBalance', () => {
  it('reads binary, encrypted, and text saves', () => {
    expect(readBalance(binarySave(53_868))).toBe(53_868);
    expect(readBalance(encrypt(binarySave(-500)))).toBe(-500);
    expect(readBalance(Buffer.from('SiiNunit {\n money_account: 42\n}'))).toBe(
      42,
    );
  });

  it('throws when a save is cut off', () => {
    expect(() => readBalance(binarySave(1).subarray(0, 60))).toThrow();
  });
});

describe('createBalanceReader', () => {
  it('uses the newest save, and keeps the balance if a save is unreadable', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'balance-reader-test-'));
    const write = (save: string, data: Buffer, time: number) => {
      const saveDir = path.join(dir, 'profile', 'save', save);
      fs.mkdirSync(saveDir, { recursive: true });
      fs.writeFileSync(path.join(saveDir, 'game.sii'), data);
      fs.utimesSync(path.join(saveDir, 'game.sii'), time, time);
    };
    try {
      const onError = vi.fn();
      const reader = createBalanceReader({
        getProfileDirs: () => Promise.resolve([dir, path.join(dir, 'none')]),
        onError,
      });
      await reader.update('ats');
      expect(reader.read()).toBeUndefined();

      write('new', encrypt(binarySave(200)), 2000);
      write('old', encrypt(binarySave(100)), 1000);
      await reader.update('ats');
      expect(reader.read()).toMatchObject({ balance: 200, savedAt: 2000_000 });

      write('newer', Buffer.from('ScsC'), 3000);
      await reader.update('ats');
      expect(onError).toHaveBeenCalledOnce();
      expect(reader.read()?.balance).toBe(200);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
