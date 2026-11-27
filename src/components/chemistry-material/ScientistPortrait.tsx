import React, { useState } from 'react';
import { ScientistProfile } from './chemistryMaterialData';

interface ScientistPortraitProps {
  scientist: ScientistProfile;
  size?: 'sm' | 'md' | 'lg';
}

export const ScientistPortrait: React.FC<ScientistPortraitProps> = ({
  scientist,
  size = 'md',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const dims =
    size === 'sm'
      ? 'w-12 h-12 text-sm'
      : size === 'lg'
      ? 'w-20 h-20 text-xl'
      : 'w-16 h-16 text-base';

  return (
    <div
      className={`relative shrink-0 rounded-xl overflow-hidden border bg-[#090B12] flex items-center justify-center select-none ${dims}`}
      style={{
        borderColor: `${scientist.accentHex}66`,
        boxShadow: `0 0 18px ${scientist.accentHex}22`,
      }}
    >
      {!imgFailed ? (
        <img
          src={scientist.portraitUrl}
          alt={scientist.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-top"
        />
      ) : (
        <div
          className="w-full h-full flex flex-col items-center justify-center relative"
          style={{
            background: `radial-gradient(circle at 30% 25%, ${scientist.accentHex}38, #0D101B 78%)`,
          }}
        >
          <span
            className="font-mono font-bold tracking-wider"
            style={{ color: scientist.accentHex }}
          >
            {scientist.initials}
          </span>
          <span className="font-mono text-[8px] text-[#A6A9B7] mt-0.5 tabular-nums">
            {scientist.years.split('–')[0]}
          </span>
        </div>
      )}
    </div>
  );
};
