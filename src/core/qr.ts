import qrcode from 'qrcode-generator';

/** Light modules a reader needs around the code, on every side (ISO/IEC 18004). */
export const QUIET_ZONE = 4;

/** A run of dark modules in one row; positions already count the quiet zone. */
export interface QrRun {
  x: number;
  y: number;
  length: number;
}

export interface Qr {
  /** Modules on a side, quiet zone included. */
  size: number;
  runs: QrRun[];
}

/** The QR code of `text` (#324), made on the device: the smallest version that holds it, error correction M. */
export function makeQr(text: string): Qr {
  const code = qrcode(0, 'M');
  code.addData(text);
  code.make();
  const n = code.getModuleCount();
  const runs: QrRun[] = [];
  for (let y = 0; y < n; y++) {
    let x = 0;
    while (x < n) {
      if (!code.isDark(y, x)) {
        x++;
        continue;
      }
      const from = x;
      while (x < n && code.isDark(y, x)) x++;
      runs.push({ x: from + QUIET_ZONE, y: y + QUIET_ZONE, length: x - from });
    }
  }
  return { size: n + 2 * QUIET_ZONE, runs };
}

/** The dark modules as one SVG path, in a `0 0 size size` view box. */
export function qrPath(qr: Qr): string {
  return qr.runs.map(({ x, y, length }) => `M${x} ${y}h${length}v1h-${length}z`).join('');
}
