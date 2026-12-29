import React from 'react';
import { AbilityId } from '../game/abilities';

interface AbilityIconProps {
  id: AbilityId;
  size?: number;
  color?: string;
}

// 16 High-Craft Multi-Layered Gradient Emblem Logos for Chaos Roulette, Top-Left Dock & Cooldown Button
export const AbilityIcon: React.FC<AbilityIconProps> = ({ id, size = 32 }) => {
  const uid = `ab-${id}-${size}`;
  const svgProps = {
    width: size,
    height: size,
    viewBox: '0 0 48 48',
    fill: 'none',
    style: { display: 'block', filter: 'drop-shadow(0 2px 6px rgba(0,0,0,0.45))' },
  };

  switch (id) {
    case 'swap':
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={uid} x1="0" y1="0" x2="48" y2="48">
              <stop offset="0%" stopColor="#e879f9" />
              <stop offset="100%" stopColor="#7c3aed" />
            </linearGradient>
          </defs>
          <circle cx="24" cy="24" r="19" fill={`url(#${uid})`} fillOpacity="0.22" stroke={`url(#${uid})`} strokeWidth="2.4" />
          <path d="M16 33V15M16 15L10.5 20.5M16 15L21.5 20.5" stroke="#f0abfc" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M32 15V33M32 33L26.5 27.5M32 33L37.5 27.5" stroke="#c084fc" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'flashbang':
      return (
        <svg {...svgProps}>
          <defs>
            <radialGradient id={uid} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="45%" stopColor="#fde047" />
              <stop offset="100%" stopColor="#f59e0b" />
            </radialGradient>
          </defs>
          <path
            d="M24 4L27.5 16.5L38 10L31.5 20.5L44 24L31.5 27.5L38 38L27.5 31.5L24 44L20.5 31.5L10 38L16.5 27.5L4 24L16.5 20.5L10 10L20.5 16.5Z"
            fill={`url(#${uid})`}
          />
          <circle cx="24" cy="24" r="6.5" fill="#ffffff" />
        </svg>
      );

    case 'clones':
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={uid} x1="0" y1="0" x2="48" y2="48">
              <stop offset="0%" stopColor="#f472b6" />
              <stop offset="100%" stopColor="#be185d" />
            </linearGradient>
          </defs>
          <circle cx="31" cy="16" r="5.5" fill="#f472b6" fillOpacity="0.55" />
          <path d="M22 38C22.5 30.5 26 26.5 31 26.5C36 26.5 39.5 30.5 40 38Z" fill="#f472b6" fillOpacity="0.45" />
          <circle cx="17" cy="15" r="6.5" fill={`url(#${uid})`} stroke="#fbcfe8" strokeWidth="1.6" />
          <path d="M7 39C7.6 30.5 11.4 25.5 17 25.5C22.6 25.5 26.4 30.5 27 39Z" fill={`url(#${uid})`} stroke="#fbcfe8" strokeWidth="1.6" />
        </svg>
      );

    case 'ant':
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={uid} x1="0" y1="0" x2="48" y2="48">
              <stop offset="0%" stopColor="#c084fc" />
              <stop offset="100%" stopColor="#6d28d9" />
            </linearGradient>
          </defs>
          <rect x="17" y="17" width="14" height="14" rx="4" fill={`url(#${uid})`} stroke="#ede9fe" strokeWidth="2" />
          <path d="M7 7L16 16M16 16H10M16 16V10" stroke="#e9d5ff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M41 7L32 16M32 16H38M32 16V10" stroke="#e9d5ff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M7 41L16 32M16 32H10M16 32V38" stroke="#c084fc" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M41 41L32 32M32 32H38M32 32V38" stroke="#c084fc" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );

    case 'bubble':
      return (
        <svg {...svgProps}>
          <defs>
            <radialGradient id={uid} cx="35%" cy="30%" r="65%">
              <stop offset="0%" stopColor="#ffffff" stopOpacity="0.95" />
              <stop offset="35%" stopColor="#67e8f9" stopOpacity="0.45" />
              <stop offset="72%" stopColor="#f472b6" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.85" />
            </radialGradient>
          </defs>
          <circle cx="24" cy="24" r="18" fill={`url(#${uid})`} stroke="#fde68a" strokeWidth="2.5" />
          <ellipse cx="17.5" cy="15.5" rx="5.5" ry="3" transform="rotate(-32 17.5 15.5)" fill="#ffffff" fillOpacity="0.85" />
          <circle cx="32" cy="31" r="2.2" fill="#ffffff" fillOpacity="0.7" />
        </svg>
      );

    case 'ghost':
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={uid} x1="0" y1="6" x2="0" y2="42">
              <stop offset="0%" stopColor="#fbcfe8" />
              <stop offset="65%" stopColor="#ec4899" />
              <stop offset="100%" stopColor="#831843" stopOpacity="0.4" />
            </linearGradient>
          </defs>
          <path
            d="M11 40V22C11 13.7 16.8 8 24 8C31.2 8 37 13.7 37 22V40L31.5 35.5L27 40L24 36.5L21 40L16.5 35.5L11 40Z"
            fill={`url(#${uid})`}
            stroke="#fdf2f8"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="19.5" cy="21" r="2.6" fill="#1e1b4b" />
          <circle cx="28.5" cy="21" r="2.6" fill="#1e1b4b" />
        </svg>
      );

    case 'sugar':
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={uid} x1="12" y1="4" x2="36" y2="44">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="50%" stopColor="#38bdf8" />
              <stop offset="100%" stopColor="#2563eb" />
            </linearGradient>
          </defs>
          <path
            d="M27 4L10 26H22L19 44L38 21H26L27 4Z"
            fill={`url(#${uid})`}
            stroke="#ffffff"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        </svg>
      );

    case 'spring':
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={uid} x1="0" y1="0" x2="0" y2="48">
              <stop offset="0%" stopColor="#7dd3fc" />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
          </defs>
          <path d="M24 6V20M24 6L16 14M24 6L32 14" stroke="#bae6fd" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M13 24L35 28L13 32L35 36L13 40" stroke={`url(#${uid})`} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
          <rect x="11" y="40" width="26" height="3.5" rx="1.75" fill="#38bdf8" />
        </svg>
      );

    case 'playdead':
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={uid} x1="0" y1="0" x2="48" y2="48">
              <stop offset="0%" stopColor="#bae6fd" />
              <stop offset="100%" stopColor="#0369a1" />
            </linearGradient>
          </defs>
          <circle cx="24" cy="25" r="15" fill={`url(#${uid})`} stroke="#e0f2fe" strokeWidth="2.2" />
          <path d="M16 20L21 25M21 20L16 25M27 20L32 25M32 20L27 25" stroke="#0c4a6e" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M18 32H30" stroke="#0c4a6e" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M12 10L14 14L18 12L14 16L12 10Z" fill="#facc15" />
          <path d="M35 9L37 13L41 11L37 15L35 9Z" fill="#facc15" />
        </svg>
      );

    case 'confetti':
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={uid} x1="6" y1="14" x2="42" y2="38">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="50%" stopColor="#f472b6" />
              <stop offset="100%" stopColor="#facc15" />
            </linearGradient>
          </defs>
          <path
            d="M12 36C8.5 36 6 33.2 6 29.8C6 26.8 8.2 24.3 11.2 23.8C12.2 18.2 17 14 23 14C29.2 14 34.4 18.6 35.1 24.6C38.6 25 41.5 27.8 41.5 31.2C41.5 34 39.2 36 36.2 36H12Z"
            fill={`url(#${uid})`}
            stroke="#ffffff"
            strokeWidth="2"
          />
          <circle cx="15" cy="9" r="2.6" fill="#facc15" />
          <circle cx="34" cy="10" r="2.2" fill="#ec4899" />
          <rect x="24" y="6" width="4" height="4" transform="rotate(25 26 8)" fill="#38bdf8" />
        </svg>
      );

    case 'bandage':
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={uid} x1="0" y1="0" x2="48" y2="48">
              <stop offset="0%" stopColor="#4ade80" />
              <stop offset="100%" stopColor="#15803d" />
            </linearGradient>
          </defs>
          <rect x="8" y="8" width="32" height="32" rx="8" fill={`url(#${uid})`} stroke="#bbf7d0" strokeWidth="2.4" />
          <path d="M24 15V33M15 24H33" stroke="#ffffff" strokeWidth="5.2" strokeLinecap="round" />
        </svg>
      );

    case 'popupbox':
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={uid} x1="8" y1="6" x2="40" y2="42">
              <stop offset="0%" stopColor="#f472b6" />
              <stop offset="100%" stopColor="#be185d" />
            </linearGradient>
          </defs>
          <path d="M24 7L40 16V34L24 43L8 34V16L24 7Z" fill={`url(#${uid})`} stroke="#fbcfe8" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M24 25L40 16M24 25V43M24 25L8 16" stroke="#fdf2f8" strokeWidth="2.2" />
          <ellipse cx="24" cy="14.5" rx="4.5" ry="2.2" fill="#fdf2f8" fillOpacity="0.7" />
        </svg>
      );

    case 'freeze_shot':
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={uid} x1="0" y1="0" x2="48" y2="48">
              <stop offset="0%" stopColor="#e0f2fe" />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
          </defs>
          <path d="M24 5V43M5 24H43M10.5 10.5L37.5 37.5M37.5 10.5L10.5 37.5" stroke={`url(#${uid})`} strokeWidth="3.4" strokeLinecap="round" />
          <path d="M18 9L24 14L30 9M18 39L24 34L30 39M9 18L14 24L9 30M39 18L34 24L39 30" stroke="#bae6fd" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="24" cy="24" r="4.5" fill="#ffffff" />
        </svg>
      );

    case 'thermal_pulse':
      return (
        <svg {...svgProps}>
          <defs>
            <radialGradient id={uid} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="55%" stopColor="#ef4444" />
              <stop offset="100%" stopColor="#7e22ce" />
            </radialGradient>
          </defs>
          <path
            d="M5 24C10 14 16.5 10 24 10C31.5 10 38 14 43 24C38 34 31.5 38 24 38C16.5 38 10 34 5 24Z"
            fill={`url(#${uid})`}
            fillOpacity="0.32"
            stroke="#e879f9"
            strokeWidth="2.6"
          />
          <circle cx="24" cy="24" r="7.5" fill={`url(#${uid})`} stroke="#ffffff" strokeWidth="2" />
          <circle cx="24" cy="24" r="2.6" fill="#ffffff" />
        </svg>
      );

    case 'rapid_bolt':
      return (
        <svg {...svgProps}>
          <defs>
            <linearGradient id={uid} x1="0" y1="6" x2="0" y2="42">
              <stop offset="0%" stopColor="#fef08a" />
              <stop offset="100%" stopColor="#d97706" />
            </linearGradient>
          </defs>
          {[11, 21, 31].map((x) => (
            <path
              key={x}
              d={`M${x} 38V18L${x + 3} 9L${x + 6} 18V38H${x}Z`}
              fill={`url(#${uid})`}
              stroke="#fffbeb"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          ))}
        </svg>
      );

    case 'shockwave':
      return (
        <svg {...svgProps}>
          <defs>
            <radialGradient id={uid} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="45%" stopColor="#f472b6" />
              <stop offset="100%" stopColor="#db2777" />
            </radialGradient>
          </defs>
          <circle cx="24" cy="24" r="19" stroke="#f472b6" strokeWidth="2.2" strokeDasharray="5 4" opacity="0.7" />
          <circle cx="24" cy="24" r="12.5" stroke="#fbcfe8" strokeWidth="2.6" />
          <circle cx="24" cy="24" r="6" fill={`url(#${uid})`} />
        </svg>
      );
  }
};
