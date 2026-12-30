import React from 'react';

export interface AIPromptMascotSpriteProps {
  accentHex: string;
  providerName: string;
  isSending: boolean;
  promptQuality: 'effective' | 'weak';
  efficiencyScore: number; // 0..100
  weakRetries: number;
}

/**
 * Interactive floating AI Mascot Sprite for the AI Prompt Simulator terminal.
 * Inspired by a luminous orb-spirit with halo, expressive eyes, floating hands,
 * companion mini-bot, and tiny open prompt-book that reacts live to inference state
 * and prompt efficiency (effective 1x vs wasteful multi-retry loops).
 */
export const AIPromptMascotSprite: React.FC<AIPromptMascotSpriteProps> = ({
  accentHex,
  providerName,
  isSending,
  promptQuality,
  efficiencyScore,
  weakRetries,
}) => {
  const isWeak = promptQuality === 'weak';
  // Liquid level inside the translucent spirit orb reflects cooling/water efficiency (38%..78%)
  const fillPct = Math.max(36, Math.min(78, Math.round(efficiencyScore * 0.8)));
  const liquidTopY = 128 - (fillPct / 100) * 86;

  const haloStroke = isSending ? '#38BDF8' : isWeak ? '#FB923C' : '#FCD34D';
  const liquidTopColor = isWeak ? '#FB923C' : '#38BDF8';
  const liquidBottomColor = isWeak ? '#F43F5E' : '#A855F7';
  const moodLabel = isSending
    ? `${providerName} memproses...`
    : isWeak
    ? `Boros ${weakRetries}× revisi`
    : 'Efisien 1× prompt';

  return (
    <div className="relative flex flex-col items-center justify-center shrink-0 select-none w-[124px] sm:w-[138px]">
      <style>{`
        @keyframes aiSpriteFloat {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-6px); }
        }
        @keyframes aiSpriteHandL {
          0%, 100% { transform: translate(0px, 0px); }
          50% { transform: translate(-2px, -5px); }
        }
        @keyframes aiSpriteHandR {
          0%, 100% { transform: translate(0px, 0px) rotate(0deg); }
          50% { transform: translate(2px, -4px) rotate(4deg); }
        }
        @keyframes aiSpriteHalo {
          0%, 100% { transform: translateY(0px) scaleX(1); opacity: 0.95; }
          50% { transform: translateY(-3px) scaleX(1.04); opacity: 1; }
        }
        @keyframes aiSpriteSparkle {
          0%, 100% { opacity: 0.35; transform: scale(0.85); }
          50% { opacity: 1; transform: scale(1.15); }
        }
      `}</style>

      <svg
        viewBox="0 0 180 162"
        className="w-[122px] h-[110px] sm:w-[136px] sm:h-[122px] overflow-visible"
        role="img"
        aria-label={`Maskot AI ${providerName} (${moodLabel})`}
      >
        <defs>
          <radialGradient id="aiSpriteAura" cx="50%" cy="52%" r="48%">
            <stop offset="0%" stopColor={accentHex} stopOpacity="0.28" />
            <stop offset="60%" stopColor={liquidTopColor} stopOpacity="0.12" />
            <stop offset="100%" stopColor="#050811" stopOpacity="0" />
          </radialGradient>

          <linearGradient id="aiSpriteFluidGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={liquidTopColor} />
            <stop offset="55%" stopColor="#60A5FA" />
            <stop offset="100%" stopColor={liquidBottomColor} />
          </linearGradient>

          <linearGradient id="aiSpriteLeftOrb" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#A7F3D0" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>

          <linearGradient id="aiSpriteRightOrb" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#93C5FD" />
            <stop offset="100%" stopColor="#C084FC" />
          </linearGradient>

          <clipPath id="aiSpriteBodyClip">
            <rect x="48" y="38" width="84" height="92" rx="40" />
          </clipPath>
        </defs>

        {/* Soft glowing aura behind spirit */}
        <ellipse cx="90" cy="86" rx="74" ry="62" fill="url(#aiSpriteAura)" />

        {/* Ground floating shadow */}
        <ellipse cx="90" cy="148" rx="32" ry="5" fill="#1E293B" opacity="0.85" />

        {/* Ambient floating diamonds / sparkles */}
        <g style={{ animation: 'aiSpriteSparkle 2.4s ease-in-out infinite', transformOrigin: '34px 44px' }}>
          <rect x="31" y="41" width="6" height="6" rx="1" transform="rotate(45 34 44)" fill="#D97706" />
        </g>
        <g style={{ animation: 'aiSpriteSparkle 2.8s ease-in-out 0.6s infinite', transformOrigin: '142px 34px' }}>
          <rect x="139" y="31" width="6" height="6" rx="1" transform="rotate(45 142 34)" fill="#38BDF8" />
        </g>
        <g style={{ animation: 'aiSpriteSparkle 3.1s ease-in-out 1.1s infinite', transformOrigin: '148px 70px' }}>
          <rect x="146" y="68" width="4.5" height="4.5" rx="1" transform="rotate(45 148 70)" fill="#94A3B8" />
        </g>

        {/* Main Floating Mascot Body Group */}
        <g style={{ animation: `aiSpriteFloat ${isSending ? '0.95s' : '3.2s'} ease-in-out infinite` }}>
          {/* Golden / Cyan Halo */}
          <g style={{ animation: 'aiSpriteHalo 2.6s ease-in-out infinite', transformOrigin: '90px 18px' }}>
            <rect
              x="60"
              y="10"
              width="60"
              height="16"
              rx="8"
              fill="none"
              stroke={haloStroke}
              strokeWidth="6.5"
            />
          </g>

          {/* Floating tail drops below orb */}
          <circle cx="90" cy="134" r="11" fill={liquidBottomColor} opacity="0.92" />
          <circle cx="90" cy="145" r="6.5" fill={liquidBottomColor} opacity="0.72" />
          <circle cx="90" cy="153" r="3.4" fill={liquidBottomColor} opacity="0.55" />

          {/* Translucent dark-teal upper glass capsule */}
          <rect x="48" y="38" width="84" height="92" rx="40" fill="#2A4A42" />

          {/* Clipped internal glowing water/energy level */}
          <g clipPath="url(#aiSpriteBodyClip)">
            <rect
              x="44"
              y={liquidTopY}
              width="92"
              height={136 - liquidTopY}
              fill="url(#aiSpriteFluidGrad)"
            />
            {/* Crisp white-cyan meniscus highlight line */}
            <path
              d={`M 44 ${liquidTopY} Q 90 ${liquidTopY + (isSending ? 4 : 2)} 136 ${liquidTopY}`}
              fill="none"
              stroke="#E0F2FE"
              strokeWidth="2.8"
              opacity="0.92"
            />
          </g>

          {/* Subtle glass rim highlight */}
          <rect
            x="48"
            y="38"
            width="84"
            height="92"
            rx="40"
            fill="none"
            stroke="#94A3B8"
            strokeOpacity="0.28"
            strokeWidth="1.5"
          />

          {/* Forehead diamond core gem */}
          <rect
            x="84.5"
            y="49"
            width="11"
            height="11"
            rx="2.5"
            transform="rotate(45 90 54.5)"
            fill="#F8FAFC"
          />

          {/* Expressive Eyebrows */}
          {isWeak ? (
            <>
              <line x1="65" y1="68" x2="78" y2="73" stroke="#0F172A" strokeWidth="3.4" strokeLinecap="round" />
              <line x1="115" y1="68" x2="102" y2="73" stroke="#0F172A" strokeWidth="3.4" strokeLinecap="round" />
            </>
          ) : (
            <>
              <line x1="65" y1="72" x2="77" y2="69" stroke="#0F172A" strokeWidth="3.2" strokeLinecap="round" />
              <line x1="115" y1="72" x2="103" y2="69" stroke="#0F172A" strokeWidth="3.2" strokeLinecap="round" />
            </>
          )}

          {/* Expressive Eyes */}
          <circle cx="72" cy="84" r={isSending ? 4.2 : 5.2} fill="#0F172A" />
          <circle cx="108" cy="84" r={isSending ? 4.2 : 5.2} fill="#0F172A" />
          <circle cx="70.5" cy="82.2" r="1.4" fill="#FFFFFF" opacity="0.85" />
          <circle cx="106.5" cy="82.2" r="1.4" fill="#FFFFFF" opacity="0.85" />

          {/* Expressive Mouth (curious O when idle/sending, wobbly when weak, happy arc on efficient) */}
          {isWeak ? (
            <path
              d="M 83 102 Q 90 96 97 102"
              fill="none"
              stroke="#0F172A"
              strokeWidth="3.2"
              strokeLinecap="round"
            />
          ) : isSending ? (
            <ellipse cx="90" cy="100" rx="5.5" ry="4.5" fill="#0F172A" />
          ) : (
            <circle cx="90" cy="99" r="4.6" fill="#0F172A" />
          )}

          {/* Sweat drop when running wasteful weak retry mode */}
          {isWeak && (
            <path
              d="M 122 65 C 122 65 127 72 127 75 A 5 5 0 1 1 117 75 C 117 72 122 65 122 65 Z"
              fill="#38BDF8"
              opacity="0.92"
            />
          )}

          {/* Floating Left Hand Orb */}
          <g style={{ animation: 'aiSpriteHandL 2.8s ease-in-out infinite' }}>
            <circle cx="31" cy="88" r="11" fill="url(#aiSpriteLeftOrb)" />
          </g>

          {/* Floating Right Hand Orb */}
          <g style={{ animation: 'aiSpriteHandR 2.6s ease-in-out 0.3s infinite' }}>
            <circle cx="147" cy="94" r="10.5" fill="url(#aiSpriteRightOrb)" />
          </g>

          {/* Cute Mini Green Companion Bot (Bottom-Left) */}
          <g style={{ animation: 'aiSpriteHandL 3.4s ease-in-out 0.5s infinite' }}>
            <rect x="24" y="112" width="21" height="21" rx="7" fill="#A7F3D0" />
            <circle cx="31.5" cy="122" r="2.1" fill="#0F172A" />
            <circle cx="38.5" cy="122" r="2.1" fill="#0F172A" />
          </g>

          {/* Tiny Open Prompt Book (Bottom-Right) */}
          <g style={{ animation: 'aiSpriteHandR 3.1s ease-in-out 0.7s infinite' }}>
            <rect x="128" y="114" width="28" height="22" rx="4" fill="#38BDF8" opacity="0.85" />
            <rect x="126" y="109" width="29" height="22" rx="3.5" fill="#F8FAFC" />
            <line x1="140.5" y1="110" x2="140.5" y2="130" stroke="#CBD5E1" strokeWidth="1.5" />
            <rect x="130" y="114" width="7.5" height="3" rx="1" fill="#94A3B8" />
            <rect x="130" y="120" width="7.5" height="3" rx="1" fill="#94A3B8" />
            <rect x="143.5" y="114" width="7.5" height="3" rx="1" fill="#94A3B8" />
            <rect x="143.5" y="120" width="7.5" height="3" rx="1" fill="#94A3B8" />
          </g>
        </g>
      </svg>

      <div
        className={`mt-0.5 text-[10px] font-mono text-center truncate max-w-full ${
          isSending ? 'text-cyan-300' : isWeak ? 'text-amber-300' : 'text-emerald-300'
        }`}
      >
        {moodLabel}
      </div>
    </div>
  );
};
