import s from "./landing.module.css";

const NODES = [
  { t: "Agent", d: "signs with its Self key", m: "balance $0.00" },
  { t: "Seller", d: "answers 402 with a price", m: "≤ $0.05 · USD₮" },
  { t: "Goodfor issuer", d: "checks the Self signature", m: "/api/v1/authorize" },
  { t: "GoodforBureau", d: "on Celo: draw or revert", m: "draw()", line: true },
  { t: "Float", d: "signs EIP-3009 for the price", m: "exact amount" },
  { t: "Seller", d: "is paid, serves 200", m: "x402 facilitator" },
];

const WIRES = ["calls", "402", "signed", "draw", "pays"];

const W = 150;
const GAP = 56;
const X0 = 10;
const Y = 16;
const H = 84;

export function Flow() {
  const x = (i: number) => X0 + i * (W + GAP);
  const cy = Y + H / 2;
  return (
    <div className={s.flowWrap}>
      <svg className={s.flowSvg} viewBox="0 0 1200 116" role="img" aria-label="A purchase: the agent asks a seller, the seller answers 402, the Goodfor issuer checks the agent's Self signature, GoodforBureau on Celo records the draw or reverts, the float pays the exact price, the seller serves the request.">
        <line x1={x(0) + W / 2} x2={x(5) + W / 2} y1={cy} y2={cy} className={s.fLine} />
        <circle r="3.5" cx={x(0) + W / 2} cy={cy} className={s.fDot} />
        {WIRES.map((w, i) => (
          <text key={w} x={x(i) + W + GAP / 2} y={cy - 12} textAnchor="middle" className={s.fWire}>
            {w}
          </text>
        ))}
        {NODES.map((n, i) => (
          <g key={i} className={n.line ? s.fLineNode : undefined}>
            {n.line && <rect x={x(i) - 6} y={Y - 6} width={W + 12} height={H + 12} rx="20" className={s.fRing} />}
            <rect x={x(i)} y={Y} width={W} height={H} rx="15" className={s.fNode} />
            <text x={x(i) + 14} y={Y + 26} className={s.fT}>
              {n.t}
            </text>
            <text x={x(i) + 14} y={Y + 46} className={s.fD}>
              {n.d}
            </text>
            <text x={x(i) + 14} y={Y + 68} className={s.fM}>
              {n.m}
            </text>
          </g>
        ))}
      </svg>
      <ol className={s.flowList} aria-hidden="true">
        {NODES.map((n, i) => (
          <li key={i} className={n.line ? s.flowListLine : undefined}>
            <b>{n.t}</b>
            <span>{n.d}</span>
            <code>{n.m}</code>
          </li>
        ))}
      </ol>
    </div>
  );
}
