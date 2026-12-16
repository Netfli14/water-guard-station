/** The horizon and its fragmented reflection share one coordinate system. */
export function RiverSun() {
  return <svg className="wg-sunset" viewBox="0 0 700 520" aria-hidden="true">
    <defs>
      <linearGradient id="wg-dusk" x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#fff183" />
        <stop offset=".55" stopColor="#ffda39" />
        <stop offset="1" stopColor="#ffb426" />
      </linearGradient>
      <linearGradient id="wg-reflection" gradientUnits="userSpaceOnUse" x1="90" x2="610">
        <stop stopColor="#ffd947" stopOpacity="0"/>
        <stop offset=".18" stopColor="#ffd947"/>
        <stop offset=".8" stopColor="#ffe971"/>
        <stop offset="1" stopColor="#ffcb28" stopOpacity="0"/>
      </linearGradient>
    </defs>
    <g className="wg-solar-disc">
      <path d="M139 271a213 213 0 1 1 426 0Z" fill="url(#wg-dusk)"/>
      <g fill="none" stroke="#ffe864">
        <path d="M118 271a234 234 0 1 1 468 0" opacity=".56"/>
        <path d="M98 271a254 254 0 1 1 508 0" opacity=".45" strokeDasharray="1 6" strokeWidth="3"/>
      </g>
      <circle className="wg-orbit" cx="118" cy="271" r="5" fill="#fff29c"/>
    </g>
    <g fill="none" stroke="url(#wg-reflection)">
      <path d="M0 272H700" strokeWidth="2"/>
      {Array.from({length:24}, (_, i) => {
        const y = 278 + i * 6 + i * i * .16;
        const half = 216 - i * 7;
        const shift = (i * 47 % 73) - 36;
        return <path key={i} className="wg-reflection" d={`M${352 - half + shift} ${y}h${half * 2}`}
          strokeWidth={Math.max(1, 5 - i * .19)} opacity={.82 - i / 30}
          style={{animationDelay: `-${i * .67}s`}}/>;
      })}
    </g>
    <g fill="none" stroke="#58e4d0">
      {[0, 1, 2].map(i => <ellipse key={i} cx="350" cy="381" rx="275" ry="58"
        className="wg-wake" style={{animationDelay:`-${i*2}s`}} opacity=".26"/>)}
    </g>
  </svg>;
}
