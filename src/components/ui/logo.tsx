/** Marca Eixo: só linha, arco e ponto, sempre de ponta redonda. O x são dois arcos de costas; o espaço entre eles é o eixo. */
const WIDTH = 372.2;
const ION = "var(--ion, #006f6c)";

/** Nome desenhado. `height` é a altura das letras, sem contar o pingo do i. */
export function Logo({ height = 19, label, className }: { height?: number; label?: string; className?: string }) {
  const k = height / 114;
  return (
    <svg width={(WIDTH + 16) * k} height={157.5 * k} viewBox={`-8 -49.5 ${WIDTH + 16} 157.5`} fill="none" stroke="currentColor" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" className={className} {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      <path d="M0 50H100A50 50 0 1 0 88.3 82.14M139 0V100M171 0A58 58 0 0 1 171 100" />
      <circle cx="139" cy="-39" r="9.5" fill="currentColor" stroke="none" />
      <path d="M247.2 0A58 58 0 0 0 247.2 100" style={{ stroke: ION }} />
      <circle cx="322.2" cy="50" r="50" />
    </svg>
  );
}

/** Símbolo sozinho, para espaços estreitos. */
export const Symbol = ({ size = 28 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="4 4 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" aria-hidden>
    <path d="M8.26 7A10.4 10.4 0 0 1 8.26 25" /><path d="M23.74 7A10.4 10.4 0 0 0 23.74 25" style={{ stroke: ION }} />
  </svg>
);
