import type { MinimapPoint, MinimapRacer } from '../game/types';

interface MinimapProps {
  path: MinimapPoint[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number } | null;
  racers: MinimapRacer[];
}

export function Minimap({ path, bounds, racers }: MinimapProps) {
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

  return (
    <div className="hud-surface rounded-xl p-2 w-[136px] h-[136px] flex items-center justify-center">
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full" aria-label="خريطة المسار">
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
        {/* Start/finish marker */}
        <circle
          cx={projectX(startPt.x)}
          cy={projectY(startPt.z)}
          r={3.8}
          fill="#f59e0b"
          stroke="#0b0d11"
          strokeWidth={1.2}
        />
        {/* Opponents */}
        {racers
          .filter((r) => !r.isPlayer)
          .map((r) => (
            <circle
              key={r.id}
              cx={projectX(r.x)}
              cy={projectY(r.z)}
              r={3.4}
              fill={r.color}
              stroke="#0b0d11"
              strokeWidth={1.1}
            />
          ))}
        {/* Player marker drawn on top */}
        {racers
          .filter((r) => r.isPlayer)
          .map((r) => (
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
