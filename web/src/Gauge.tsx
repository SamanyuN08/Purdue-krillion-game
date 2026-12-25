const MAX = 700;
const START = -130;
const SWEEP = 260;

const angle = (psi: number) => START + (psi / MAX) * SWEEP;

function point(degrees: number, radius: number) {
  const r = ((degrees - 90) * Math.PI) / 180;
  return { x: 200 + radius * Math.cos(r), y: 200 + radius * Math.sin(r) };
}

function arc(from: number, to: number, radius: number) {
  const a = point(angle(from), radius);
  const b = point(angle(to), radius);
  const large = angle(to) - angle(from) > 180 ? 1 : 0;
  return `M${a.x} ${a.y}A${radius} ${radius} 0 ${large} 1 ${b.x} ${b.y}`;
}

const TICKS = Array.from({ length: 36 }, (_, i) => i * 20);
const BOLTS = Array.from({ length: 12 }, (_, i) => point(i * 30 + 15, 181));

/** The boiler's pressure gauge. The needle shows the player's score so far. */
export function Gauge({ psi }: { psi: number }) {
  return (
    <svg className="gauge" viewBox="0 0 400 400" role="img" aria-label={`Pressure: ${psi} of ${MAX} psi`}>
      <defs>
        <linearGradient id="rim" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f0dfb4" />
          <stop offset=".45" stopColor="#c2a469" />
          <stop offset="1" stopColor="#6f5527" />
        </linearGradient>
        <linearGradient id="face" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fffaf0" />
          <stop offset="1" stopColor="#eadfc4" />
        </linearGradient>
      </defs>
      <circle cx="200" cy="200" r="196" fill="url(#rim)" />
      {BOLTS.map((b, i) => (
        <g key={i}>
          <circle cx={b.x + 1.5} cy={b.y + 1.5} r="6" fill="#4b3a1b" />
          <circle cx={b.x} cy={b.y} r="6" fill="#d9c08a" />
        </g>
      ))}
      <circle cx="200" cy="200" r="167" fill="#3b2e17" />
      <circle cx="200" cy="200" r="161" fill="url(#face)" />
      <path d={arc(600, 700, 146)} fill="none" stroke="#c8301c" strokeWidth="14" />
      {TICKS.map((t) => {
        const major = t % 100 === 0;
        const outer = point(angle(t), 153);
        const inner = point(angle(t), major ? 130 : 142);
        return (
          <line key={t} x1={outer.x} y1={outer.y} x2={inner.x} y2={inner.y} stroke="#15130f" strokeWidth={major ? 4 : 1.5} />
        );
      })}
      {TICKS.filter((t) => t % 100 === 0).map((t) => {
        const p = point(angle(t), 107);
        return (
          <text key={t} x={p.x} y={p.y + 8} textAnchor="middle" className="gauge-number">
            {t}
          </text>
        );
      })}
      <text x="200" y="298" textAnchor="middle" className="gauge-score">{psi}</text>
      <text x="200" y="322" textAnchor="middle" className="gauge-unit">psi</text>
      <g className="needle" style={{ transform: `rotate(${angle(psi)}deg)` }}>
        <path d="M194 232 L197 72 L200 58 L203 72 L206 232Z" fill="#c8301c" />
        <path d="M200 58 L203 72 L206 232 L200 232Z" fill="#8f1d0e" />
      </g>
      <circle cx="200" cy="200" r="17" fill="#15130f" />
      <circle cx="197" cy="197" r="6" fill="#5b5140" />
    </svg>
  );
}
