/* A zip of a few small text files, stored without compression, so that a kit's
   two files are one download. The demo uses it too. */

function crc32(bytes: Uint8Array): number {
  let crc = ~0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc >>> 0;
}

export function zip(files: { name: string; contents: string }[]): Blob {
  const out: Uint8Array<ArrayBuffer>[] = [];
  const directory: Uint8Array<ArrayBuffer>[] = [];
  const sizeOf = (parts: Uint8Array[]) => parts.reduce((sum, part) => sum + part.length, 0);
  /** Numbers as [value, bytes], little end first. */
  const record = (fields: [number, number][]) =>
    Uint8Array.from(fields.flatMap(([value, size]) => Array.from({ length: size }, (_, i) => (value >>> (8 * i)) & 255)));

  for (const file of files) {
    const name = new TextEncoder().encode(file.name);
    const data = new TextEncoder().encode(file.contents);
    /* version, utf-8 names, stored, 1 Jan 2026, checksum, sizes, name, no extra */
    const about: [number, number][] = [
      [20, 2], [0x800, 2], [0, 2], [0, 2], [((2026 - 1980) << 9) | (1 << 5) | 1, 2],
      [crc32(data), 4], [data.length, 4], [data.length, 4], [name.length, 2], [0, 2]
    ];
    directory.push(record([[0x02014b50, 4], [20, 2], ...about, [0, 2], [0, 2], [0, 2], [0, 4], [sizeOf(out), 4]]), name);
    out.push(record([[0x04034b50, 4], ...about]), name, data);
  }
  const end = record([
    [0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [sizeOf(directory), 4], [sizeOf(out), 4], [0, 2]
  ]);
  return new Blob([...out, ...directory, end], { type: "application/zip" });
}

export function saveAs(name: string, blob: Blob): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  /* Not synchronously: revoking in the same tick races the download. */
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
