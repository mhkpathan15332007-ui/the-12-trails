import React, { useEffect, useState } from 'react';

interface PlayerAvatarProps {
  avatarDataUrl?: string | null;
  playerName?: string;
  sizeClass?: string;
  roundedClass?: string;
  className?: string;
}

export const PlayerAvatar: React.FC<PlayerAvatarProps> = ({
  avatarDataUrl,
  playerName = 'Explorer',
  sizeClass = 'w-14 h-14',
  roundedClass = 'rounded-xl',
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const src =
    avatarDataUrl && avatarDataUrl.length > 0
      ? avatarDataUrl
      : '/src/assets/images/hero_explorer_portrait_1797586319612.jpg';

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  if (imgFailed) {
    return (
      <div
        className={`${sizeClass} ${roundedClass} bg-gradient-to-br from-amber-500 to-indigo-800 border border-amber-400/60 flex items-center justify-center text-white font-bold select-none shrink-0 ${className}`}
      >
        {playerName.slice(0, 1).toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={playerName}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`${sizeClass} ${roundedClass} object-cover border-2 border-amber-400/70 shadow-md shrink-0 bg-slate-900 ${className}`}
    />
  );
};
