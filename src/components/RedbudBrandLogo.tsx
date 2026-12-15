import React from 'react';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showTagline?: boolean;
  hideTaglineOnMobile?: boolean;
  showDivider?: boolean;
  variant?: 'light' | 'dark';
}

export interface RedbudTreeVectorProps {
  className?: string;
  size?: number;
  inverted?: boolean;
}

/**
 * Single Tilted RedBud Ruby Leaf Icon (`RedbudLeaf`)
 * Used as an accent icon inside buttons, badges, and dividers
 */
export const RedbudLeaf: React.FC<{
  className?: string;
  size?: number;
  color?: string;
}> = ({ className = '', size = 16, color = '#a52422' }) => (
  <svg
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`inline-block shrink-0 ${className}`}
    aria-hidden="true"
  >
    <path
      d="M 4 20 Q 7.5 16.5 9.5 14.5"
      stroke={color}
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path
      d="M 20 3 C 13 3, 6.5 7.5, 6.5 14 C 6.5 17.5, 10 18.5, 13.5 17.5 C 19 15.5, 21 8.5, 20 3 Z"
      fill={color}
    />
    <path
      d="M 18 5 Q 13 10.5 8.5 15"
      stroke="#ffffff"
      strokeOpacity="0.45"
      strokeWidth="1"
      strokeLinecap="round"
    />
  </svg>
);

/**
 * Authentic RedBud Lawn Maintenance LLC Tree Emblem SVG
 * Faithfully matches the official RedBud business card (`redbud_tree_icon.png` & `redbud_card_full.png`):
 * - Deep Forest Green (#1c4c2b) arched root base and multi-branching trunk
 * - Two signature hanging forest-green heart-shaped leaves below the lower-left and lower-right primary limbs
 * - Dense canopy of pointed ruby-crimson RedBud leaves (#a52422) with delicate center veins (#c84643)
 */
export const RedbudTreeVector: React.FC<RedbudTreeVectorProps> = ({
  className,
  size,
  inverted = false,
}) => {
  const trunkColor = inverted ? '#d9ead3' : '#1c4c2b';
  const leafFill = inverted ? '#ef4444' : '#a52422';
  const leafVein = inverted ? '#fca5a5' : '#c63e3b';

  // Canopy of pointed ruby-crimson leaves: [cx, cy, rotate, scale]
  const crimsonLeaves: Array<[number, number, number, number]> = [
    // Far left outer arc
    [22, 108, -72, 0.85],
    [34, 126, -55, 0.92],
    [16, 86, -80, 0.78],
    [28, 66, -48, 1.05],
    [40, 46, -38, 1.08],
    // Upper left arc
    [60, 32, -25, 1.05],
    [76, 22, -16, 0.82],
    [94, 15, -4, 1.04],
    // Crown center-top
    [114, 15, 10, 1.08],
    [134, 24, 24, 0.96],
    // Upper right arc
    [152, 34, 34, 0.86],
    [146, 52, 26, 1.04],
    [162, 68, 42, 1.0],
    // Far right outer arc
    [176, 86, 54, 0.82],
    [186, 102, 72, 0.75],
    [174, 118, 64, 0.96],
    [162, 132, 48, 0.92],
    // Mid-left interior canopy
    [46, 86, -42, 0.88],
    [54, 62, -28, 0.92],
    [62, 104, -36, 0.96],
    [72, 80, -24, 0.72],
    [82, 46, -15, 0.86],
    [82, 68, -14, 1.02],
    // Center interior canopy
    [98, 52, -4, 0.84],
    [112, 42, 12, 0.78],
    [122, 60, 18, 0.94],
    [106, 76, 8, 0.68],
    // Mid-right interior canopy
    [130, 82, 28, 0.95],
    [140, 98, 38, 0.92],
    [156, 94, 48, 0.82],
    [148, 114, 42, 0.74],
    [118, 96, 22, 0.64],
  ];

  return (
    <svg
      viewBox="0 0 200 185"
      width={size}
      height={size}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className || (size ? 'inline-block shrink-0' : 'w-14 h-14')}
      aria-label="RedBud Lawn Maintenance Tree Logo"
    >
      {/* Deep Forest Green Arched Root Base & Central Trunk (#1c4c2b) */}
      <path
        d="M 28 176
           C 58 163, 84 159, 91 146
           C 93 137, 93 122, 92 110
           L 108 110
           C 107 122, 107 137, 109 146
           C 116 159, 142 163, 172 176
           C 138 170, 115 167, 100 167
           C 85 167, 62 170, 28 176 Z"
        fill={trunkColor}
      />

      {/* Primary & Secondary Ascending Forest-Green Branches */}
      <g stroke={trunkColor} strokeLinecap="round" strokeLinejoin="round" fill="none">
        {/* Main Lower-Left Bough */}
        <path d="M 96 122 C 80 112, 56 105, 26 92" strokeWidth="6.5" />
        <path d="M 64 108 C 50 112, 38 118, 28 114" strokeWidth="3.5" />
        <path d="M 48 101 C 38 92, 30 82, 20 84" strokeWidth="3.2" />
        <path d="M 74 112 C 66 98, 56 92, 48 86" strokeWidth="3.4" />

        {/* Upper-Left Bough */}
        <path d="M 97 110 C 84 92, 66 76, 34 62" strokeWidth="5.8" />
        <path d="M 72 84 C 60 70, 50 56, 42 46" strokeWidth="3.8" />
        <path d="M 84 94 C 76 76, 68 54, 62 34" strokeWidth="3.8" />
        <path d="M 78 66 C 78 52, 80 42, 82 44" strokeWidth="2.8" />

        {/* Central Leader Trunk & Crown */}
        <path d="M 100 116 C 98 86, 98 56, 95 20" strokeWidth="6.2" />
        <path d="M 98 72 C 92 56, 84 36, 78 24" strokeWidth="3.2" />
        <path d="M 99 54 C 105 40, 110 28, 114 18" strokeWidth="3.6" />
        <path d="M 100 84 C 108 68, 116 56, 122 58" strokeWidth="3.2" />

        {/* Upper-Right Bough */}
        <path d="M 103 110 C 116 90, 132 70, 150 38" strokeWidth="5.8" />
        <path d="M 122 84 C 128 64, 132 44, 134 26" strokeWidth="3.6" />
        <path d="M 128 76 C 140 66, 152 58, 162 66" strokeWidth="3.5" />
        <path d="M 116 94 C 126 88, 132 82, 138 78" strokeWidth="2.8" />

        {/* Main Lower-Right Bough */}
        <path d="M 104 122 C 122 112, 146 104, 174 88" strokeWidth="6.2" />
        <path d="M 134 108 C 148 104, 162 102, 180 102" strokeWidth="3.6" />
        <path d="M 146 105 C 156 112, 166 116, 172 118" strokeWidth="3.2" />
        <path d="M 126 112 C 140 118, 152 124, 160 130" strokeWidth="3.2" />
      </g>

      {/* Two Signature Hanging Forest-Green Heart-Shaped Lower Leaves (exact match to redbud_tree_icon.png) */}
      {/* Left Hanging Green Leaf */}
      <g>
        <path
          d="M 86 122 C 74 114, 62 116, 60 124"
          stroke={trunkColor}
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M 60 121
             C 52 119, 46 126, 48 135
             C 49 141, 52 146, 51 151
             C 57 149, 64 146, 68 139
             C 72 131, 67 122, 60 121 Z"
          fill={trunkColor}
        />
        <path
          d="M 60 123 Q 57 135 52 147"
          stroke="#2e6b42"
          strokeWidth="1.1"
          strokeLinecap="round"
          fill="none"
        />
      </g>

      {/* Right Hanging Green Leaf */}
      <g>
        <path
          d="M 114 122 C 124 115, 134 118, 136 125"
          stroke={trunkColor}
          strokeWidth="3.2"
          strokeLinecap="round"
          fill="none"
        />
        <path
          d="M 136 122
             C 143 121, 149 128, 147 137
             C 146 142, 144 147, 145 151
             C 139 149, 132 146, 128 139
             C 124 131, 129 123, 136 122 Z"
          fill={trunkColor}
        />
        <path
          d="M 136 124 Q 139 135 143 147"
          stroke="#2e6b42"
          strokeWidth="1.1"
          strokeLinecap="round"
          fill="none"
        />
      </g>

      {/* Ruby-Crimson RedBud Canopy Leaves */}
      {crimsonLeaves.map(([cx, cy, rot, sc], idx) => (
        <g key={idx} transform={`translate(${cx} ${cy}) rotate(${rot}) scale(${sc})`}>
          <path
            d="M 0 -13 C 6.8 -7.5, 9.5 -0.5, 6.2 6.8 C 3.8 11.2, -3.8 11.2, -6.2 6.8 C -9.5 -0.5, -6.8 -7.5, 0 -13 Z"
            fill={leafFill}
          />
          <path
            d="M 0 -10.5 Q 0.4 0 0 8.5"
            stroke={leafVein}
            strokeWidth="0.95"
            strokeLinecap="round"
            opacity="0.7"
          />
        </g>
      ))}
    </svg>
  );
};

/**
 * Authentic RedBud Crimson Horizontal Divider with Centered Tilted RedBud Leaf
 * Matches the divider under "Lawn Maintenance LLC" and under "689-245-4248" on the card
 */
export const RedbudLeafDivider: React.FC<{
  className?: string;
  lineColorClass?: string;
}> = ({ className = 'w-full my-1', lineColorClass = 'bg-[#9e2220]' }) => (
  <div className={`flex items-center justify-center gap-2.5 ${className}`} aria-hidden="true">
    <div className={`h-[1.5px] flex-1 ${lineColorClass}`} />
    <svg viewBox="0 0 24 20" className="w-4 h-3.5 text-[#a52422] shrink-0">
      <path
        d="M 4 16 Q 7 14 9 12"
        stroke="#9e2220"
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M 19 3 C 13 3, 7 7, 7 13 C 7 16, 10 17, 13 16 C 18 14, 20 8, 19 3 Z"
        fill="currentColor"
      />
      <path
        d="M 17.5 4.5 Q 13 9.5 8.5 13.5"
        stroke="#d65a58"
        strokeWidth="0.9"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
    <div className={`h-[1.5px] flex-1 ${lineColorClass}`} />
  </div>
);

/**
 * Complete RedBud Lawn Maintenance LLC Lockup matching `redbud_card_full.png`:
 * - Left: RedBud Tree Emblem
 * - Center: Vertical Crimson Divider Line (#9e2220)
 * - Right:
 *   - "RedBud" (capital R and capital B) in bold high-contrast serif (#1c4c2b)
 *   - "Lawn Maintenance LLC" on one clean sans-serif line (#1c4c2b)
 *   - Optional crimson leaf divider + "Affordable lawn care you can count on"
 */
export const RedbudBrandLogo: React.FC<LogoProps> = ({
  className = '',
  size = 'md',
  showTagline = false,
  hideTaglineOnMobile = false,
  showDivider = false,
  variant = 'dark',
}) => {
  const isLight = variant === 'light';

  const sizeMap = {
    sm: {
      tree: 'w-9 h-9',
      dividerH: 'h-8',
      title: 'text-xl sm:text-2xl',
      sub: 'text-[11px] sm:text-xs',
      tag: 'text-[10px]',
    },
    md: {
      tree: 'w-12 h-12 sm:w-14 sm:h-14',
      dividerH: 'h-11 sm:h-12',
      title: 'text-2xl sm:text-[30px]',
      sub: 'text-xs sm:text-[14px]',
      tag: 'text-[11px]',
    },
    lg: {
      tree: 'w-16 h-16 sm:w-20 sm:h-20',
      dividerH: 'h-16 sm:h-18',
      title: 'text-3xl sm:text-[42px]',
      sub: 'text-sm sm:text-[17px]',
      tag: 'text-xs',
    },
    xl: {
      tree: 'w-24 h-24 sm:w-28 sm:h-28',
      dividerH: 'h-22 sm:h-26',
      title: 'text-4xl sm:text-5xl',
      sub: 'text-base sm:text-xl',
      tag: 'text-sm',
    },
  }[size];

  return (
    <div className={`inline-flex items-center gap-3 sm:gap-3.5 select-none ${className}`}>
      {/* Tree Icon container matching the warm cream card backdrop */}
      <div
        className={`relative flex items-center justify-center rounded-xl p-1 shrink-0 transition-transform duration-200 ${
          isLight
            ? 'bg-[#f8f8f3] shadow-sm border border-[#c5d3c0]'
            : 'bg-[#f8f8f3] border border-[#c5d3c0] shadow-2xs'
        }`}
      >
        <RedbudTreeVector className={sizeMap.tree} />
      </div>

      {/* Authentic Vertical Crimson Rule from RedBud Business Card */}
      <div
        className={`w-[1.5px] ${sizeMap.dividerH} shrink-0 ${
          isLight ? 'bg-[#d9534f]/85' : 'bg-[#9e2220]'
        }`}
        aria-hidden="true"
      />

      {/* Right Typography Lockup: RedBud + Lawn Maintenance LLC */}
      <div className="flex flex-col justify-center min-w-0">
        <span
          className={`font-brand-serif font-bold tracking-tight leading-none whitespace-nowrap ${
            sizeMap.title
          } ${isLight ? 'text-[#f8f8f3]' : 'text-[#1c4c2b]'}`}
        >
          RedBud
        </span>

        <span
          className={`font-sans font-medium tracking-tight leading-tight whitespace-nowrap mt-0.5 ${
            sizeMap.sub
          } ${isLight ? 'text-[#dbe7d8]' : 'text-[#1c4c2b]'}`}
        >
          Lawn Maintenance LLC
        </span>

        {showDivider && (
          <RedbudLeafDivider
            className="w-full max-w-[230px] my-1"
            lineColorClass={isLight ? 'bg-[#d9534f]/80' : 'bg-[#9e2220]'}
          />
        )}

        {showTagline && (
          <p
            className={`font-sans italic leading-tight whitespace-nowrap ${sizeMap.tag} ${
              hideTaglineOnMobile ? 'hidden md:block' : ''
            } ${isLight ? 'text-[#eef2e8]/90' : 'text-slate-800'}`}
          >
            Affordable lawn care you can count on
          </p>
        )}
      </div>
    </div>
  );
};

/**
 * Printable & Preview Door-Hanger / Business Card Header matching `redbud_card_full.png`
 */
export const RedbudDoorHangerHeader: React.FC<{
  className?: string;
  compact?: boolean;
}> = ({ className = '', compact = false }) => (
  <div
    className={`bg-[#f8f8f3] border border-[#c5d3c0] rounded-2xl p-4 sm:p-5 shadow-2xs ${className}`}
  >
    <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
      {/* Front Card Lockup */}
      <div className="flex items-center gap-3.5 sm:gap-4">
        <RedbudTreeVector className={compact ? 'w-14 h-14' : 'w-20 h-20'} />
        <div className="w-[1.5px] h-16 sm:h-20 bg-[#9e2220] shrink-0" />
        <div className="text-left">
          <div
            className={`font-brand-serif font-bold text-[#1c4c2b] leading-none tracking-tight ${
              compact ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'
            }`}
          >
            RedBud
          </div>
          <div className="font-sans font-medium text-[#1c4c2b] text-xs sm:text-sm mt-0.5">
            Lawn Maintenance LLC
          </div>
          <RedbudLeafDivider className="w-full max-w-[210px] my-1" />
          <div className="text-xs sm:text-sm font-bold text-slate-900 leading-tight">
            Jesse Randolph
          </div>
          <div className="text-[11px] italic text-slate-700 leading-tight">
            Owner &amp; Operator
          </div>
          <div className="text-[11px] italic text-slate-800 mt-0.5">
            Affordable lawn care you can count on
          </div>
        </div>
      </div>

      {/* Back Card Contact & Service Strip */}
      <div className="flex flex-col items-center sm:items-end text-center sm:text-right border-t sm:border-t-0 pt-3 sm:pt-0 border-[#c5d3c0] w-full sm:w-auto">
        <a
          href="tel:6892454248"
          className="font-brand-serif font-bold text-2xl sm:text-3xl text-[#1c4c2b] tracking-tight hover:underline"
        >
          689-245-4248
        </a>
        <RedbudLeafDivider className="w-44 my-1" />
        <div className="text-xs font-medium text-slate-900">
          Call or text for a free estimate
        </div>
        <div className="text-[11px] text-slate-800 mt-1 flex flex-wrap items-center justify-center sm:justify-end gap-x-1.5 gap-y-0.5">
          <span>Mowing</span>
          <span className="text-[#9e2220] font-bold">•</span>
          <span>Edging</span>
          <span className="text-[#9e2220] font-bold">•</span>
          <span>Trimming</span>
          <span className="text-[#9e2220] font-bold">•</span>
          <span>Cleanup</span>
          <span className="text-[#9e2220] font-bold">•</span>
          <span>Irrigation</span>
          <span className="text-[#9e2220] font-bold">•</span>
          <span>Design/Installation</span>
          <span className="text-[#9e2220] font-bold">•</span>
          <span className="font-semibold">MORE</span>
        </div>
        <div className="text-[11px] font-sans text-slate-800 mt-1">
          redbudmaintenancellc@gmail.com
        </div>
      </div>
    </div>
  </div>
);

/**
 * Compact Business Card Service Strip matching the back of `redbud_card_full.png`
 * "Mowing • Edging • Trimming • Cleanup • Irrigation • Design/Installation • MORE"
 */
export const RedbudServicesBulletStrip: React.FC<{
  className?: string;
  variant?: 'light' | 'dark';
}> = ({ className = '', variant = 'dark' }) => {
  const services = [
    'Mowing',
    'Edging',
    'Trimming',
    'Cleanup',
    'Irrigation',
    'Design/Installation',
    'MORE',
  ];
  const isLight = variant === 'light';

  return (
    <div
      className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-sans font-medium ${
        isLight ? 'text-[#f8f8f3]/90' : 'text-slate-800'
      } ${className}`}
    >
      {services.map((service, index) => (
        <React.Fragment key={service}>
          <span className="whitespace-nowrap">{service}</span>
          {index < services.length - 1 && (
            <span
              className={`font-bold select-none ${
                isLight ? 'text-[#ef4444]' : 'text-[#9e2220]'
              }`}
              aria-hidden="true"
            >
              •
            </span>
          )}
        </React.Fragment>
      ))}
    </div>
  );
};
