import {
  EYE_COLORS,
  HAIR_COLORS,
  LIP_COLORS,
  SKIN_TONES,
  type DressUpLook,
} from '../engine/dressupEngine';

/**
 * Seamless 10-Layer Anime/Fashion Paper-Doll SVG Rig (unified 320x560 coordinate frame).
 * Every hair piece, garment, coat, sock, shoe, accessory, and handbag aligns natively
 * to the EXACT same anatomical anchor points (head center 160,104; neck 147..173;
 * shoulders 108..212; waist 131..189; hips 118..202; knees y=388; ankles y=492).
 */
export function PaperDollCanvas({ look }: { look: DressUpLook }) {
  const hair = HAIR_COLORS.find((h) => h.id === look.hairColor) ?? HAIR_COLORS[0];
  const skin = SKIN_TONES.find((s) => s.id === look.skinTone) ?? SKIN_TONES[0];
  const eyeCol = EYE_COLORS.find((e) => e.id === look.eyeColor)?.hex ?? '#8b5a2b';
  const lipCol = LIP_COLORS.find((l) => l.id === look.lipColor)?.hex ?? '#f48999';

  return (
    <svg viewBox="0 0 320 560" className="du-doll-svg" role="img" aria-label="精绘纸娃娃换装舞台">
      <defs>
        <linearGradient id="pdHairGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={hair.hi} />
          <stop offset="35%" stopColor={hair.base} />
          <stop offset="100%" stopColor={hair.shade} />
        </linearGradient>
        <linearGradient id="pdSkinGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={skin.base} />
          <stop offset="100%" stopColor={skin.shade} />
        </linearGradient>
        <radialGradient id="pdBlush" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fb7185" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#fb7185" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="pdFloorShadow" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#1e1b4b" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#1e1b4b" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Layer 0: Illustrated Scenic Stage Details */}
      {look.backdrop === 'sakura' && (
        <g opacity="0.72">
          <path d="M0,45 Q75,20 130,68" fill="none" stroke="#881337" strokeWidth="6" strokeLinecap="round" />
          <circle cx="48" cy="40" r="14" fill="#f9a8d4" />
          <circle cx="78" cy="54" r="11" fill="#fbcfe8" />
          <circle cx="275" cy="90" r="7" fill="#f9a8d4" />
          <circle cx="42" cy="185" r="5" fill="#f472b6" />
          <circle cx="262" cy="240" r="6" fill="#fbcfe8" />
          <circle cx="64" cy="310" r="4" fill="#f9a8d4" />
        </g>
      )}
      {look.backdrop === 'paris' && (
        <g opacity="0.3" fill="#475569">
          <path d="M245,420 L254,300 L262,210 L268,210 L276,300 L285,420 L270,420 Q265,375 260,420 Z" />
          <rect x="250" y="325" width="30" height="7" rx="2" />
          <rect x="256" y="255" width="18" height="6" rx="2" />
        </g>
      )}
      {look.backdrop === 'redcarpet' && (
        <g>
          <polygon points="85,560 120,440 200,440 235,560" fill="#ef4444" opacity="0.65" />
          <polygon points="35,0 135,0 175,540 125,540" fill="#fef08a" opacity="0.09" />
          <polygon points="285,0 185,0 145,540 195,540" fill="#fef08a" opacity="0.09" />
        </g>
      )}
      {look.backdrop === 'starlight' && (
        <g fill="#fde047" opacity="0.72">
          <circle cx="46" cy="84" r="3" />
          <circle cx="272" cy="64" r="4" />
          <circle cx="255" cy="180" r="2.5" />
          <circle cx="52" cy="260" r="3.5" />
          <path d="M40,150 L43,159 L52,162 L43,165 L40,174 L37,165 L28,162 L37,159 Z" />
          <path d="M276,120 L279,128 L287,131 L279,134 L276,142 L273,134 L265,131 L273,128 Z" />
        </g>
      )}
      {look.backdrop === 'beach' && (
        <g>
          <circle cx="268" cy="70" r="30" fill="#fef08a" opacity="0.85" />
          <path d="M0,415 Q80,398 160,415 T320,415 L320,560 L0,560 Z" fill="#0284c7" opacity="0.32" />
          <path d="M0,468 Q90,452 180,468 T320,468 L320,560 L0,560 Z" fill="#fde68a" opacity="0.65" />
        </g>
      )}

      {/* Stage Ground Ellipse Shadow */}
      <ellipse cx="160" cy="524" rx="74" ry="12" fill="url(#pdFloorShadow)" />

      {/* Layer 1: Back Hair (drawn behind neck & shoulders) */}
      <g fill="url(#pdHairGrad)" stroke={hair.shade} strokeWidth="2" strokeLinejoin="round">
        {look.hairBack === 'long_straight' && (
          <path d="M104,96 Q98,210 92,316 Q160,334 228,316 Q222,210 216,96 Q204,40 160,40 Q116,40 104,96 Z" />
        )}
        {look.hairBack === 'wavy' && (
          <path d="M102,94 Q88,160 102,215 Q84,262 104,318 Q160,336 216,318 Q236,262 218,215 Q232,160 218,94 Q204,38 160,38 Q116,38 102,94 Z" />
        )}
        {look.hairBack === 'twin_tails' && (
          <>
            <path d="M104,96 Q116,40 160,40 Q204,40 216,96 L208,160 L112,160 Z" />
            <path d="M105,86 Q64,120 56,248 Q70,295 88,284 Q94,205 110,120 Z" />
            <path d="M215,86 Q256,120 264,248 Q250,295 232,284 Q226,205 210,120 Z" />
            <circle cx="106" cy="92" r="9" fill="#f43f5e" stroke="#fff" strokeWidth="1.5" />
            <circle cx="214" cy="92" r="9" fill="#f43f5e" stroke="#fff" strokeWidth="1.5" />
          </>
        )}
        {look.hairBack === 'bun' && (
          <>
            <circle cx="160" cy="40" r="24" />
            <path d="M106,96 Q116,42 160,42 Q204,42 214,96 L208,144 L112,144 Z" />
          </>
        )}
        {look.hairBack === 'bob' && (
          <path d="M102,96 Q98,154 108,176 Q160,186 212,176 Q222,154 218,96 Q204,40 160,40 Q116,40 102,96 Z" />
        )}
        {look.hairBack === 'high_pony' && (
          <>
            <path d="M174,46 Q244,62 248,195 Q236,245 218,225 Q220,136 182,78 Z" />
            <path d="M105,96 Q116,42 160,42 Q204,42 215,96 L208,146 L112,146 Z" />
          </>
        )}
      </g>

      {/* Layer 2: Seamless Full-Body Anatomy (Unified Template) */}
      <g stroke="#a07462" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        {/* Left & Right graceful arms */}
        <path
          d="M116,174 Q94,230 88,280 Q86,294 94,300 L102,296 Q104,282 110,242 L126,188 Z"
          fill="url(#pdSkinGrad)"
        />
        <path
          d="M204,174 Q226,230 232,280 Q234,294 226,300 L218,296 Q216,282 210,242 L194,188 Z"
          fill="url(#pdSkinGrad)"
        />
        {/* Neck seamlessly connecting chin to shoulders */}
        <path d="M148,142 L148,174 Q160,182 172,174 L172,142 Z" fill={skin.shade} />
        {/* Torso + Waist + Hips */}
        <path
          d="M122,168 Q160,158 198,168 L206,182 L188,244 Q202,276 202,296 L118,296 Q118,276 132,244 L114,182 Z"
          fill="url(#pdSkinGrad)"
        />
        {/* Delicate collarbone hint */}
        <path d="M138,180 Q152,184 158,181 M182,180 Q168,184 162,181" fill="none" stroke={skin.shade} strokeWidth="2" />
        {/* Shapely long legs */}
        <path
          d="M122,294 L156,294 L154,394 Q151,448 148,498 L134,498 Q128,448 124,394 Z"
          fill="url(#pdSkinGrad)"
        />
        <path
          d="M164,294 L198,294 L196,394 Q192,448 186,498 L172,498 Q169,448 166,394 Z"
          fill="url(#pdSkinGrad)"
        />
        {/* Ears */}
        <ellipse cx="111" cy="112" rx="6" ry="9" fill={skin.shade} />
        <ellipse cx="209" cy="112" rx="6" ry="9" fill={skin.shade} />
        {/* Graceful Head Oval */}
        <path
          d="M113,98 Q113,56 160,56 Q207,56 207,98 Q207,138 160,154 Q113,138 113,98 Z"
          fill="url(#pdSkinGrad)"
        />
      </g>

      {/* Layer 3: Expressive Facial Features */}
      <g>
        {/* Soft cheek blush */}
        <ellipse cx="132" cy="121" rx="12" ry="6.5" fill="url(#pdBlush)" />
        <ellipse cx="188" cy="121" rx="12" ry="6.5" fill="url(#pdBlush)" />
        {/* Eyebrows */}
        <path d="M124,95 Q136,89 147,94" fill="none" stroke={hair.shade} strokeWidth="2.4" strokeLinecap="round" />
        <path d="M173,94 Q184,89 196,95" fill="none" stroke={hair.shade} strokeWidth="2.4" strokeLinecap="round" />
        {/* Eyes */}
        {look.eyeStyle === 'smiling' ? (
          <>
            <path d="M126,110 Q137,99 148,110" fill="none" stroke="#1e293b" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M172,110 Q183,99 194,110" fill="none" stroke="#1e293b" strokeWidth="3.2" strokeLinecap="round" />
          </>
        ) : (
          [137, 183].map((ex, i) => (
            <g key={i}>
              <ellipse cx={ex} cy="109" rx={look.eyeStyle === 'starry' ? 10 : 9.5} ry={look.eyeStyle === 'cat' ? 7.5 : 8.8} fill="#ffffff" stroke="#1e293b" strokeWidth="1.5" />
              <ellipse cx={ex} cy="109.5" rx="6.6" ry="7.2" fill={eyeCol} />
              <circle cx={ex} cy="110" r="3.4" fill="#0f172a" />
              <circle cx={ex - 2.4} cy="106.5" r="2.6" fill="#ffffff" />
              <circle cx={ex + 2.5} cy="113" r="1.2" fill="#ffffff" opacity="0.85" />
              {/* Eyelash wing */}
              <path
                d={
                  i === 0
                    ? `M${ex - 11},106 Q${ex},98 ${ex + 10},104`
                    : `M${ex - 10},104 Q${ex},98 ${ex + 11},106`
                }
                fill="none"
                stroke="#0f172a"
                strokeWidth={look.eyeStyle === 'cat' ? '3.4' : '2.8'}
                strokeLinecap="round"
              />
            </g>
          ))
        )}
        {/* Delicate nose */}
        <path d="M159,120 Q161,125 158,126" fill="none" stroke={skin.shade} strokeWidth="1.8" strokeLinecap="round" />
        {/* Glossy lips */}
        <path d="M149,136 Q160,145 171,136 Q160,139 149,136 Z" fill={lipCol} />
        <ellipse cx="158" cy="138.8" rx="3.2" ry="1.1" fill="#ffffff" opacity="0.55" />
      </g>

      {/* Layer 4: Socks / Stockings */}
      {look.socks === 'white_knee' && (
        <g fill="#fffdf9" stroke="#d6d3d1" strokeWidth="1.4">
          <path d="M126,348 L155,348 L154,394 Q151,448 148,498 L134,498 Q128,448 124,394 Z" />
          <path d="M165,348 L194,348 L196,394 Q192,448 186,498 L172,498 Q169,448 166,394 Z" />
        </g>
      )}
      {look.socks === 'black_sheer' && (
        <g fill="#0f172a" opacity="0.56">
          <path d="M122,294 L156,294 L154,394 Q151,448 148,498 L134,498 Q128,448 124,394 Z" />
          <path d="M164,294 L198,294 L196,394 Q192,448 186,498 L172,498 Q169,448 166,394 Z" />
        </g>
      )}
      {look.socks === 'stripe_jk' && (
        <g>
          <path d="M128,392 L154,392 L148,498 L134,498 Z" fill="#1e293b" />
          <path d="M166,392 L192,392 L186,498 L172,498 Z" fill="#1e293b" />
          <line x1="128" y1="402" x2="154" y2="402" stroke="#f8fafc" strokeWidth="4" />
          <line x1="128" y1="412" x2="154" y2="412" stroke="#f8fafc" strokeWidth="3" />
          <line x1="166" y1="402" x2="192" y2="402" stroke="#f8fafc" strokeWidth="4" />
          <line x1="166" y1="412" x2="192" y2="412" stroke="#f8fafc" strokeWidth="3" />
        </g>
      )}
      {look.socks === 'lace_ankle' && (
        <g fill="#fffdf9" stroke="#e2e8f0" strokeWidth="1.2">
          <path d="M130,456 L151,456 L148,498 L134,498 Z" />
          <path d="M169,456 L190,456 L186,498 L172,498 Z" />
        </g>
      )}

      {/* Layer 5: Shoes fitted precisely to feet */}
      {look.shoes === 'maryjane' && (
        <g fill="#111827" stroke="#374151" strokeWidth="1.5">
          <path d="M130,490 L150,490 L152,516 Q140,524 126,515 Z" />
          <path d="M170,490 L190,490 L194,515 Q180,524 168,516 Z" />
          <rect x="131" y="497" width="18" height="3.5" rx="1" fill="#fde68a" />
          <rect x="171" y="497" width="18" height="3.5" rx="1" fill="#fde68a" />
        </g>
      )}
      {look.shoes === 'red_heels' && (
        <g fill="#991b1b" stroke="#450a0a" strokeWidth="1.5">
          <path d="M132,490 L150,490 L152,518 Q140,526 128,516 Z" />
          <path d="M170,490 L188,490 L192,516 Q180,526 168,518 Z" />
          <path d="M130,497 L150,497 M170,497 L190,497" stroke="#fde047" strokeWidth="2.5" />
        </g>
      )}
      {look.shoes === 'sneakers' && (
        <g fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.8">
          <rect x="124" y="488" width="29" height="29" rx="9" />
          <rect x="167" y="488" width="29" height="29" rx="9" />
          <rect x="124" y="509" width="29" height="8" rx="4" fill="#cbd5e1" />
          <rect x="167" y="509" width="29" height="8" rx="4" fill="#cbd5e1" />
        </g>
      )}
      {look.shoes === 'ugg_boots' && (
        <g>
          <path d="M126,456 L153,456 L154,518 Q140,524 124,516 Z" fill="#c49a6c" stroke="#785028" strokeWidth="1.5" />
          <path d="M167,456 L194,456 L196,516 Q180,524 166,518 Z" fill="#c49a6c" stroke="#785028" strokeWidth="1.5" />
          <rect x="124" y="452" width="31" height="12" rx="6" fill="#fef3c7" stroke="#d6d3d1" />
          <rect x="165" y="452" width="31" height="12" rx="6" fill="#fef3c7" stroke="#d6d3d1" />
        </g>
      )}
      {look.shoes === 'ballet' && (
        <g fill="#f472b6" stroke="#be185d" strokeWidth="1.4">
          <path d="M130,492 L150,492 L152,516 Q140,523 128,515 Z" />
          <path d="M170,492 L190,492 L192,515 Q180,523 168,516 Z" />
          <path d="M132,482 L148,494 M148,482 L132,494 M172,482 L188,494 M188,482 L172,494" stroke="#fbcfe8" strokeWidth="2" />
        </g>
      )}
      {look.shoes === 'combat_boots' && (
        <g fill="#1f2937" stroke="#030712" strokeWidth="1.8">
          <path d="M126,448 L153,448 L155,519 Q140,525 123,517 Z" />
          <path d="M167,448 L194,448 L197,517 Q180,525 165,519 Z" />
          <rect x="124" y="510" width="32" height="8" rx="3" fill="#0f172a" />
          <rect x="165" y="510" width="32" height="8" rx="3" fill="#0f172a" />
        </g>
      )}

      {/* Layer 6 & 7: Either FULL DRESS or BOTTOM + TOP separates */}
      {look.dress !== 'none' ? (
        <g>
          {look.dress === 'lolita_pink' && (
            <g>
              <path d="M122,186 Q160,174 198,186 L189,246 L131,246 Z" fill="#f9a8d4" stroke="#be185d" strokeWidth="2" />
              {/* Fluffy tiered skirt */}
              <path d="M131,246 Q160,238 189,246 L236,356 Q160,382 84,356 Z" fill="#f472b6" stroke="#be185d" strokeWidth="2" />
              <path d="M90,340 Q160,362 230,340 L236,356 Q160,382 84,356 Z" fill="#fffdf9" opacity="0.92" />
              {/* Waist bow */}
              <path d="M160,248 C138,236 134,256 154,258 Z M160,248 C182,236 186,256 166,258 Z" fill="#fffdf9" stroke="#be185d" strokeWidth="1.4" />
              <circle cx="160" cy="249" r="5" fill="#fbbf24" />
              {/* Puff sleeves */}
              <ellipse cx="116" cy="188" rx="16" ry="18" fill="#fbcfe8" stroke="#be185d" strokeWidth="1.6" />
              <ellipse cx="204" cy="188" rx="16" ry="18" fill="#fbcfe8" stroke="#be185d" strokeWidth="1.6" />
            </g>
          )}
          {look.dress === 'velvet_gown' && (
            <g>
              <path d="M126,192 Q160,180 194,192 L187,252 L222,474 Q160,496 98,474 L133,252 Z" fill="#881337" stroke="#4c0519" strokeWidth="2.2" />
              <path d="M126,192 Q160,206 194,192" fill="none" stroke="#fde68a" strokeWidth="4" strokeDasharray="3 3" />
              <path d="M133,252 Q160,260 187,252" fill="none" stroke="#fbbf24" strokeWidth="3" />
              {/* High slit showing leg elegantly */}
              <path d="M174,352 L198,478 L178,476 Z" fill={skin.base} opacity="0.88" />
            </g>
          )}
          {look.dress === 'qipao_jade' && (
            <g>
              <path d="M144,166 L176,166 L196,192 L186,252 Q204,295 198,442 L122,442 Q116,295 134,252 L124,192 Z" fill="#0f766e" stroke="#115e59" strokeWidth="2" />
              <path d="M146,168 L174,168 L184,210" fill="none" stroke="#fde68a" strokeWidth="3" />
              <circle cx="166" cy="184" r="3" fill="#fde047" />
              <circle cx="176" cy="198" r="3" fill="#fde047" />
              <circle cx="152" cy="312" r="14" fill="#99f6e4" opacity="0.32" />
              <circle cx="172" cy="356" r="11" fill="#fde68a" opacity="0.32" />
              <path d="M130,368 L122,442 L138,442 Z" fill={skin.base} />
            </g>
          )}
          {look.dress === 'star_gown' && (
            <g>
              <path d="M126,188 Q160,178 194,188 L186,246 L134,246 Z" fill="#312e81" stroke="#c084fc" strokeWidth="2" />
              <path d="M134,246 L186,246 L252,482 Q160,510 68,482 Z" fill="#4c1d95" stroke="#a855f7" strokeWidth="2" />
              <path d="M134,246 L186,246 L220,445 Q160,468 100,445 Z" fill="#818cf8" opacity="0.35" />
              <circle cx="145" cy="320" r="3.5" fill="#fef08a" />
              <circle cx="188" cy="368" r="3" fill="#fff" />
              <circle cx="122" cy="410" r="4" fill="#fde047" />
              <circle cx="204" cy="432" r="2.8" fill="#fef08a" />
            </g>
          )}
          {look.dress === 'floral_maxi' && (
            <g>
              <path d="M128,186 Q160,198 192,186 L188,244 L222,444 Q160,466 98,444 L132,244 Z" fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.8" />
              <line x1="133" y1="168" x2="133" y2="188" stroke="#0284c7" strokeWidth="3" />
              <line x1="187" y1="168" x2="187" y2="188" stroke="#0284c7" strokeWidth="3" />
              {[
                [144, 290, '#f472b6'], [178, 326, '#fbbf24'], [136, 378, '#38bdf8'],
                [188, 404, '#f472b6'], [156, 420, '#fbbf24'], [162, 260, '#34d399'],
              ].map(([fx, fy, fc], i) => (
                <circle key={i} cx={fx as number} cy={fy as number} r="6.5" fill={fc as string} opacity="0.82" />
              ))}
            </g>
          )}
          {look.dress === 'champagne_silk' && (
            <g>
              <path d="M128,188 Q160,180 192,188 L186,246 L210,418 Q160,438 110,418 L134,246 Z" fill="#f5deb3" stroke="#b45309" strokeWidth="1.8" />
              <path d="M134,246 Q160,256 186,246" fill="none" stroke="#d97706" strokeWidth="3" />
              <path d="M150,252 L144,370 M172,254 L182,360" stroke="#ffffff" strokeWidth="3" opacity="0.45" />
            </g>
          )}
          {look.dress === 'winter_coat_dress' && (
            <g>
              <path d="M116,174 Q160,160 204,174 L218,342 Q160,364 102,342 Z" fill="#92400e" stroke="#451a03" strokeWidth="2.2" />
              {/* Fluffy cream fur collar */}
              <path d="M124,172 Q160,198 196,172 Q188,162 160,168 Q132,162 124,172 Z" fill="#fef3c7" stroke="#d6d3d1" strokeWidth="2" />
              <rect x="104" y="330" width="112" height="14" rx="7" fill="#fef3c7" stroke="#d6d3d1" />
              <circle cx="160" cy="212" r="4" fill="#fde68a" />
              <circle cx="160" cy="242" r="4" fill="#fde68a" />
              <circle cx="160" cy="272" r="4" fill="#fde68a" />
            </g>
          )}
        </g>
      ) : (
        <g>
          {/* BOTTOM */}
          {look.bottom === 'jk_pleated' && (
            <g>
              <path d="M130,248 L190,248 L210,336 Q160,348 110,336 Z" fill="#1e3a5f" stroke="#0f172a" strokeWidth="1.8" />
              {[136, 148, 160, 172, 184].map((px) => (
                <line key={px} x1={px} y1="250" x2={px + (px - 160) * 0.45} y2="338" stroke="#3b82f6" strokeWidth="1.2" opacity="0.7" />
              ))}
            </g>
          )}
          {look.bottom === 'pink_aline' && (
            <path d="M130,248 L190,248 L208,334 Q160,348 112,334 Z" fill="#f9a8d4" stroke="#db2777" strokeWidth="1.8" />
          )}
          {look.bottom === 'denim_flare' && (
            <g fill="#2563eb" stroke="#1e3a8a" strokeWidth="1.8">
              <path d="M126,248 L194,248 L194,394 L208,494 L166,494 L164,344 L156,344 L154,494 L112,494 L126,394 Z" />
            </g>
          )}
          {look.bottom === 'velvet_pencil' && (
            <path d="M128,248 L192,248 Q202,312 192,374 L128,374 Q118,312 128,248 Z" fill="#1f2937" stroke="#030712" strokeWidth="1.8" />
          )}
          {look.bottom === 'cream_midi' && (
            <path d="M130,248 L190,248 L216,416 Q160,434 104,416 Z" fill="#fef3c7" stroke="#d97706" strokeWidth="1.6" />
          )}
          {look.bottom === 'white_wide' && (
            <path d="M124,248 L196,248 L208,496 L166,496 L162,336 L158,336 L154,496 L112,496 Z" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1.8" />
          )}

          {/* TOP */}
          {look.top === 'jk_shirt' && (
            <g>
              <path d="M120,174 L144,166 L176,166 L200,174 L214,218 L196,226 L190,196 L188,252 L132,252 L130,196 L124,226 L106,218 Z" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.8" />
              <path d="M142,168 L160,186 L178,168 L184,186 L160,204 L136,186 Z" fill="#1e3a5f" />
              <path d="M160,188 L148,202 L160,210 L172,202 Z" fill="#dc2626" />
            </g>
          )}
          {look.top === 'puff_blouse' && (
            <g fill="#fce7f3" stroke="#db2777" strokeWidth="1.6">
              <path d="M122,174 Q160,164 198,174 L188,252 L132,252 Z" />
              <ellipse cx="114" cy="196" rx="16" ry="22" />
              <ellipse cx="206" cy="196" rx="16" ry="22" />
              <circle cx="160" cy="198" r="3" fill="#db2777" />
              <circle cx="160" cy="218" r="3" fill="#db2777" />
            </g>
          )}
          {look.top === 'knit_offshoulder' && (
            <g fill="#fde68a" stroke="#b45309" strokeWidth="1.8">
              <path d="M110,188 Q160,202 210,188 L198,250 L122,250 Z" />
              <path d="M108,190 L98,262 L114,264 L124,200 Z" />
              <path d="M212,190 L222,262 L206,264 L196,200 Z" />
            </g>
          )}
          {look.top === 'ribbon_chiffon' && (
            <g fill="#e0f2fe" stroke="#0284c7" strokeWidth="1.6">
              <path d="M124,174 Q160,166 196,174 L188,250 L132,250 Z" />
              <path d="M150,180 L160,192 L170,180 L160,214 Z" fill="#0284c7" />
            </g>
          )}
          {look.top === 'crop_black' && (
            <path d="M124,176 Q160,186 196,176 L186,232 L134,232 Z" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
          )}
          {look.top === 'turtleneck_red' && (
            <g fill="#7f1d1d" stroke="#450a0a" strokeWidth="1.8">
              <rect x="145" y="156" width="30" height="20" rx="5" />
              <path d="M120,174 L200,174 L218,268 L202,272 L190,206 L188,252 L132,252 L130,206 L118,272 L102,268 Z" />
            </g>
          )}
        </g>
      )}

      {/* Layer 8: Outerwear / Coat */}
      {look.coat === 'trench' && (
        <g fill="#d6bc93" stroke="#85653d" strokeWidth="2">
          <path d="M114,174 L144,168 L142,386 L96,382 L106,250 L92,286 L80,280 L108,186 Z" />
          <path d="M206,174 L176,168 L178,386 L224,382 L214,250 L228,286 L240,280 L212,186 Z" />
        </g>
      )}
      {look.coat === 'cardigan' && (
        <g fill="#fef3c7" stroke="#d97706" strokeWidth="1.8" opacity="0.96">
          <path d="M114,176 L142,172 L138,276 L106,274 L96,262 L108,188 Z" />
          <path d="M206,176 L178,172 L182,276 L214,274 L224,262 L212,188 Z" />
        </g>
      )}
      {look.coat === 'leather' && (
        <g fill="#1e293b" stroke="#030712" strokeWidth="2">
          <path d="M114,172 L144,170 L138,254 L106,252 L92,268 L82,262 L106,184 Z" />
          <path d="M206,172 L176,170 L182,254 L214,252 L228,268 L238,262 L214,184 Z" />
          <line x1="126" y1="186" x2="126" y2="240" stroke="#94a3b8" strokeWidth="2" />
        </g>
      )}
      {look.coat === 'cape' && (
        <g fill="#fbcfe8" stroke="#be185d" strokeWidth="2">
          <path d="M112,172 Q160,156 208,172 L224,254 Q190,264 176,248 L174,190 L146,190 L144,248 Q130,264 96,254 Z" />
        </g>
      )}

      {/* Layer 9: Front Hair / Bangs cleanly framing forehead */}
      <g fill="url(#pdHairGrad)" stroke={hair.shade} strokeWidth="1.8" strokeLinejoin="round">
        {look.hairFront === 'air' && (
          <path d="M110,104 Q112,50 160,48 Q208,50 210,104 L198,90 Q186,102 178,86 Q168,105 160,88 Q150,106 140,86 Q130,102 120,90 Z" />
        )}
        {look.hairFront === 'side' && (
          <path d="M108,116 Q110,48 162,48 Q210,48 212,110 Q196,86 170,74 Q142,88 122,126 Z" />
        )}
        {look.hairFront === 'hime' && (
          <>
            <path d="M110,100 Q114,48 160,48 Q206,48 210,100 L204,88 Q160,96 116,88 Z" />
            <path d="M108,92 L124,96 L120,152 L106,144 Z" />
            <path d="M212,92 L196,96 L200,152 L214,144 Z" />
          </>
        )}
        {look.hairFront === 'curtain' && (
          <path d="M108,118 Q112,48 160,48 Q208,48 212,118 Q186,98 160,72 Q134,98 108,118 Z" />
        )}
      </g>

      {/* Layer 10: Accessories & Handbag */}
      {look.accessory === 'tiara' && (
        <g transform="translate(122, 24)">
          <path d="M4,34 L14,12 L28,24 L38,2 L48,24 L62,12 L72,34 Z" fill="#fde047" stroke="#b45309" strokeWidth="2.2" />
          <circle cx="38" cy="18" r="4" fill="#ef4444" />
          <circle cx="19" cy="24" r="3" fill="#38bdf8" />
          <circle cx="57" cy="24" r="3" fill="#38bdf8" />
        </g>
      )}
      {look.accessory === 'flower_crown' && (
        <g transform="translate(106, 40)">
          {[[14, 18, '#f9a8d4'], [34, 10, '#fde68a'], [54, 7, '#fbcfe8'], [74, 10, '#fff'], [94, 18, '#f472b6']].map(([x, y, c], i) => (
            <g key={i} transform={`translate(${x}, ${y})`}>
              <circle r="8.5" fill={c as string} stroke="#be185d" strokeWidth="1.2" />
              <circle r="3" fill="#fbbf24" />
            </g>
          ))}
        </g>
      )}
      {look.accessory === 'beret' && (
        <g transform="translate(108, 22)">
          <ellipse cx="52" cy="28" rx="46" ry="18" fill="#881337" stroke="#4c0519" strokeWidth="2.2" transform="rotate(-10 52 28)" />
          <line x1="56" y1="8" x2="58" y2="0" stroke="#4c0519" strokeWidth="4" strokeLinecap="round" />
        </g>
      )}
      {look.accessory === 'ribbon' && (
        <g transform="translate(124, 34)">
          <path d="M36,20 C12,2 4,26 16,32 C24,36 32,28 36,22 Z" fill="#f43f5e" stroke="#9f1239" strokeWidth="1.8" />
          <path d="M36,20 C60,2 68,26 56,32 C48,36 40,28 36,22 Z" fill="#f43f5e" stroke="#9f1239" strokeWidth="1.8" />
          <circle cx="36" cy="21" r="5.5" fill="#fda4af" stroke="#9f1239" strokeWidth="1.8" />
        </g>
      )}
      {look.accessory === 'sunglasses' && (
        <g transform="translate(118, 96)">
          <rect x="4" y="2" width="32" height="20" rx="8" fill="#0f172a" stroke="#f59e0b" strokeWidth="2.5" opacity="0.92" />
          <rect x="48" y="2" width="32" height="20" rx="8" fill="#0f172a" stroke="#f59e0b" strokeWidth="2.5" opacity="0.92" />
          <line x1="36" y1="11" x2="48" y2="11" stroke="#f59e0b" strokeWidth="3" />
          <path d="M10,7 L20,7 M54,7 L64,7" stroke="#fff" strokeWidth="2" opacity="0.6" strokeLinecap="round" />
        </g>
      )}
      {look.accessory === 'pearl_necklace' && (
        <g transform="translate(128, 162)">
          {[0, 1, 2, 3, 4, 5, 6].map((i) => {
            const t = i / 6;
            return (
              <circle
                key={i}
                cx={6 + t * 52}
                cy={Math.sin(t * Math.PI) * 14}
                r={i === 3 ? 4.8 : 3.6}
                fill="#fffdf7"
                stroke="#d6d3d1"
                strokeWidth="1"
              />
            );
          })}
        </g>
      )}

      {/* Handbags held gracefully at right hand */}
      {look.handbag === 'chanel_bag' && (
        <g transform="translate(216, 286)">
          <path d="M12,0 Q18,22 18,34 M28,0 Q22,22 22,34" fill="none" stroke="#fbbf24" strokeWidth="2.4" />
          <rect x="4" y="32" width="34" height="26" rx="5" fill="#1e293b" stroke="#fbbf24" strokeWidth="2" />
          <path d="M4,36 L21,49 L38,36" fill="none" stroke="#fbbf24" strokeWidth="1.6" />
          <circle cx="21" cy="48" r="2.6" fill="#fde047" />
        </g>
      )}
      {look.handbag === 'straw_bag' && (
        <g transform="translate(214, 288)">
          <path d="M10,24 Q22,4 34,24" fill="none" stroke="#92400e" strokeWidth="3" />
          <path d="M4,24 L40,24 L36,56 L8,56 Z" fill="#fde68a" stroke="#b45309" strokeWidth="2" />
          <line x1="8" y1="36" x2="36" y2="36" stroke="#d97706" strokeWidth="1.6" />
          <line x1="9" y1="46" x2="35" y2="46" stroke="#d97706" strokeWidth="1.6" />
        </g>
      )}
      {look.handbag === 'heart_bag' && (
        <g transform="translate(214, 286)">
          <path d="M12,18 Q22,0 32,18" fill="none" stroke="#be185d" strokeWidth="2.4" />
          <path d="M22,54 C18,50 4,38 4,28 C4,20 11,16 17,20 C20,22 22,25 22,25 C22,25 24,22 27,20 C33,16 40,20 40,28 C40,38 26,50 22,54 Z" fill="#f472b6" stroke="#be185d" strokeWidth="2" />
          <circle cx="22" cy="34" r="3" fill="#fef08a" />
        </g>
      )}
    </svg>
  );
}
