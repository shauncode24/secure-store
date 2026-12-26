import qrcode from 'qrcode-generator';
import styles from './Qr.module.css';

const QUIET = 4;

export function QrCode({ text, label }: { text: string; label: string }) {
  const qr = qrcode(0, 'M');
  qr.addData(text, 'Alphanumeric');
  qr.make();
  const n = qr.getModuleCount();
  let path = '';
  for (let row = 0; row < n; row++) {
    for (let col = 0; col < n; col++) {
      if (qr.isDark(row, col)) path += `M${String(col)} ${String(row)}h1v1h-1z`;
    }
  }
  const size = n + 2 * QUIET;
  return (
    <svg
      className={styles.code}
      viewBox={`${String(-QUIET)} ${String(-QUIET)} ${String(size)} ${String(size)}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={label}
    >
      <rect className={styles.light} x={-QUIET} y={-QUIET} width={size} height={size} />
      <path className={styles.dark} d={path} />
    </svg>
  );
}
