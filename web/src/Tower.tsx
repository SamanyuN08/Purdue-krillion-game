const BOTTOM = 540;
const TOP = 196;
const y = (points: number) => BOTTOM - (points / 100) * (BOTTOM - TOP);

const MARKS = [10, 25, 45, 65, 85, 100];
const BULBS = Array.from({ length: 15 }, (_, i) => Math.round((i / 14) * 100));
const STARS = [[38, 60], [92, 132], [61, 214], [120, 40], [318, 52], [372, 118], [340, 196], [396, 30], [20, 150]];
const RAYS = [-70, -45, -20, 20, 45, 70, 110, -110];

/**
 * A carnival strength tester built into a campus bell tower. The puck flies as high as the
 * last answer scored, and a 100-point answer rings the bell.
 */
export function Tower({ points, struck }: { points: number; struck: boolean }) {
  const rang = struck && points === 100;
  return (
    <svg
      className={`tower ${struck ? "struck" : ""} ${rang ? "rang" : ""}`}
      viewBox="0 0 420 640"
      preserveAspectRatio="xMidYMax meet"
      role="img"
      aria-label={struck ? `The puck hit ${points} out of 100${rang ? " and rang the bell" : ""}.` : "A bell tower strength tester"}
    >
      {STARS.map(([cx, cy], i) => <circle key={i} cx={cx} cy={cy} r={i % 3 ? 1.6 : 2.6} fill="#ffe9b0" />)}
      <circle cx="210" cy="470" r="168" fill="#f58b4c" />
      <circle cx="210" cy="470" r="128" fill="#fbb04c" />

      <g fill="#5a2a55">
        <path d="M-200 640V500h70v-34h60v34h50v-52l34-26 34 26v52h72v140Z" />
        <path d="M620 640V492h-92v-30h-54v30h-46v-20h-50v20h-74v148Z" />
      </g>
      <g fill="#33193f">
        <path d="M-200 640v-74c40-34 74-20 92-4 22-30 62-24 76 2 20-24 58-20 68 8 22-16 54-6 60 24v44Z" />
        <path d="M620 640v-80c-30-30-70-22-86 2-20-28-62-22-74 6-24-22-58-14-66 12-24-14-52-2-58 26v34Z" />
      </g>

      {/* shaft */}
      <path d="M138 584V176h144v408Z" fill="#b5402c" />
      <path d="M250 584V176h32v408Z" fill="#842a22" />
      <path d="M138 176h8v408h-8Z" fill="#d8644a" />
      <g stroke="#93301f" strokeWidth="2">
        {Array.from({ length: 19 }, (_, i) => (
          <path key={i} d={`M${i % 2 ? 148 : 156} ${196 + i * 20}h12M${i % 2 ? 256 : 264} ${196 + i * 20}h12`} />
        ))}
      </g>

      {/* belfry */}
      <path d="M126 176h168v-14H126Z" fill="#f4dca4" />
      <path d="M262 176h32v-14h-32Z" fill="#c9a765" />
      <path d="M138 162V74h144v88Z" fill="#b5402c" />
      <path d="M250 162V74h32v88Z" fill="#842a22" />
      <path d="M164 162v-42a46 46 0 0 1 92 0v42Z" fill="#2a1436" />
      <path d="M126 74h168V60H126Z" fill="#f4dca4" />
      <path d="M262 74h32V60h-32Z" fill="#c9a765" />
      <path d="M136 60 210 4l74 56Z" fill="#35564f" />
      <path d="M210 4l74 56h-44Z" fill="#213b37" />

      <g className="bell">
        <path d="M207 80h6v14h-6Z" fill="#8a6420" />
        <path d="M210 90c20 0 24 16 26 34 1 10 6 14 10 20h-72c4-6 9-10 10-20 2-18 6-34 26-34Z" fill="#f2b632" />
        <path d="M218 91c14 4 17 17 18 33 1 10 6 14 10 20h-22c2-18 1-38-6-53Z" fill="#bd7f1c" />
        <circle cx="210" cy="149" r="7" fill="#8a6420" />
      </g>
      <g className="rays" stroke="#fff3cf" strokeWidth="7" strokeLinecap="round">
        {RAYS.map((a) => <path key={a} d="M210 18V-8" transform={`rotate(${a} 210 122)`} />)}
      </g>

      {/* score board */}
      <path d="M166 566V184h78v382Z" fill="#17120f" />
      <path d="M172 560V190h66v370Z" fill="#fbf0d2" />
      <path d="M172 268V190h66v78Z" fill="#f2b632" />
      <path d="M200 552V196h10v356Z" fill="#17120f" />
      {MARKS.map((m) => (
        <g key={m}>
          <path d={`M210 ${y(m)}h8`} stroke="#17120f" strokeWidth="3" />
          <text x="236" y={y(m) + 5} textAnchor="end" className="mark">{m === 100 ? "" : m}</text>
        </g>
      ))}
      {BULBS.map((b) => (
        <circle key={b} cx="184" cy={y(b)} r="5" className={struck && points > 0 && b <= points ? "bulb on" : "bulb"} style={{ transitionDelay: `${b * 6}ms` }} />
      ))}
      <g className="puck" style={{ transform: `translateY(${y(struck ? points : 0)}px)` }}>
        <rect x="191" y="-9" width="28" height="18" rx="5" fill="#17120f" />
        <rect x="194" y="-6" width="22" height="7" rx="3" fill="#e4472e" />
      </g>

      {/* ground, pad and hammer */}
      <path d="M-200 640v-44h820v44Z" fill="#1d0f26" />
      <path d="M120 598v-20h180v20Z" fill="#f4dca4" />
      <path d="M262 598v-20h38v20Z" fill="#c9a765" />
      <path d="M176 578v-10h68v10Z" fill="#e4472e" />
      <g className="hammer">
        <path d="M238 552 356 588l-4 12-118-36Z" fill="#d9a45b" />
        <path d="m238 552 118 36-2 6-118-36Z" fill="#f0c888" />
        <path d="m214 520 38 12-20 62-38-12Z" fill="#4a4550" />
        <path d="m214 520 38 12-5 15-38-12Z" fill="#8d8797" />
      </g>
    </svg>
  );
}
