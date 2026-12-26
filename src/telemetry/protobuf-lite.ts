// Minimal zero-dependency protobuf wire reader for read-only Antigravity trajectory metadata.
type Field = number | Buffer;
export type Fields = Map<number, Field[]>;

export function decodeFields(bytes: Uint8Array): Fields {
  const data = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes || []);
  const result: Fields = new Map();
  let offset = 0;

  const readVarint = () => {
    let value = 0n;
    for (let shift = 0n; shift < 70n && offset < data.length; shift += 7n) {
      const byte = data[offset++];
      value |= BigInt(byte & 0x7f) << shift;
      if ((byte & 0x80) === 0) return value;
    }
    throw new Error('Invalid protobuf varint');
  };

  while (offset < data.length) {
    const key = Number(readVarint());
    const number = key >>> 3;
    const wire = key & 7;
    if (!number) throw new Error('Invalid protobuf field number');
    let value: Field;
    if (wire === 0) {
      value = Number(BigInt.asIntN(64, readVarint()));
    } else if (wire === 1 || wire === 2 || wire === 5) {
      const length = wire === 2 ? Number(readVarint()) : wire === 1 ? 8 : 4;
      if (length < 0 || offset + length > data.length) {
        throw new Error('Truncated protobuf payload');
      }
      value = data.subarray(offset, offset + length);
      offset += length;
    } else {
      throw new Error(`Unsupported protobuf wire type: ${wire}`);
    }
    let list = result.get(number);
    if (!list) {
      list = [];
      result.set(number, list);
    }
    list.push(value);
  }
  return result;
}

export function firstField(map: Fields, number: number, fallback: Field | null = null): Field | null {
  if (!map) return fallback;
  const list = map.get(number);
  return list && list.length > 0 ? list[0] : fallback;
}

export function fieldNumber(map: Fields, number: number) {
  const raw = firstField(map, number);
  return typeof raw === 'number' ? raw : 0;
}

export function nestedFields(map: Fields, number: number): Fields {
  const raw = firstField(map, number);
  if (!raw || typeof raw === 'number') return new Map();
  return decodeFields(raw);
}

export function fieldString(map: Fields, number: number) {
  const raw = firstField(map, number);
  if (!raw || typeof raw === 'number') return '';
  return Buffer.from(raw).toString('utf8');
}
