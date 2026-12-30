// Turns an export into one zip: the JSON for restoring, plus a CSV per table for Excel.

export function toCsv(rows) {
  if (!rows.length) return '';
  const cell = (v) => {
    let s = String(v ?? '');
    // Text starting like a formula gets a leading ' so Excel does not run it.
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
  };
  const cols = Object.keys(rows[0]);
  // The BOM makes Excel read accents and Chinese correctly.
  return '\ufeff' + [cols, ...rows.map((r) => cols.map((c) => r[c]))].map((r) => r.map(cell).join(',')).join('\r\n');
}

function crc32(data) {
  let crc = ~0;
  for (const b of data) {
    crc ^= b;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc >>> 0;
}

// An uncompressed zip. files: { name: text }
export function zip(files) {
  const parts = [], directory = [];
  let offset = 0;
  const header = (size, fields) => {
    const view = new DataView(new ArrayBuffer(size));
    for (const [at, width, value] of fields) view[`setUint${width}`](at, value, true);
    return new Uint8Array(view.buffer);
  };
  for (const [fileName, text] of Object.entries(files)) {
    const name = new TextEncoder().encode(fileName), data = new TextEncoder().encode(text);
    // From byte 4 of the local header (6 of the directory entry): version, UTF-8 flag, method, time, date, crc, sizes, name length.
    const common = (at) => [[at, 16, 20], [at + 2, 16, 0x800], [at + 8, 16, 0x21], [at + 10, 32, crc32(data)],
      [at + 14, 32, data.length], [at + 18, 32, data.length], [at + 22, 16, name.length]];
    const local = header(30, [[0, 32, 0x04034b50], ...common(4)]);
    directory.push(header(46, [[0, 32, 0x02014b50], [4, 16, 20], ...common(6), [42, 32, offset]]), name);
    parts.push(local, name, data);
    offset += local.length + name.length + data.length;
  }
  const count = directory.length / 2, size = directory.reduce((n, d) => n + d.length, 0);
  const end = header(22, [[0, 32, 0x06054b50], [8, 16, count], [10, 16, count], [12, 32, size], [16, 32, offset]]);
  return new Blob([...parts, ...directory, end], { type: 'application/zip' });
}

export function backupZip(data) {
  const files = { 'stockroom-backup.json': JSON.stringify(data) };
  for (const [table, rows] of Object.entries(data.tables)) if (rows.length) files[`${table}.csv`] = toCsv(rows);
  return zip(files);
}
