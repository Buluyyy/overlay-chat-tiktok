import React from 'react';

export const MountainBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 overflow-hidden bg-gradient-to-b from-[#062E75] via-[#0B4A9E] to-[#1E3B56]"
    >
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="w-full h-full object-cover"
      >
        <defs>
          <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#042663" />
            <stop offset="55%" stopColor="#0A4598" />
            <stop offset="100%" stopColor="#2663B3" />
          </linearGradient>
          <linearGradient id="rockShadow" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1E293B" />
            <stop offset="100%" stopColor="#3B352D" />
          </linearGradient>
          <linearGradient id="snowPeak" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F8FAFC" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </linearGradient>
          <linearGradient id="valleyFloor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7C6E52" />
            <stop offset="100%" stopColor="#4A4435" />
          </linearGradient>
          <linearGradient id="lakeGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2F3B36" />
            <stop offset="100%" stopColor="#1B2624" />
          </linearGradient>
        </defs>

        <rect width="1440" height="900" fill="url(#skyGrad)" />

        {/* Distant glacier ridge */}
        <polygon
          points="780,580 1040,340 1220,310 1440,360 1440,620"
          fill="#E2E8F0"
          opacity="0.92"
        />
        <polygon
          points="1040,340 1110,410 1190,375 1290,460 1440,420 1440,620 820,620"
          fill="#334155"
          opacity="0.55"
        />

        {/* Main central snow-capped peak */}
        <polygon
          points="240,660 680,220 790,260 990,450 1120,660"
          fill="url(#rockShadow)"
        />
        {/* Sunlit snow facets */}
        <polygon
          points="680,220 790,260 855,340 770,395 720,365 650,415 585,375 615,310"
          fill="url(#snowPeak)"
        />
        <polygon
          points="560,400 650,415 715,525 580,555 495,480"
          fill="#E2E8F0"
          opacity="0.9"
        />
        <polygon
          points="770,395 855,340 990,450 930,520 810,470"
          fill="#F1F5F9"
          opacity="0.88"
        />

        {/* Foreground rocky foothills */}
        <polygon points="0,780 420,560 980,680 1440,590 1440,840 0,840" fill="url(#valleyFloor)" />
        <polygon points="0,740 310,610 560,740 0,810" fill="#5D533E" opacity="0.85" />

        {/* Glacial lake reflection at bottom */}
        <rect x="0" y="800" width="1440" height="100" fill="url(#lakeGrad)" />
        <ellipse cx="720" cy="835" rx="520" ry="18" fill="#94A3B8" opacity="0.14" />
      </svg>
    </div>
  );
};
