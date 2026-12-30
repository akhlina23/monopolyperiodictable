import React from 'react';

export interface EvolvingAIMascotProps {
  gen: number; // 1..9
  isTraining: boolean;
  isOverheating: boolean;
  modelName: string;
  size?: 'sm' | 'md';
}

/**
 * 100% Original Evolving AI Entity Sprite for SiliconForge Builder:
 * - Gen 1 (Proto-1): Simple minimal pixel-bot spark (learns TALK only)
 * - Gen 2 (Scholar-2): Adds twin antenna & floating study pad (learns HOMEWORK)
 * - Gen 3 (Coder-3): Adds cyan cyber visor & orbiting `< />` brackets (learns CODE)
 * - Gen 4 (Reader-4): Adds optical halo lens & orbiting data pages (learns READING)
 * - Gen 5 (Strategist-5): Adds hexagonal tactical shield ring (learns PLANNING)
 * - Gen 6 (Muse-6): Adds luminous wing crests & idea crystals (learns IDEAS)
 * - Gen 7 (Architect-7): Dual counter-rotating neural gyro rings
 * - Gen 8 (Sovereign-8): Crystalline crown + triple energy conduits
 * - Gen 9 (APEX-SINGULARITY): Full radiant celestial neural avatar with holographic wings & star core
 */
export const EvolvingAIMascot: React.FC<EvolvingAIMascotProps> = ({
  gen,
  isTraining,
  isOverheating,
  modelName,
  size = 'md',
}) => {
  const g = Math.max(1, Math.min(9, gen));
  const dims = size === 'sm' ? 'w-[74px] h-[74px]' : 'w-[104px] h-[104px]';

  // Color palette evolves from humble sky-slate -> cyan -> emerald -> violet -> golden magenta singularity
  const corePrimary = isOverheating
    ? '#F43F5E'
    : g === 1
    ? '#94A3B8'
    : g === 2
    ? '#38BDF8'
    : g === 3
    ? '#10B981'
    : g === 4
    ? '#FB923C'
    : g === 5
    ? '#FACC15'
    : g === 6
    ? '#EC4899'
    : g === 7
    ? '#A855F7'
    : g === 8
    ? '#22D3EE'
    : '#FDE047';

  const coreSecondary = isOverheating
    ? '#FB923C'
    : g <= 2
    ? '#0EA5E9'
    : g <= 4
    ? '#06B6D4'
    : g <= 6
    ? '#8B5CF6'
    : '#EC4899';

  return (
    <div className="relative flex flex-col items-center justify-center shrink-0 select-none">
      <style>{`
        @keyframes evoFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-5px); }
        }
        @keyframes evoSpinCW {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes evoSpinCCW {
          from { transform: rotate(360deg); }
          to { transform: rotate(0deg); }
        }
      `}</style>

      <svg
        viewBox="0 0 140 140"
        className={`${dims} overflow-visible`}
        role="img"
        aria-label={`Evolusi AI ${modelName} (Generasi ${g})`}
      >
        <defs>
          <radialGradient id={`evoAura-${g}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={corePrimary} stopOpacity={0.18 + g * 0.035} />
            <stop offset="65%" stopColor={coreSecondary} stopOpacity={0.08 + g * 0.015} />
            <stop offset="100%" stopColor="#050811" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`evoBody-${g}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={corePrimary} />
            <stop offset="100%" stopColor={coreSecondary} />
          </linearGradient>
        </defs>

        {/* Ambient Aura grows with generation */}
        <circle cx="70" cy="70" r={34 + g * 3.5} fill={`url(#evoAura-${g})`} />

        {/* Gen 7+ Outer Counter-Rotating Neural Gyro Ring */}
        {g >= 7 && (
          <g
            style={{
              transformOrigin: '70px 70px',
              animation: `evoSpinCW ${isTraining ? '7s' : '18s'} linear infinite`,
            }}
          >
            <circle
              cx="70"
              cy="70"
              r="58"
              fill="none"
              stroke={corePrimary}
              strokeWidth="1.8"
              strokeDasharray="14 8 4 8"
              opacity="0.78"
            />
            <circle cx="70" cy="12" r="3.5" fill={corePrimary} />
            <circle cx="70" cy="128" r="3.5" fill={coreSecondary} />
          </g>
        )}

        {/* Gen 5+ Tactical Hexagonal Planning Ring */}
        {g >= 5 && (
          <g
            style={{
              transformOrigin: '70px 70px',
              animation: `evoSpinCCW ${isTraining ? '10s' : '24s'} linear infinite`,
            }}
          >
            <polygon
              points="70,22 112,46 112,94 70,118 28,94 28,46"
              fill="none"
              stroke={coreSecondary}
              strokeWidth="1.6"
              strokeDasharray={g >= 8 ? 'none' : '8 6'}
              opacity="0.65"
            />
          </g>
        )}

        {/* Floating Main Sprite Group */}
        <g style={{ animation: `evoFloat ${isTraining ? '1.3s' : '3.2s'} ease-in-out infinite` }}>
          {/* Gen 6+ Luminous Prismatic Wings (Ideas & Singularity) */}
          {g >= 6 && (
            <g opacity={g >= 9 ? '0.96' : '0.82'}>
              <path
                d="M 42 66 L 14 48 L 22 72 L 10 82 L 42 82 Z"
                fill={coreSecondary}
                opacity="0.55"
              />
              <path
                d="M 98 66 L 126 48 L 118 72 L 130 82 L 98 82 Z"
                fill={coreSecondary}
                opacity="0.55"
              />
              {g >= 9 && (
                <>
                  <path d="M 44 58 L 8 34 L 28 62 Z" fill={corePrimary} opacity="0.85" />
                  <path d="M 96 58 L 132 34 L 112 62 Z" fill={corePrimary} opacity="0.85" />
                </>
              )}
            </g>
          )}

          {/* Gen 8+ Crystalline Crown Halo */}
          {g >= 8 && (
            <g>
              <path
                d="M 48 34 L 58 20 L 70 30 L 82 20 L 92 34 Z"
                fill={corePrimary}
                stroke="#F8FAFC"
                strokeWidth="1.4"
              />
            </g>
          )}

          {/* Gen 2+ Twin Scholar Antennas */}
          {g >= 2 && g < 8 && (
            <g>
              <line x1="56" y1="44" x2="48" y2="28" stroke={corePrimary} strokeWidth="2.8" strokeLinecap="round" />
              <circle cx="48" cy="27" r="3.5" fill="#F8FAFC" />
              <line x1="84" y1="44" x2="92" y2="28" stroke={corePrimary} strokeWidth="2.8" strokeLinecap="round" />
              <circle cx="92" cy="27" r="3.5" fill="#F8FAFC" />
            </g>
          )}

          {/* CORE CHASSIS SHAPE EVOLVES BY GENERATION */}
          {g === 1 ? (
            /* Gen 1: Simple Minimal Cube-Bot (Proto-1) */
            <rect
              x="44"
              y="46"
              width="52"
              height="48"
              rx="10"
              fill="#1E293B"
              stroke={corePrimary}
              strokeWidth="3"
            />
          ) : g <= 4 ? (
            /* Gen 2-4: Sleek Rounded Cyber-Drone Chassis */
            <rect
              x="40"
              y="42"
              width="60"
              height="56"
              rx="20"
              fill="#0F172A"
              stroke={`url(#evoBody-${g})`}
              strokeWidth="3.5"
            />
          ) : (
            /* Gen 5-9: Faceted Octagonal / Diamond Neural Core */
            <polygon
              points="70,34 100,52 100,88 70,106 40,88 40,52"
              fill="#0B1120"
              stroke={`url(#evoBody-${g})`}
              strokeWidth="3.6"
            />
          )}

          {/* FACE / VISOR EVOLVES BY GENERATION */}
          {g === 1 && (
            /* Simple cute pixel eyes & talk mouth */
            <g>
              <rect x="55" y="61" width="7" height="7" rx="1.5" fill="#E2E8F0" />
              <rect x="78" y="61" width="7" height="7" rx="1.5" fill="#E2E8F0" />
              <rect x="63" y="78" width="14" height="4" rx="2" fill={corePrimary} />
            </g>
          )}

          {g === 2 && (
            /* Scholar-2: Friendly LED eyes + floating study notebook badge */
            <g>
              <circle cx="58" cy="65" r="4.5" fill="#38BDF8" />
              <circle cx="82" cy="65" r="4.5" fill="#38BDF8" />
              <path d="M 62 79 Q 70 85 78 79" fill="none" stroke="#E0F2FE" strokeWidth="2.8" strokeLinecap="round" />
              {/* Mini floating notebook */}
              <rect x="103" y="72" width="18" height="22" rx="3" fill="#F8FAFC" stroke="#38BDF8" strokeWidth="1.5" />
              <line x1="107" y1="79" x2="117" y2="79" stroke="#64748B" strokeWidth="1.6" />
              <line x1="107" y1="85" x2="115" y2="85" stroke="#64748B" strokeWidth="1.6" />
            </g>
          )}

          {g >= 3 && g <= 5 && (
            /* Gen 3-5: Glowing Cyber Visor + Code Brackets */
            <g>
              <rect x="48" y="57" width="44" height="16" rx="6" fill={corePrimary} opacity="0.22" />
              <rect x="52" y="62" width="12" height="5" rx="2.5" fill={corePrimary} />
              <rect x="76" y="62" width="12" height="5" rx="2.5" fill={corePrimary} />
              <path d="M 62 82 L 70 85 L 78 82" fill="none" stroke="#F8FAFC" strokeWidth="2.2" strokeLinecap="round" />
              {/* Orbiting < /> code icon */}
              <text x="16" y="76" fill="#34D399" fontSize="13" fontWeight="bold" fontFamily="monospace">
                &lt;/&gt;
              </text>
              {g >= 4 && (
                /* Floating holographic data lens for Reader-4+ */
                <circle cx="114" cy="56" r="8" fill="none" stroke="#FB923C" strokeWidth="2" />
              )}
            </g>
          )}

          {g >= 6 && (
            /* Gen 6-9: Advanced Neural Core Star-Eye & Energy Matrix */
            <g>
              <polygon
                points="70,53 77,67 91,70 77,73 70,87 63,73 49,70 63,67"
                fill={corePrimary}
              />
              <circle cx="70" cy="70" r="5" fill="#FFFFFF" />
              {/* Floating idea diamonds */}
              <rect x="19" y="34" width="7" height="7" transform="rotate(45 22.5 37.5)" fill="#FDE047" />
              <rect x="114" y="34" width="7" height="7" transform="rotate(45 117.5 37.5)" fill="#38BDF8" />
            </g>
          )}
        </g>

        {/* Ground Shadow */}
        <ellipse cx="70" cy="128" rx={22 + g * 2} ry="4" fill="#0F172A" opacity="0.7" />
      </svg>
    </div>
  );
};
