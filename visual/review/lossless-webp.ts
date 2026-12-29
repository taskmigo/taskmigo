// Validate the WebP container, not visual similarity. Playwright owns decoding and pixel comparison.
export function isLosslessWebp(bytes: Buffer) {
  if (
    bytes.length < 20 ||
    bytes.toString("ascii", 0, 4) !== "RIFF" ||
    bytes.toString("ascii", 8, 12) !== "WEBP" ||
    bytes.readUInt32LE(4) !== bytes.length - 8
  ) {
    return false;
  }

  let offset = 12;
  let losslessChunks = 0;
  while (offset + 8 <= bytes.length) {
    const kind = bytes.toString("ascii", offset, offset + 4);
    const size = bytes.readUInt32LE(offset + 4);
    const start = offset + 8;
    const next = start + size + (size % 2);
    if (next > bytes.length || ["VP8 ", "ANIM", "ANMF", "ALPH"].includes(kind)) {
      return false;
    }
    if (kind === "VP8L") {
      if (size < 5 || bytes[start] !== 0x2f) {
        return false;
      }
      losslessChunks++;
    }
    offset = next;
  }

  return offset === bytes.length && losslessChunks === 1;
}
