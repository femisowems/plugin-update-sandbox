/** Pure archive primitives (no fs): stored ZIP writer + ustar tar writer/reader.
 * Compression (gzip) is applied by the caller via Node zlib in main. */

export interface ArchiveEntry { name: string; data: Uint8Array; mode?: number; mtime?: number; }

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
export function crc32(data: Uint8Array): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC_TABLE[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const enc = new TextEncoder();
/** Stored (uncompressed) ZIP — valid for `wp plugin install <zip>`. */
export function createZip(entries: ArchiveEntry[]): Uint8Array {
  const chunks: Uint8Array[] = []; const central: Uint8Array[] = []; let offset = 0;
  for (const e of entries) {
    const name = enc.encode(e.name.replace(/\\/g, '/'));
    const crc = crc32(e.data); const size = e.data.length;
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true); local.setUint16(4, 20, true);
    local.setUint16(8, 0, true); // stored
    local.setUint32(14, crc, true); local.setUint32(18, size, true); local.setUint32(22, size, true);
    local.setUint16(26, name.length, true);
    chunks.push(new Uint8Array(local.buffer), name, e.data);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true);
    cen.setUint32(16, crc, true); cen.setUint32(20, size, true); cen.setUint32(24, size, true);
    cen.setUint16(28, name.length, true); cen.setUint32(42, offset, true);
    central.push(new Uint8Array(cen.buffer), name);
    offset += 30 + name.length + size;
  }
  const centralSize = central.reduce((n, c) => n + c.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true); end.setUint16(10, entries.length, true);
  end.setUint32(12, centralSize, true); end.setUint32(16, offset, true);
  const all = [...chunks, ...central, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((n, c) => n + c.length, 0));
  let pos = 0; for (const c of all) { out.set(c, pos); pos += c.length; }
  return out;
}

function tarHeader(name: string, size: number, mode: number, mtime: number): Uint8Array {
  const h = new Uint8Array(512);
  const put = (s: string, off: number, len: number) => h.set(enc.encode(s).subarray(0, len), off);
  let prefix = ''; let short = name;
  if (name.length > 100) {
    const cut = name.lastIndexOf('/', name.length - 1);
    // find split where suffix <=100 and prefix <=155
    for (let i = name.length - 1; i > 0; i--) {
      if (name[i] === '/' && name.length - i - 1 <= 100 && i <= 155) { prefix = name.slice(0, i); short = name.slice(i + 1); break; }
    }
    void cut;
    if (!prefix) throw new Error(`Path too long for tar: ${name}`);
  }
  put(short, 0, 100);
  put(mode.toString(8).padStart(7, '0') + '\0', 100, 8);
  put('0000000\0', 108, 8); put('0000000\0', 116, 8);
  put(size.toString(8).padStart(11, '0') + ' ', 124, 12);
  put(mtime.toString(8).padStart(11, '0') + ' ', 136, 12);
  h.fill(0x20, 148, 156); h[156] = 0x30; // typeflag '0'
  put('ustar\0', 257, 6); put('00', 263, 2);
  if (prefix) put(prefix, 345, 155);
  let sum = 0; for (const b of h) sum += b;
  put(sum.toString(8).padStart(6, '0') + '\0 ', 148, 8);
  return h;
}

export function createTar(entries: ArchiveEntry[]): Uint8Array {
  const chunks: Uint8Array[] = [];
  for (const e of entries) {
    chunks.push(tarHeader(e.name.replace(/\\/g, '/'), e.data.length, e.mode ?? 0o644, e.mtime ?? 0));
    chunks.push(e.data);
    const pad = (512 - (e.data.length % 512)) % 512;
    if (pad) chunks.push(new Uint8Array(pad));
  }
  chunks.push(new Uint8Array(1024));
  const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let pos = 0; for (const c of chunks) { out.set(c, pos); pos += c.length; }
  return out;
}

export function parseTar(data: Uint8Array): ArchiveEntry[] {
  const dec = new TextDecoder(); const out: ArchiveEntry[] = [];
  const str = (off: number, len: number) => dec.decode(data.subarray(off, off + len)).replace(/\0.*$/, '');
  for (let off = 0; off + 512 <= data.length;) {
    if (data.subarray(off, off + 512).every((b) => b === 0)) break;
    const name = str(off, 100); const prefix = str(off + 345, 155);
    const size = parseInt(str(off + 124, 12).trim() || '0', 8);
    const type = String.fromCharCode(data[off + 156] || 0x30);
    if ((type === '0' || type === '\0') && name) {
      out.push({ name: prefix ? `${prefix}/${name}` : name, data: data.slice(off + 512, off + 512 + size) });
    }
    off += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}

/** Reject archive entries that would escape the destination (zip/tar slip). */
export function isSafeArchivePath(name: string): boolean {
  const n = name.replace(/\\/g, '/');
  return !!n && !n.startsWith('/') && !/^[a-zA-Z]:/.test(n)
    && n.split('/').every((p) => p !== '..');
}
