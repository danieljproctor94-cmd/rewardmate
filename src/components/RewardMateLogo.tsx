import React from 'react';

interface RewardMateLogoProps {
  variant?: 'light' | 'dark';
  imgClassName?: string;
  tmClassName?: string;
  className?: string;
  alt?: string;
}

export const RewardMateLogo: React.FC<RewardMateLogoProps> = ({
  variant = 'light',
  imgClassName = 'h-6 w-auto object-contain',
  tmClassName = 'text-[8px]',
  className = '',
  alt = 'Reward Mate Logo',
}) => {
  const filterClass = variant === 'dark' ? 'brightness-0' : 'brightness-0 invert';
  const textColorClass = variant === 'dark' ? 'text-slate-900' : 'text-white';

  return (
    <span className={`inline-flex items-start select-none shrink-0 ${className}`}>
      <img
        src="/rewardmate-logo-cropped.png"
        className={`${imgClassName} ${filterClass}`}
        alt={alt}
      />
      <span
        className={`font-sans font-extrabold leading-none tracking-tight ml-0.5 mt-0.5 ${tmClassName} ${textColorClass}`}
        aria-label="Trademark"
      >
        TM
      </span>
    </span>
  );
};
