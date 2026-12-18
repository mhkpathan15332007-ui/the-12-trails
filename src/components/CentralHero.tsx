import React from 'react';
import { PlayerSkin } from '../types/game';

interface CentralHeroProps {
  skin: PlayerSkin;
}

export const CentralHero: React.FC<CentralHeroProps> = ({ skin }) => {
  return (
    <div className="relative flex flex-col items-center justify-end select-none pointer-events-none">
      {/* Subtle mystical floor aura beneath the hero */}
      <div
        className="absolute bottom-2 w-48 sm:w-64 h-10 rounded-full blur-xl opacity-45"
        style={{ backgroundColor: skin.glowColor }}
      />
      <div className="absolute bottom-3 w-40 sm:w-52 h-5 rounded-full bg-slate-950/75 blur-sm" />

      {/* Animated Full-Body Fantasy Adventure Hero */}
      <svg
        viewBox="0 0 280 390"
        className="w-56 h-72 sm:w-72 sm:h-96 lg:w-80 lg:h-[430px] drop-shadow-[0_18px_32px_rgba(0,0,0,0.75)] animate-hero-breath"
        aria-label="Adventure Hero Character"
      >
        <defs>
          <linearGradient id="heroCloakGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={skin.cloakColor} />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
          <linearGradient id="heroArmorGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#475569" />
            <stop offset="100%" stopColor={skin.bodyColor} />
          </linearGradient>
          <radialGradient id="lanternGlowGrad" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fef08a" stopOpacity="1" />
            <stop offset="55%" stopColor="#f59e0b" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Back Flowing Cloak */}
        <g className="animate-hero-cloak">
          <path
            d="M112 104 C74 148, 52 246, 56 322 L126 306 L166 318 C184 252, 180 156, 162 104 Z"
            fill="url(#heroCloakGrad)"
            stroke={skin.trimColor}
            strokeWidth="2.5"
          />
          <path
            d="M62 308 L124 294 L166 306"
            fill="none"
            stroke={skin.trimColor}
            strokeWidth="3"
            strokeLinecap="round"
            opacity="0.85"
          />
        </g>

        {/* Adventure Compass Staff / Relic Lantern in Left Hand */}
        <g>
          <line
            x1="205"
            y1="96"
            x2="218"
            y2="356"
            stroke="#78350f"
            strokeWidth="7"
            strokeLinecap="round"
          />
          <line
            x1="205"
            y1="96"
            x2="218"
            y2="356"
            stroke="#b45309"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          {/* Ornate Staff Crown & Glowing Lantern */}
          <circle cx="204" cy="86" r="15" fill="none" stroke={skin.trimColor} strokeWidth="3.5" />
          <circle
            cx="204"
            cy="86"
            r="26"
            fill="url(#lanternGlowGrad)"
            className="animate-lantern-pulse"
          />
          <circle cx="204" cy="86" r="6.5" fill="#fef3c7" />
        </g>

        {/* Legs & Leather Adventure Boots */}
        <g>
          {/* Back/Right leg */}
          <path d="M142 238 L158 336 L176 340 L166 238 Z" fill="#1e293b" />
          <path
            d="M150 314 L182 326 C188 330, 186 348, 174 348 L146 346 Z"
            fill="#451a03"
            stroke="#92400e"
            strokeWidth="2"
          />
          {/* Front/Left leg */}
          <path d="M110 238 L104 340 L124 342 L134 238 Z" fill="#334155" />
          <path
            d="M98 318 L128 320 L130 352 L92 350 C88 344, 92 332, 98 318 Z"
            fill="#5c280a"
            stroke="#b45309"
            strokeWidth="2"
          />
          {/* Boot cuffs */}
          <rect x="97" y="314" width="32" height="9" rx="3" fill={skin.trimColor} />
          <rect x="148" y="310" width="28" height="8" rx="3" fill={skin.trimColor} />
        </g>

        {/* Torso Tunic, Leather Chest Strap & Brass Compass Satchel */}
        <g>
          <path
            d="M104 114 L168 114 L174 242 L98 242 Z"
            fill="url(#heroArmorGrad)"
            stroke="#1e293b"
            strokeWidth="2.5"
          />
          {/* Tunic Lower Skirt Flap */}
          <path
            d="M98 222 L174 222 L182 268 L138 256 L92 268 Z"
            fill={skin.cloakColor}
            stroke={skin.trimColor}
            strokeWidth="2"
          />
          {/* Crossbody Leather Belt & Satchel */}
          <path d="M108 118 L170 218 L160 226 L98 126 Z" fill="#78350f" stroke="#451a03" strokeWidth="1.5" />
          <rect x="148" y="202" width="32" height="28" rx="6" fill="#5c280a" stroke="#b45309" strokeWidth="2" />
          <circle cx="164" cy="216" r="7" fill={skin.trimColor} />
          <circle cx="164" cy="216" r="3" fill="#0f172a" />

          {/* Waist Belt & Gold Buckle */}
          <rect x="97" y="208" width="78" height="14" rx="4" fill="#451a03" stroke="#92400e" strokeWidth="1.5" />
          <rect x="126" y="206" width="20" height="18" rx="3" fill={skin.trimColor} />
        </g>

        {/* Heroic Shoulders, Scarf & Arms */}
        <g>
          {/* Right Arm (slightly forward) */}
          <path
            d="M104 122 C84 148, 82 184, 94 210 L108 206 C98 182, 102 154, 116 132 Z"
            fill={skin.bodyColor}
            stroke="#334155"
            strokeWidth="2"
          />
          <rect x="86" y="186" width="20" height="20" rx="5" fill="#78350f" stroke={skin.trimColor} strokeWidth="2" />
          <circle cx="98" cy="212" r="9" fill="#eab38f" />

          {/* Left Arm holding Staff */}
          <path
            d="M168 124 C190 144, 198 172, 206 188 L192 194 C184 176, 174 156, 158 136 Z"
            fill={skin.bodyColor}
            stroke="#334155"
            strokeWidth="2"
          />
          <rect x="188" y="172" width="20" height="18" rx="5" fill="#78350f" stroke={skin.trimColor} strokeWidth="2" />
          <circle cx="206" cy="186" r="9" fill="#eab38f" />

          {/* Pauldrons / Shoulder Pads */}
          <ellipse cx="104" cy="122" rx="18" ry="12" fill={skin.cloakColor} stroke={skin.trimColor} strokeWidth="2.5" />
          <ellipse cx="168" cy="122" rx="18" ry="12" fill={skin.cloakColor} stroke={skin.trimColor} strokeWidth="2.5" />

          {/* Flowing Traveler Scarf */}
          <path
            d="M100 106 Q136 132 172 106 L166 124 Q136 146 104 124 Z"
            fill={skin.scarfColor}
            stroke="#0f172a"
            strokeWidth="1.5"
          />
        </g>

        {/* Head, Hair & Adventurer Hood */}
        <g>
          {/* Hood Outer Silhouette */}
          <path
            d="M96 98 C94 50, 118 28, 138 28 C164 28, 180 54, 176 102 Q136 116 96 98 Z"
            fill={skin.cloakColor}
            stroke={skin.trimColor}
            strokeWidth="2.5"
          />
          {/* Face */}
          <ellipse cx="138" cy="76" rx="22" ry="25" fill="#eab38f" />
          {/* Jawline shadow */}
          <path d="M120 88 Q138 102 156 88" fill="none" stroke="#c28460" strokeWidth="2" />
          {/* Swept Dark Hair */}
          <path
            d="M116 70 C118 48, 152 44, 160 66 C148 56, 130 58, 116 70 Z"
            fill="#1e293b"
          />
          {/* Determined Eyes */}
          <ellipse cx="131" cy="75" rx="3" ry="3.6" fill="#0f172a" />
          <ellipse cx="148" cy="75" rx="3" ry="3.6" fill="#0f172a" />
          <circle cx="132" cy="73.8" r="1.1" fill="#ffffff" />
          <circle cx="149" cy="73.8" r="1.1" fill="#ffffff" />
          {/* Eyebrows */}
          <path d="M125 68 Q131 66 136 69" fill="none" stroke="#1e293b" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M143 69 Q148 66 154 68" fill="none" stroke="#1e293b" strokeWidth="2.4" strokeLinecap="round" />
          {/* Confident Subtle Smile */}
          <path d="M132 87 Q139 91 146 87" fill="none" stroke="#9a5b3c" strokeWidth="2" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  );
};
