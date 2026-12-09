import { useMemo } from 'react';
import { encodeQr } from '../lib/qr';

/** Draws a QR code as one SVG path, so it stays sharp at any size. */
export function QrCode({ value, size = 232 }: { value: string; size?: number }) {
  const { path, count } = useMemo(() => {
    const grid = encodeQr(value);
    let d = '';
    grid.forEach((row, y) => {
      let x = 0;
      while (x < row.length) {
        if (!row[x]) { x++; continue; }
        let end = x;
        while (end < row.length && row[end]) end++;
        d += `M${x + 4} ${y + 4}h${end - x}v1h-${end - x}z`;
        x = end;
      }
    });
    return { path: d, count: grid.length + 8 };
  }, [value]);
  return (
    <svg viewBox={`0 0 ${count} ${count}`} width={size} height={size} role="img" aria-label="Your contact code" shapeRendering="crispEdges">
      <rect width={count} height={count} fill="#fff" />
      <path d={path} fill="#0f2a3d" />
    </svg>
  );
}
