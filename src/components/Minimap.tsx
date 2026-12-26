import type { MinimapPoint, MinimapRacer } from '../game/types';

interface MinimapProps {
  path: MinimapPoint[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number } | null;
  racers: MinimapRacer[];
  label?: string;
}

export function Minimap({ path, bounds, racers, label = 'Minimap' }: MinimapProps) {
  if (!bounds || path.length < 3) return null;

  const size = 128;
  const pad = 16;
  const spanX = Math.max(1, bounds.maxX - bounds.minX);
  const spanZ = Math.max(1, bounds.maxZ - bounds.minZ);
  const scale = (size - pad * 2) / Math.max(spanX, spanZ);
  const offsetX = (size - spanX * scale) * 0.5;
  const offsetZ = (size - spanZ * scale) * 0.5;

  const projectX = (x: number) => offsetX + (x - bounds.minX) * scale;
  const projectY = (z: number) => offsetZ + (z - bounds.minZ) * scale;

  const dAttr =
    path
      .map((pt, i) => `${i === 0 ? 'M' : 'L'}${projectX(pt.x).toFixed(1)},${projectY(pt.z).toFixed(1)}`)
      .join(' ') + ' Z';

  const startPt = path[0];
  const traffic = racers.filter((r) => r.role === 'traffic');
  const aiRacers = racers.filter((r) => r.role === 'ai');
  const police = racers.filter((r) => r.role === 'police');
  const players = racers.filter((r) => r.isPlayer);

  return (
    <div className="hud-surface rounded-xl p-1.5 w-[108px] h-[108px] sm:w-[136px] sm:h-[136px] flex items-center justify-center">
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full" aria-label={label}>
        <path
          d={dAttr}
          fill="none"
          stroke="rgba(255,255,255,0.16)"
          strokeWidth={8}
          strokeLinejoin="round"
        />
        <path
          d={dAttr}
          fill="none"
          stroke="rgba(226,232,240,0.88)"
          strokeWidth={2.6}
          strokeLinejoin="round"
        />
        <circle
          cx={projectX(startPt.x)}
          cy={projectY(startPt.z)}
          r={3.8}
          fill="#f59e0b"
          stroke="#0b0d11"
          strokeWidth={1.2}
        />
        {traffic.map((r) => (
          <circle
            key={r.id}
            cx={projectX(r.x)}
            cy={projectY(r.z)}
            r={2.2}
            fill="#94a3b8"
            opacity={0.78}
          />
        ))}
        {aiRacers.map((r) => (
          <circle
            key={r.id}
            cx={projectX(r.x)}
            cy={projectY(r.z)}
            r={3.5}
            fill={r.color}
            stroke="#0b0d11"
            strokeWidth={1.1}
          />
        ))}
        {police.map((r) => (
          <g key={r.id}>
            <circle
              cx={projectX(r.x)}
              cy={projectY(r.z)}
              r={5.2}
              fill="rgba(239,68,68,0.28)"
              stroke="#60a5fa"
              strokeWidth={1}
            />
            <circle
              cx={projectX(r.x)}
              cy={projectY(r.z)}
              r={3.4}
              fill="#ef4444"
              stroke="#ffffff"
              strokeWidth={1.1}
            />
          </g>
        ))}
        {players.map((r) => (
          <circle
            key={r.id}
            cx={projectX(r.x)}
            cy={projectY(r.z)}
            r={5}
            fill={r.color}
            stroke="#ffffff"
            strokeWidth={1.8}
          />
        ))}
      </svg>
    </div>
  );
}
