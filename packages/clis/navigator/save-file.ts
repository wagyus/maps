import crypto from 'node:crypto';
import zlib from 'node:zlib';

// Save files are encrypted with a fixed key that's the same for everyone.
const KEY = Buffer.from(
  '2a5fcb1791d22fb60245b3d8369ed0b2c27371563fbf1f3c9edf6b11825a5d0a',
  'hex',
);

/**
 * Returns the bank balance in the contents of a `game.sii` save file, or
 * `undefined` if there isn't one. Only reads as much of the file as needed.
 */
export function readBalance(file: Buffer): number | undefined {
  const data = decrypt(file);
  switch (data.toString('latin1', 0, 4)) {
    case 'BSII':
      return readBinaryBalance(data);
    case 'SiiN': {
      const match = /\bmoney_account:\s*(-?\d+)/.exec(data.toString('utf8'));
      return match ? Number(match[1]) : undefined;
    }
    default:
      throw new Error('unknown save file format');
  }
}

function decrypt(file: Buffer): Buffer {
  if (file.toString('latin1', 0, 4) !== 'ScsC') {
    return file;
  }
  // signature (4 bytes), HMAC (32), IV (16), uncompressed size (4), data
  const decipher = crypto.createDecipheriv(
    'aes-256-cbc',
    KEY,
    file.subarray(36, 52),
  );
  return zlib.inflateSync(
    Buffer.concat([decipher.update(file.subarray(56)), decipher.final()]),
  );
}

interface Structure {
  name: string;
  fields: { type: number; name: string }[];
}

/**
 * Binary files are a list of blocks: definitions of structures, and data that
 * follows an earlier definition. There are no block sizes, so everything ahead
 * of the balance has to be parsed.
 */
function readBinaryBalance(data: Buffer): number | undefined {
  const reader = new Reader(data);
  reader.skip(4);
  const version = reader.u32();
  const structures = new Map<number, Structure>();

  while (reader.hasMore()) {
    const blockType = reader.u32();
    if (blockType === 0) {
      if (reader.u8() === 0) {
        // marks the end of the file.
        return undefined;
      }
      const id = reader.u32();
      const structure: Structure = { name: reader.string(), fields: [] };
      for (let type = reader.u32(); type !== 0; type = reader.u32()) {
        structure.fields.push({ type, name: reader.string() });
        if (type === 0x37) {
          // the possible values of an enum
          reader.repeat(() => {
            reader.skip(4);
            reader.string();
          });
        }
      }
      structures.set(id, structure);
      continue;
    }

    const structure = structures.get(blockType);
    if (!structure) {
      throw new Error(`unknown structure ${blockType}`);
    }
    reader.id();
    for (const { type, name } of structure.fields) {
      if (structure.name === 'bank' && name === 'money_account') {
        return reader.i64();
      }
      reader.skipValue(type, version);
    }
  }
  return undefined;
}

const VALUE_SIZES: Record<number, number> = {
  0x03: 8, // token
  0x05: 4, // float
  0x07: 8, // 2 floats
  0x09: 12, // 3 floats
  0x11: 12, // 3 integers
  0x17: 16, // 4 floats
  0x25: 4, // int32
  0x27: 4, // uint32
  0x29: 2, // int16
  0x2b: 2, // uint16
  0x2f: 4, // uint32
  0x31: 8, // int64
  0x33: 8, // uint64
  0x35: 1, // boolean
  0x37: 4, // enum
};

class Reader {
  private offset = 0;

  constructor(private readonly data: Buffer) {}

  hasMore(): boolean {
    return this.offset < this.data.length;
  }

  skip(bytes: number): void {
    this.offset += bytes;
    if (this.offset > this.data.length) {
      throw new Error('unexpected end of save file');
    }
  }

  u8(): number {
    this.skip(1);
    return this.data.readUInt8(this.offset - 1);
  }

  u32(): number {
    this.skip(4);
    return this.data.readUInt32LE(this.offset - 4);
  }

  i64(): number {
    this.skip(8);
    return Number(this.data.readBigInt64LE(this.offset - 8));
  }

  string(): string {
    const length = this.u32();
    this.skip(length);
    return this.data.toString('utf8', this.offset - length, this.offset);
  }

  id(): void {
    const parts = this.u8();
    this.skip(parts === 0xff ? 8 : parts * 8);
  }

  repeat(read: () => void): void {
    const count = this.u32();
    for (let i = 0; i < count; i++) {
      read();
    }
  }

  skipValue(type: number, version: number): void {
    switch (type) {
      case 0x01:
        this.string();
        return;
      case 0x19: // placement
        this.skip(version === 1 ? 28 : 32);
        return;
      case 0x39:
      case 0x3b:
      case 0x3d:
        this.id();
        return;
    }
    const size = VALUE_SIZES[type];
    if (size != null) {
      this.skip(size);
    } else if (type % 2 === 0) {
      // even types are lists of the type before them.
      this.repeat(() => this.skipValue(type - 1, version));
    } else {
      throw new Error(`unknown value type 0x${type.toString(16)}`);
    }
  }
}
