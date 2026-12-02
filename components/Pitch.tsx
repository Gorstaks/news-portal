import { formationRows, type Lineup } from "@/lib/espn";

/** Vertical pitch. Goalkeeper at the bottom, attackers at the top. */
export default function Pitch({ lineup }: { lineup: Lineup }) {
  const starters = lineup.players.filter((p) => p.starter).sort((a, b) => a.place - b.place);
  const rows = formationRows(lineup.formation);
  if (starters.length !== 11 || rows.length === 0) return null;

  const W = 300;
  const H = 400;
  const dots: { x: number; y: number; name: string; jersey: string }[] = [];
  dots.push({ x: W / 2, y: H - 30, name: starters[0].name, jersey: starters[0].jersey });
  let idx = 1;
  rows.forEach((count, r) => {
    const y = H - 30 - ((r + 1) * (H - 60)) / (rows.length + 0.6);
    for (let i = 0; i < count; i++) {
      const p = starters[idx++];
      dots.push({ x: ((i + 1) * W) / (count + 1), y, name: p.name, jersey: p.jersey });
    }
  });

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="pitch" role="img" aria-label={`${lineup.team} ${lineup.formation}`}>
      <rect x="0" y="0" width={W} height={H} rx="8" fill="#2f7d3b" />
      <g stroke="#ffffff88" strokeWidth="1.5" fill="none">
        <rect x="8" y="8" width={W - 16} height={H - 16} />
        <line x1="8" y1={H / 2} x2={W - 8} y2={H / 2} />
        <circle cx={W / 2} cy={H / 2} r="32" />
        <rect x={W / 2 - 60} y="8" width="120" height="50" />
        <rect x={W / 2 - 60} y={H - 58} width="120" height="50" />
      </g>
      {dots.map((d, i) => (
        <g key={i}>
          <circle cx={d.x} cy={d.y} r="13" fill="#fff" stroke="#1a1a1a" strokeWidth="1.5" />
          <text x={d.x} y={d.y + 4} textAnchor="middle" fontSize="11" fontWeight="700" fill="#1a1a1a">
            {d.jersey}
          </text>
          <text x={d.x} y={d.y + 27} textAnchor="middle" fontSize="9.5" fill="#fff" stroke="#00000066" strokeWidth="2.5" paintOrder="stroke">
            {d.name.split(" ").slice(-1)[0]}
          </text>
        </g>
      ))}
    </svg>
  );
}
