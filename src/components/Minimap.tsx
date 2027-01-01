import { HERO_PORTRAITS } from '../game/portraits';
import type { MinimapEntity, MinimapVisionCircle } from '../game/types';

interface MinimapProps {
  entities: MinimapEntity[];
  visionCircles?: MinimapVisionCircle[];
  size?: number;
}

const HERO_INNER_R = 4.1;
const PLAYER_INNER_R = 5.1;

export function Minimap({ entities, visionCircles = [], size = 152 }: MinimapProps) {
  const drones: MinimapEntity[] = [];
  const camps: MinimapEntity[] = [];
  const buffs: MinimapEntity[] = [];
  const bosses: MinimapEntity[] = [];
  const minions: MinimapEntity[] = [];
  const towers: MinimapEntity[] = [];
  const nexuses: MinimapEntity[] = [];
  const revives: MinimapEntity[] = [];
  const heroes: MinimapEntity[] = [];
  const players: MinimapEntity[] = [];

  for (const e of entities) {
    switch (e.kind) {
      case 'drone':
        drones.push(e);
        break;
      case 'camp':
        camps.push(e);
        break;
      case 'buff':
        buffs.push(e);
        break;
      case 'boss':
        bosses.push(e);
        break;
      case 'minion':
        minions.push(e);
        break;
      case 'tower':
        towers.push(e);
        break;
      case 'nexus':
        nexuses.push(e);
        break;
      case 'revive':
        revives.push(e);
        break;
      case 'player':
        players.push(e);
        break;
      default:
        heroes.push(e);
        break;
    }
  }

  const renderHeroBadge = (e: MinimapEntity, isPlayer: boolean) => {
    const cx = e.x * 100;
    const cy = e.y * 100;
    const innerR = isPlayer ? PLAYER_INNER_R : HERO_INNER_R;
    const clipId = isPlayer ? 'mm-clip-player' : 'mm-clip-hero';
    const ringCol = isPlayer ? '#fde047' : e.team === 'blue' ? '#38bdf8' : '#f87171';
    const portrait = e.heroId ? HERO_PORTRAITS[e.heroId] : null;
    const deg = (-(e.yaw ?? 0) * 180) / Math.PI;
    const cloaked = Boolean(e.cloaked);

    return (
      <g key={e.id} transform={`translate(${cx}, ${cy})`} opacity={cloaked ? 0.58 : 1}>
        {/* Rotating directional arrow for the player */}
        {isPlayer && (
          <g transform={`rotate(${deg})`}>
            <polygon
              points={`0,${-(innerR + 3.4)} 2.1,${-(innerR + 0.5)} -2.1,${-(innerR + 0.5)}`}
              fill="#fde047"
              stroke="#0f172a"
              strokeWidth="0.6"
              strokeLinejoin="round"
            />
          </g>
        )}

        {/* Outer dark backing for separation over lanes & grass */}
        <circle cx="0" cy="0" r={innerR + 0.9} fill="#0f172a" />

        {/* Cropped circular portrait (falls back to team color if heroId missing) */}
        {portrait ? (
          <g clipPath={`url(#${clipId})`}>
            <circle cx="0" cy="0" r={innerR} fill={portrait.bg} />
            <svg
              x={-innerR}
              y={-innerR}
              width={innerR * 2}
              height={innerR * 2}
              viewBox={portrait.viewBox}
              preserveAspectRatio="xMidYMid slice"
            >
              <image href={portrait.href} width={portrait.width} height={portrait.height} />
            </svg>
          </g>
        ) : (
          <circle cx="0" cy="0" r={innerR} fill={ringCol} />
        )}

        {/* Crisp team/player ring (dashed cyan tint when cloaked) */}
        <circle
          cx="0"
          cy="0"
          r={innerR + 0.15}
          fill="none"
          stroke={cloaked ? '#22d3ee' : ringCol}
          strokeWidth={isPlayer ? 1.1 : 0.85}
          strokeDasharray={cloaked ? '2.2 1.4' : undefined}
        />
      </g>
    );
  };

  return (
    <div
      className="relative rounded-xl border border-slate-600/80 bg-[#1e2f24] overflow-hidden shadow-lg"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 100 100" className="w-full h-full block">
        <defs>
          <clipPath id="mm-clip-hero">
            <circle cx="0" cy="0" r={HERO_INNER_R} />
          </clipPath>
          <clipPath id="mm-clip-player">
            <circle cx="0" cy="0" r={PLAYER_INNER_R} />
          </clipPath>
          <radialGradient id="mm-vision-cutout">
            <stop offset="0%" stopColor="black" stopOpacity="1" />
            <stop offset="72%" stopColor="black" stopOpacity="1" />
            <stop offset="100%" stopColor="black" stopOpacity="0" />
          </radialGradient>
          <mask id="mm-fog-mask">
            <rect x="0" y="0" width="100" height="100" fill="white" />
            {visionCircles.map((vc, idx) => (
              <circle
                key={idx}
                cx={vc.x * 100}
                cy={vc.y * 100}
                r={vc.r * 100}
                fill="url(#mm-vision-cutout)"
              />
            ))}
          </mask>
        </defs>

        {/* Background grass */}
        <rect x="0" y="0" width="100" height="100" fill="#233729" />

        {/* Diagonal River connecting Dragon Pit & Baron Pit */}
        <line x1="12" y1="12" x2="88" y2="88" stroke="#1e6b8a" strokeWidth="7.4" strokeLinecap="round" opacity="0.88" />
        {/* Dragon Pit alcove (upper-left river) */}
        <circle cx="34.6" cy="34.6" r="6.2" fill="#173a4f" stroke="#fbbf24" strokeWidth="0.65" opacity="0.9" />
        {/* Baron / Ancient Beast Pit alcove (lower-right river) */}
        <circle cx="65.4" cy="65.4" r="6.2" fill="#241c3d" stroke="#a855f7" strokeWidth="0.65" opacity="0.9" />

        {/* 3 Lanes matching LANE_COORD = 124 / MAP_HALF = 156 */}
        <path d="M 10.3 89.7 L 10.3 10.3 L 89.7 10.3" fill="none" stroke="#8a8172" strokeWidth="5.4" strokeLinejoin="round" />
        <line x1="10.3" y1="89.7" x2="89.7" y2="10.3" stroke="#8a8172" strokeWidth="5.6" />
        <path d="M 10.3 89.7 L 89.7 89.7 L 89.7 10.3" fill="none" stroke="#8a8172" strokeWidth="5.4" strokeLinejoin="round" />

        {/* Blue Base (bottom-left) & Volcanic Red Base (top-right) */}
        <circle cx="14" cy="86" r="12.5" fill="#1d4ed8" fillOpacity="0.45" stroke="#38bdf8" strokeWidth="0.8" />
        <circle cx="86" cy="14" r="12.5" fill="#2b1414" fillOpacity="0.82" stroke="#dc2626" strokeWidth="0.9" />

        {/* Fog of War veil outside shared team vision */}
        {visionCircles.length > 0 && (
          <rect
            x="0"
            y="0"
            width="100"
            height="100"
            fill="rgba(8, 15, 24, 0.58)"
            mask="url(#mm-fog-mask)"
            pointerEvents="none"
          />
        )}

        {/* Layer 1: Drone vision rings & diamond markers */}
        {drones.map((e) => {
          const cx = e.x * 100;
          const cy = e.y * 100;
          const droneCol = e.team === 'blue' ? '#22d3ee' : '#fb7185';
          const radius = (e.radiusNorm ?? 0.11) * 100;
          return (
            <g key={e.id}>
              <circle
                cx={cx}
                cy={cy}
                r={radius}
                fill={droneCol}
                fillOpacity="0.12"
                stroke={droneCol}
                strokeWidth="0.7"
                strokeOpacity="0.65"
                strokeDasharray="2.2 1.8"
              />
              <polygon
                points={`${cx},${cy - 2.1} ${cx + 2.1},${cy} ${cx},${cy + 2.1} ${cx - 2.1},${cy}`}
                fill={droneCol}
                stroke="#0f172a"
                strokeWidth="0.6"
              />
            </g>
          );
        })}

        {/* Layer 1b: Jungle Monster Camps */}
        {camps.map((e) => {
          const cx = e.x * 100;
          const cy = e.y * 100;
          const alive = e.alive !== false;
          return (
            <circle
              key={e.id}
              cx={cx}
              cy={cy}
              r={alive ? 1.8 : 1.15}
              fill={alive ? '#d97706' : '#475569'}
              stroke="#0f172a"
              strokeWidth="0.5"
              opacity={alive ? 0.92 : 0.45}
            />
          );
        })}

        {/* Layer 1c: Blue & Red Buff Sentinels */}
        {buffs.map((e) => {
          const cx = e.x * 100;
          const cy = e.y * 100;
          const alive = e.alive !== false;
          const isBlue = e.campKind === 'blue_buff';
          const fill = isBlue ? '#38bdf8' : '#f97316';
          return (
            <g key={e.id} opacity={alive ? 1 : 0.35}>
              <circle cx={cx} cy={cy} r="2.75" fill="#0f172a" />
              <circle cx={cx} cy={cy} r="2.05" fill={fill} stroke="#ffffff" strokeWidth="0.45" />
            </g>
          );
        })}

        {/* Layer 1d: River Epic Bosses (Dragon & Baron) */}
        {bosses.map((e) => {
          const cx = e.x * 100;
          const cy = e.y * 100;
          const alive = e.alive !== false;
          const isDragon = e.campKind === 'dragon';
          const fill = isDragon ? '#fbbf24' : '#a855f7';
          return (
            <g key={e.id} opacity={alive ? 1 : 0.32}>
              <circle cx={cx} cy={cy} r="4.1" fill="#0f172a" stroke={fill} strokeWidth="0.7" />
              <polygon
                points={`${cx},${cy - 2.9} ${cx + 2.9},${cy} ${cx},${cy + 2.9} ${cx - 2.9},${cy}`}
                fill={fill}
              />
            </g>
          );
        })}

        {/* Layer 2: Minions */}
        {minions.map((e) => {
          const col = e.team === 'blue' ? '#38bdf8' : '#f87171';
          return <circle key={e.id} cx={e.x * 100} cy={e.y * 100} r="1.15" fill={col} opacity="0.82" />;
        })}

        {/* Layer 3: Towers (with shield halo when RoV-protected) */}
        {towers.map((e) => {
          const cx = e.x * 100;
          const cy = e.y * 100;
          const col = e.team === 'blue' ? '#38bdf8' : '#f87171';
          return (
            <g key={e.id}>
              {e.protected && (
                <circle
                  cx={cx}
                  cy={cy}
                  r="3.2"
                  fill="none"
                  stroke={e.team === 'blue' ? '#67e8f9' : '#fde047'}
                  strokeWidth="0.7"
                  strokeDasharray="1.8 1.2"
                  opacity="0.9"
                />
              )}
              <rect
                x={cx - 1.95}
                y={cy - 1.95}
                width="3.9"
                height="3.9"
                rx="0.6"
                fill={col}
                stroke="#0f172a"
                strokeWidth="0.75"
              />
            </g>
          );
        })}

        {/* Layer 4: Nexuses (with barrier ring when Core is invulnerable) */}
        {nexuses.map((e) => {
          const cx = e.x * 100;
          const cy = e.y * 100;
          return (
            <g key={e.id}>
              {e.protected && (
                <circle
                  cx={cx}
                  cy={cy}
                  r="5.9"
                  fill="none"
                  stroke={e.team === 'blue' ? '#67e8f9' : '#fde047'}
                  strokeWidth="0.95"
                  opacity="0.92"
                />
              )}
              <polygon
                points={`${cx},${cy - 4.2} ${cx + 4.2},${cy} ${cx},${cy + 4.2} ${cx - 4.2},${cy}`}
                fill={e.team === 'blue' ? '#60a5fa' : '#fb7185'}
                stroke="#ffffff"
                strokeWidth="0.9"
              />
            </g>
          );
        })}

        {/* Layer 5: Revive beacons */}
        {revives.map((e) => {
          const cx = e.x * 100;
          const cy = e.y * 100;
          return (
            <g key={e.id}>
              <circle cx={cx} cy={cy} r="3.4" fill="#0e7490" stroke="#ecfeff" strokeWidth="0.8" />
              <rect x={cx - 0.75} y={cy - 2.1} width="1.5" height="4.2" rx="0.3" fill="#ffffff" />
              <rect x={cx - 2.1} y={cy - 0.75} width="4.2" height="1.5" rx="0.3" fill="#ffffff" />
            </g>
          );
        })}

        {/* Layer 6: Allied & enemy hero portraits */}
        {heroes.map((e) => renderHeroBadge(e, false))}

        {/* Layer 7: Player hero portrait (always on top) */}
        {players.map((e) => renderHeroBadge(e, true))}
      </svg>

      {/* Quiet corner compass labels */}
      <span className="absolute top-1 left-1.5 text-[9px] text-slate-200/75 font-display pointer-events-none">บน</span>
      <span className="absolute bottom-1 right-1.5 text-[9px] text-slate-200/75 font-display pointer-events-none">ล่าง</span>
    </div>
  );
}
