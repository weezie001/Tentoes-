'use client';

import type { TryOnPhotoGuide } from '@/lib/try-on';

type Props = {
  guide: TryOnPhotoGuide;
  overlay?: boolean;
};

export function TryOnSilhouette({ guide, overlay = false }: Props) {
  const { silhouette, highlightZone, shortLabel } = guide;

  return (
    <div className={overlay ? 'try-on-silhouette try-on-silhouette-overlay' : 'try-on-silhouette'} aria-hidden="true">
      <svg viewBox="0 0 320 400" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-label={shortLabel}>
        {/* Viewfinder corner brackets */}
        <path d="M22 50V22H50M270 22H298V50M298 350V378H270M50 378H22V350" stroke="currentColor" strokeOpacity="0.45" strokeWidth="2" />

        {silhouette === 'headshot' && <>
          {/* Headroom line */}
          <line x1="76" y1="54" x2="244" y2="54" stroke="#e1251b" strokeDasharray="5 5" strokeWidth="1.5" />
          <text x="160" y="45" textAnchor="middle" fill="#f3f3f3" fontSize="9" fontFamily="monospace" letterSpacing="1.6">LEAVE HEADROOM FOR HEADWEAR</text>
          {/* Head & shoulders silhouette */}
          <ellipse cx="160" cy="166" rx="56" ry="70" stroke="currentColor" strokeWidth="2.2" strokeOpacity="0.85" />
          {/* Highlighted headwear crown zone */}
          <path d="M106 146C106 105 130 84 160 84C190 84 214 105 214 146C198 136 180 132 160 132C140 132 122 136 106 146Z" fill="#e1251b" fillOpacity="0.28" stroke="#ff554b" strokeWidth="2" strokeDasharray="5 4" />
          {/* Neck & shoulders */}
          <path d="M136 232V264C98 272 64 294 52 346H268C256 294 222 272 184 264V232" stroke="currentColor" strokeWidth="2.2" strokeOpacity="0.72" />
        </>}

        {silhouette === 'upper_body' && <>
          {/* Head */}
          <ellipse cx="160" cy="78" rx="28" ry="34" stroke="currentColor" strokeWidth="2" strokeOpacity="0.78" />
          {/* Neck */}
          <path d="M148 111V128M172 111V128" stroke="currentColor" strokeWidth="2" strokeOpacity="0.72" />
          {/* Highlighted upper garment zone */}
          <path d="M146 128L102 140C84 146 72 162 66 186L52 252L86 260L98 206V312H222V206L234 260L268 252L254 186C248 162 236 146 218 140L174 128C166 136 154 136 146 128Z" fill="#e1251b" fillOpacity="0.24" stroke="#ff554b" strokeWidth="2.2" strokeDasharray="6 4" />
          {/* Waist / hips continuation */}
          <path d="M100 312L94 366M220 312L226 366M160 326V366" stroke="currentColor" strokeWidth="2" strokeOpacity="0.45" />
          <text x="160" y="226" textAnchor="middle" fill="#ffffff" fontSize="10" fontFamily="monospace" letterSpacing="1.6">TOP REPLACED ONLY</text>
        </>}

        {silhouette === 'full_body' && <>
          {/* Head */}
          <ellipse cx="160" cy="52" rx="18" ry="22" stroke="currentColor" strokeWidth="2" strokeOpacity="0.8" />
          {/* Upper body */}
          <path
            d="M150 75L118 85C108 89 102 98 98 112L86 176L106 180L116 128V198H204V128L214 180L234 176L222 112C218 98 212 89 202 85L170 75Z"
            fill={highlightZone === 'full' ? '#e1251b' : 'none'}
            fillOpacity={highlightZone === 'full' ? 0.24 : 0}
            stroke={highlightZone === 'full' ? '#ff554b' : 'currentColor'}
            strokeWidth="2"
            strokeOpacity={highlightZone === 'full' ? 0.95 : 0.72}
            strokeDasharray={highlightZone === 'full' ? '5 4' : undefined}
          />
          {/* Lower body (Bottoms zone) */}
          <path
            d="M116 198H204L210 342H172L160 250L148 342H110L116 198Z"
            fill="#e1251b"
            fillOpacity="0.26"
            stroke="#ff554b"
            strokeWidth="2.2"
            strokeDasharray="6 4"
          />
          {/* Shoes / ground line */}
          <path d="M108 342L102 358H148L148 342M172 342L172 358H218L212 342" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.65" />
          <line x1="70" y1="362" x2="250" y2="362" stroke="currentColor" strokeOpacity="0.32" strokeWidth="1.5" />
          <text x="160" y={highlightZone === 'lower' ? 236 : 156} textAnchor="middle" fill="#ffffff" fontSize="9.5" fontFamily="monospace" letterSpacing="1.5">
            {highlightZone === 'lower' ? 'BOTTOMS REPLACED ONLY' : 'FULL SET REPLACED ONLY'}
          </text>
        </>}

        {silhouette === 'footwear' && <>
          {/* Lower legs / trouser cuffs */}
          <path d="M90 66L84 224H142L146 66M174 66L178 224H236L230 66" stroke="currentColor" strokeWidth="2.2" strokeOpacity="0.7" />
          {/* Left & right shoes highlighted */}
          <path
            d="M84 224L74 268C64 282 54 294 56 308C58 318 76 322 106 322H144C148 312 146 284 142 224H84Z"
            fill="#e1251b"
            fillOpacity="0.28"
            stroke="#ff554b"
            strokeWidth="2.2"
            strokeDasharray="5 4"
          />
          <path
            d="M178 224C174 284 172 312 176 322H214C244 322 262 318 264 308C266 294 256 282 246 268L236 224H178Z"
            fill="#e1251b"
            fillOpacity="0.28"
            stroke="#ff554b"
            strokeWidth="2.2"
            strokeDasharray="5 4"
          />
          {/* Ground plane */}
          <line x1="36" y1="326" x2="284" y2="326" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.6" />
          <text x="160" y="348" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontFamily="monospace" letterSpacing="1.5">SHOW BOTH FEET ON FLOOR</text>
        </>}

        {silhouette === 'carry' && <>
          <ellipse cx="160" cy="76" rx="26" ry="32" stroke="currentColor" strokeWidth="2" strokeOpacity="0.72" />
          <path d="M146 112L102 126C86 132 76 146 72 170L60 250H94L104 190V336H216V190L226 250H260L248 170C244 146 234 132 218 126L174 112Z" stroke="currentColor" strokeWidth="2" strokeOpacity="0.65" />
          {/* Crossbody strap & bag zone */}
          <line x1="114" y1="126" x2="210" y2="250" stroke="#ff554b" strokeWidth="3" strokeDasharray="5 4" />
          <rect x="184" y="236" width="56" height="68" rx="8" fill="#e1251b" fillOpacity="0.28" stroke="#ff554b" strokeWidth="2.2" strokeDasharray="5 4" />
          <text x="160" y="362" textAnchor="middle" fill="#ffffff" fontSize="9.5" fontFamily="monospace" letterSpacing="1.4">ACCESSORY ADDED ONLY</text>
        </>}
      </svg>
      <div className="try-on-silhouette-caption">
        <span>{guide.shortLabel}</span>
        <strong>{guide.title}</strong>
      </div>
    </div>
  );
}
