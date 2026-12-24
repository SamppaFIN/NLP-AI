// Tarot-kuvitus: jokainen kortti on käsin piirretty SVG, jossa on elävät kasvot.
// Kaikki merkkijonot tässä tiedostossa ovat kiinteää sisältöä, eivät käyttäjän syötettä.

const C = {
  ink: '#1e1b28', bone: '#f3ead6', white: '#fdf8ec', red: '#cf4a2e', redDark: '#a53420',
  ochre: '#e5aa33', ochreDark: '#bf7f1e', sky: '#8cc0c6', skyDark: '#5e98a3', petrol: '#23525b',
  night: '#263653', sage: '#8fa668', sageDark: '#65804a', rose: '#eab49a', skin: '#f4d2b0', stone: '#b9b2a6',
};

let uid = 0;
const S = `stroke="${C.ink}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"`;
const s = (w) => `stroke="${C.ink}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const r1 = (n) => Math.round(n * 10) / 10;
const polar = (cx, cy, r, deg) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [r1(cx + r * Math.cos(a)), r1(cy + r * Math.sin(a))];
};

function star(cx, cy, n, R, r, fill, rot = 0, attrs = S) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) pts.push(polar(cx, cy, i % 2 ? r : R, rot + (i * 180) / n).join(','));
  return `<polygon points="${pts.join(' ')}" fill="${fill}" ${attrs}/>`;
}

const twinkle = (cx, cy, size, i) => `<g class="twinkle t${i % 4}">${star(cx, cy, 4, size, size * 0.32, C.white, 0, s(1.4))}</g>`;

/** Kasvot: silmät räpyttävät, kulmat elävät ja suu liikkuu puhuessa (ks. .face style.css:ssä). */
function face(cx, cy, scale, { glasses = false, beard = '', moustache = '', lash = false, cheeks = true } = {}) {
  const eye = (x) => `
    <g transform="translate(${x} -3)">
      <g class="eye">
        <path d="M-7 0Q0 -7.5 7 0Q0 6 -7 0Z" fill="${C.white}" ${s(1.7)}/>
        <circle class="iris" cx="0" cy="-.4" r="3" fill="${C.ink}"/>
        <path d="M-7.6 .2Q0 -8.8 7.6 .2" fill="none" ${s(2.3)}/>
        ${lash ? `<path d="M${x < 0 ? '-7.6 .2L-10.4 -2' : '7.6 .2L10.4 -2'}" fill="none" ${s(1.7)}/>` : ''}
      </g>
    </g>`;
  return `<g transform="translate(${cx} ${cy}) scale(${scale})"><g class="face">
    ${cheeks ? `<circle cx="-17" cy="8" r="5.5" fill="${C.red}" opacity=".38"/><circle cx="17" cy="8" r="5.5" fill="${C.red}" opacity=".38"/>` : ''}
    ${beard}
    ${eye(-11)}${eye(11)}
    <g class="brows"><path d="M-18.5 -12Q-12 -17.5 -4.5 -13.5" fill="none" ${s(2.2)}/><path d="M18.5 -12Q12 -17.5 4.5 -13.5" fill="none" ${s(2.2)}/></g>
    <path d="M1.5 -5Q-1 3 -3.5 7Q-1 9.6 2.6 8" fill="none" ${s(1.8)}/>
    ${moustache}
    <path class="mouth" d="M-8 15.5Q0 20.5 8 15.5" fill="none" ${s(2.2)}/>
    <ellipse class="mouth-open" cx="0" cy="17" rx="5.4" ry="3.8" fill="${C.redDark}" ${s(1.8)}/>
    ${glasses ? `<g fill="none" ${s(1.9)}><circle cx="-11" cy="-3" r="10"/><circle cx="11" cy="-3" r="10"/><path d="M-1.6 -5.5Q0 -7 1.6 -5.5M-21 -5L-26 -8M21 -5L26 -8"/></g>` : ''}
  </g></g>`;
}

const hills = (y, fill, d = 14) => `<path d="M0 ${y}Q40 ${y - d} 90 ${y}T170 ${y - 2}T240 ${y - d * 0.6}V400H0Z" fill="${fill}" ${S}/>`;
const cloud = (x, y, k, fill = C.white) => `<path transform="translate(${x} ${y}) scale(${k})" d="M-30 12Q-42 11 -40 1Q-38 -8 -27 -7Q-24 -20 -10 -18Q0 -28 12 -18Q26 -20 28 -7Q41 -7 41 3Q40 12 29 12Z" fill="${fill}" ${s(2.2 / k)}/>`;

const art = {
  // XVII Tähti – Rogers: toivo ja ehdoton hyväksyntä
  star() {
    const small = [[42, 58], [198, 58], [28, 98], [212, 102], [34, 206], [206, 210], [88, 246]];
    return `<rect width="240" height="400" fill="${C.petrol}"/>
      <path d="M0 0H240V120Q120 60 0 120Z" fill="${C.night}"/>
      ${small.map(([x, y], i) => twinkle(x, y, i % 3 === 2 ? 8 : 12, i)).join('')}
      <g class="slow-spin">${star(120, 142, 8, 84, 40, C.ochreDark, 22.5)}</g>
      ${star(120, 142, 8, 92, 38, C.ochre)}
      <circle cx="120" cy="142" r="41" fill="${C.skin}" ${S}/>
      ${face(120, 141, 1.16, { glasses: true })}
      ${hills(276, C.sageDark, 22)}${hills(296, C.sage, 12)}
      <path d="M30 400Q36 318 126 316Q214 318 240 344V400Z" fill="${C.sky}" ${S}/>
      <path d="M78 338Q122 330 164 340M96 352Q132 346 176 354" fill="none" stroke="${C.white}" stroke-width="2.4" stroke-linecap="round"/>
      <path class="flow" d="M165 280Q142 284 138 326" fill="none" stroke="${C.white}" stroke-width="7" stroke-linecap="round"/>
      <g transform="translate(184 268) rotate(-38)"><path d="M-14 -18H10L14 -8Q22 8 8 22H-10Q-22 8 -14 -8Z" fill="${C.red}" ${S}/><path d="M12 -8Q30 -6 18 12" fill="none" ${S}/><path d="M-16 0H16" ${s(1.8)}/></g>
      <g transform="translate(40 284)"><path d="M0 34V0" ${s(3)}/><path d="M0 14Q-16 10 -16 -4Q-2 -2 0 14ZM0 6Q14 2 14 -14Q0 -10 0 6Z" fill="${C.sage}" ${S}/></g>`;
  },
  // XVIII Kuu – Freud: unet ja alitajunta. Tornien välissä odottaa sohva.
  moon() {
    const rays = Array.from({ length: 24 }, (_, i) => {
      const [a, b] = [polar(120, 120, 64, i * 15), polar(120, 120, i % 2 ? 76 : 88, i * 15)];
      return `<path d="M${a}L${b}" ${s(i % 2 ? 2 : 3)} />`;
    }).join('');
    const tower = (x) => `<path d="M${x} 330V214H${x + 38}V330Z" fill="${C.stone}" ${S}/><path d="M${x - 4} 214V200H${x + 6}V207H${x + 14}V200H${x + 24}V207H${x + 32}V200H${x + 42}V214Z" fill="${C.stone}" ${S}/><path d="M${x + 13} 252V240Q${x + 19} 230 ${x + 25} 240V252Z" fill="${C.ochre}" ${S}/>`;
    return `<rect width="240" height="400" fill="${C.skyDark}"/>
      <path d="M0 0H240V210H0Z" fill="${C.night}"/>
      ${[[36, 60], [206, 54], [30, 160], [212, 168]].map(([x, y], i) => twinkle(x, y, 9, i)).join('')}
      <g stroke="${C.ochre}">${rays.replaceAll(C.ink, C.ochre)}</g>
      <circle cx="120" cy="120" r="58" fill="${C.bone}" ${S}/>
      <path d="M120 62A58 58 0 0 1 120 178A82 82 0 0 0 120 62Z" fill="${C.ochre}" ${s(1.8)}/>
      ${face(112, 116, 1.35, { glasses: true, beard: `<path d="M-19 9Q-19 34 0 38Q19 34 19 9Q10 13 0 11Q-10 13 -19 9Z" fill="${C.white}" ${s(1.8)}/>`, moustache: `<path d="M0 10Q-8 8 -13 14Q-5 15.5 0 12.5Q5 15.5 13 14Q8 8 0 10Z" fill="${C.white}" ${s(1.6)}/>` })}
      <path d="M0 262Q60 238 120 252T240 246V400H0Z" fill="${C.sageDark}" ${S}/>
      ${tower(14)}${tower(188)}
      <path d="M112 252Q128 268 104 288Q78 312 96 400H176Q160 330 146 304Q132 282 126 252Z" fill="${C.ochre}" ${S}/>
      <g><path d="M62 326V310Q62 296 78 298L94 306H170Q184 306 184 320V334H62Z" fill="${C.red}" ${S}/><path d="M62 334H184V342H62Z" fill="${C.redDark}" ${S}/><path d="M96 306V332M130 306V332" ${s(1.6)}/><rect x="66" y="288" width="34" height="15" rx="7" transform="rotate(14 83 296)" fill="${C.white}" ${S}/></g>`;
  },
  // IX Erakko – Jung: viisas, joka valaisee sisintä
  hermit() {
    return `<rect width="240" height="400" fill="${C.skyDark}"/>
      <path d="M0 0H240V136Q120 196 0 136Z" fill="${C.petrol}"/>
      ${[[40, 50], [96, 42], [150, 52], [28, 112]].map(([x, y], i) => twinkle(x, y, 8, i)).join('')}
      <path d="M0 250L46 168L78 214L112 150L170 240L204 188L240 236V400H0Z" fill="${C.sky}" ${S}/>
      <path d="M46 168L30 197L42 190L50 200L58 186ZM112 150L94 184L108 176L118 190L128 176ZM204 188L190 208L202 204L212 212L216 202Z" fill="${C.white}" ${s(1.8)}/>
      <path d="M58 400Q50 260 92 186Q100 116 132 112Q168 118 170 184Q200 268 196 400Z" fill="${C.night}" ${S}/>
      <path d="M132 112Q168 118 170 184Q200 268 196 400H160Q176 280 148 210Z" fill="${C.ink}" opacity=".45"/>
      <path d="M99 178Q99 132 131 130Q162 134 162 178Q160 206 131 212Q102 206 99 178Z" fill="${C.redDark}" ${S}/>
      <circle cx="131" cy="174" r="28" fill="${C.skin}" ${s(1.8)}/>
      ${face(131, 172, 0.98, { cheeks: true, moustache: `<path d="M0 10.5Q-7 7 -14 11Q-17 13 -20 11Q-17 19 -8 17Q-3 16 0 13Q3 16 8 17Q17 19 20 11Q17 13 14 11Q7 7 0 10.5Z" fill="${C.white}" ${s(1.6)}/>` })}
      <path d="M198 168V400" ${s(6.4)}/><path d="M198 168V400" stroke="${C.ochreDark}" stroke-width="3"/>
      <path d="M98 244Q76 240 66 218L54 228Q64 262 96 276Z" fill="${C.night}" ${S}/><circle cx="58" cy="220" r="8" fill="${C.skin}" ${S}/>
      <g class="lamp"><circle cx="54" cy="262" r="44" fill="${C.ochre}" opacity=".28"/><circle cx="54" cy="262" r="30" fill="${C.ochre}" opacity=".4"/></g>
      <path d="M54 226V238M40 242H68L64 238H44ZM40 242V282H68V242Z" fill="${C.white}" ${S}/>${star(54, 262, 6, 12, 5.5, C.ochre, 0, s(1.6))}<path d="M36 282H72V288H36Z" fill="${C.ochreDark}" ${S}/>`;
  },
  // XI Oikeudenmukaisuus – CBT: ajatukset vaa'alle. Miekan tilalla on kynä.
  justice() {
    const pillar = (x) => `<rect x="${x}" y="60" width="30" height="300" fill="${C.stone}" ${S}/><path d="M${x - 6} 60H${x + 36}V48H${x - 6}Z" fill="${C.stone}" ${S}/><path d="M${x + 10} 66V350M${x + 20} 66V350" ${s(1.5)}/>`;
    return `<rect width="240" height="400" fill="${C.ochre}"/>
      <path d="M44 0H196V350H44Z" fill="${C.redDark}"/>
      <path d="M60 0Q56 170 62 350M88 0Q90 170 84 350M152 0Q150 170 156 350M180 0Q184 170 178 350" stroke="${C.red}" stroke-width="7" fill="none"/>
      ${pillar(12)}${pillar(198)}
      <path d="M0 322H240V400H0Z" fill="${C.stone}" ${S}/>
      <path d="M66 400Q66 250 96 214Q120 200 144 214Q174 250 174 400Z" fill="${C.petrol}" ${S}/>
      <path d="M106 212L120 400L134 212Z" fill="${C.sky}" ${S}/>
      <path d="M94 216Q120 238 146 216L152 230Q120 256 88 230Z" fill="${C.ochre}" ${S}/>
      <path d="M108 178H132V214Q120 226 108 214Z" fill="${C.skin}" ${S}/>
      <path d="M88 136Q72 168 82 212Q98 210 98 178ZM152 136Q168 168 158 212Q142 210 142 178Z" fill="${C.ochreDark}" ${S}/>
      <circle cx="120" cy="154" r="32" fill="${C.skin}" ${S}/>
      ${face(120, 154, 1.05, { lash: true })}
      <path d="M90 134Q120 118 150 134L156 96L138 112L120 88L102 112L84 96Z" fill="${C.ochre}" ${S}/><rect x="113" y="108" width="14" height="12" fill="${C.sky}" ${s(1.8)}/>
      <path d="M150 236Q176 244 186 220L198 228Q190 266 154 266Z" fill="${C.petrol}" ${S}/>
      <g transform="translate(193 218)"><path d="M-6 26V-74H6V26Z" fill="${C.ochre}" ${S}/><path d="M-6 -74L0 -92L6 -74Z" fill="${C.skin}" ${S}/><path d="M-2.4 -85L0 -92L2.4 -85Z" fill="${C.ink}"/><path d="M-6 26H6V36H-6Z" fill="${C.rose}" ${S}/><circle r="8" fill="${C.skin}" ${S}/></g>
      <path d="M90 236Q64 244 52 222L42 232Q52 266 86 266Z" fill="${C.petrol}" ${S}/>
      <g transform="translate(6 0)"><g class="scales"><path d="M46 222V208M18 236Q46 220 74 236M18 236L9 268M18 236L27 268M74 236L65 262M74 236L83 262" fill="none" ${s(2)}/><path d="M6 268H30Q26 281 18 281Q10 281 6 268Z" fill="${C.ochre}" ${S}/><path d="M62 262H86Q82 275 74 275Q66 275 62 262Z" fill="${C.ochre}" ${S}/></g><circle cx="46" cy="226" r="8" fill="${C.skin}" ${S}/></g>`;
  },
  // XXI Maailma – Gestalt: kokonaisuus, kuvio ja tausta
  world() {
    const leaves = Array.from({ length: 30 }, (_, i) => {
      const a = (i * 12 * Math.PI) / 180;
      const [x, y] = [120 + 80 * Math.sin(a), 186 - 112 * Math.cos(a)];
      return `<path transform="translate(${r1(x)} ${r1(y)}) rotate(${i * 12 + (i < 15 ? -58 : 238)}) " d="M0 0Q10 -13 26 0Q10 13 0 0Z" fill="${i % 2 ? C.sage : C.sageDark}" ${s(1.8)}/>`;
    }).join('');
    const uidc = `w${++uid}`;
    return `<rect width="240" height="400" fill="${C.sky}"/>
      <ellipse cx="120" cy="186" rx="80" ry="112" fill="${C.petrol}"/>
      ${[[88, 110], [156, 118], [84, 262], [152, 270], [120, 94]].map(([x, y], i) => twinkle(x, y, 8, i)).join('')}
      <ellipse cx="120" cy="186" rx="80" ry="112" fill="none" ${s(4)}/>${leaves}
      <path d="M104 66Q92 50 78 62Q90 74 108 76ZM136 66Q148 50 162 62Q150 74 132 76Z" fill="${C.red}" ${S}/><circle cx="120" cy="72" r="9" fill="${C.red}" ${S}/>
      <path d="M104 306Q92 322 78 310Q90 298 108 296ZM136 306Q148 322 162 310Q150 298 132 296Z" fill="${C.red}" ${S}/><circle cx="120" cy="300" r="9" fill="${C.red}" ${S}/>
      <clipPath id="${uidc}"><path d="M120 126Q132 150 122 168Q112 190 124 206Q134 224 120 246H190V126Z"/></clipPath>
      <circle cx="120" cy="186" r="55" fill="${C.ochre}" ${S}/>
      <circle cx="120" cy="186" r="55" fill="${C.rose}" clip-path="url(#${uidc})"/><circle cx="120" cy="186" r="55" fill="none" ${S}/>
      ${face(120, 184, 1.4, { lash: true })}
      ${cloud(34, 34, 0.62)}
      <path d="M208 58Q190 48 208 22Q226 48 208 58Z" fill="${C.petrol}" ${S}/>
      <path d="M22 336Q14 318 30 300Q30 312 38 314Q46 326 38 336Z" fill="${C.red}" ${S}/>
      <path d="M190 336L206 306L222 336Z" fill="${C.sageDark}" ${S}/><path d="M206 336V344" ${s(3)}/>`;
  },
  // X Onnenpyörä – eksistentiaalinen: vapaus, sattuma ja vastuu
  wheel() {
    const spokes = Array.from({ length: 8 }, (_, i) => {
      const [a, b] = [polar(120, 176, 38, i * 45), polar(120, 176, 84, i * 45)];
      return `<path d="M${a}L${b}" ${s(8)}/><path d="M${a}L${b}" stroke="${C.ochre}" stroke-width="4"/>`;
    }).join('');
    const marks = Array.from({ length: 8 }, (_, i) => {
      const [x, y] = polar(120, 176, 87, i * 45 + 22.5);
      return i % 2 ? `<circle cx="${x}" cy="${y}" r="5" fill="${C.red}" ${s(1.8)}/>` : star(x, y, 4, 9, 3.4, C.white, i * 45 + 22.5, s(1.6));
    }).join('');
    return `<rect width="240" height="400" fill="${C.skyDark}"/>
      <path d="M0 290Q30 280 60 290T120 290T180 290T240 290V400H0Z" fill="${C.petrol}" ${S}/>
      <path d="M0 316Q30 306 60 316T120 316T180 316T240 316" fill="none" stroke="${C.sky}" stroke-width="3"/>
      <g class="wheel-turn"><circle cx="120" cy="176" r="98" fill="${C.ochre}" ${S}/><circle cx="120" cy="176" r="76" fill="${C.petrol}" ${S}/>${spokes}${marks}</g>
      <circle cx="120" cy="176" r="44" fill="${C.skin}" ${S}/>
      ${face(120, 174, 1.2, {})}
      ${cloud(42, 54, 0.92)}${cloud(204, 50, 0.8)}${cloud(28, 292, 0.8)}${cloud(210, 300, 0.94)}
      <path d="M120 74L108 52H132Z" fill="${C.red}" ${S}/>`;
  },
  // XIX Aurinko – Satir: lämpö ja perhe, neljä erikokoista auringonkukkaa
  sun() {
    const rays = Array.from({ length: 16 }, (_, i) => {
      const a = i * 22.5;
      if (i % 2) {
        const p = (r, d) => polar(120, 130, r, a + d).join(' ');
        return `<path d="M${p(50, -7)}Q${p(66, -13)} ${p(76, -3)}T${p(100, 0)}Q${p(84, 10)} ${p(74, 5)}T${p(50, 7)}Z" fill="${C.red}" ${S}/>`;
      }
      return `<path d="M${polar(120, 130, 50, a - 8)}L${polar(120, 130, 98, a)}L${polar(120, 130, 50, a + 8)}Z" fill="${C.ochre}" ${S}/>`;
    }).join('');
    const flower = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0V96" ${s(5)}/><path d="M0 46Q-22 44 -26 26Q-6 24 0 46ZM0 58Q22 56 26 38Q6 36 0 58Z" fill="${C.sage}" ${S}/>${star(0, 0, 12, 27, 16, C.ochre)}<circle r="13" fill="${C.ochreDark}" ${S}/><circle cx="-4.5" cy="-2" r="1.8" fill="${C.ink}"/><circle cx="4.5" cy="-2" r="1.8" fill="${C.ink}"/><path d="M-4 3.5Q0 7 4 3.5" fill="none" ${s(1.8)}/></g>`;
    return `<rect width="240" height="400" fill="${C.sky}"/>
      <g class="sun-rays">${rays}</g>
      <circle cx="120" cy="130" r="55" fill="${C.ochre}" ${S}/>
      ${face(120, 128, 1.5, { lash: true })}
      ${flower(42, 252, 1.05)}${flower(98, 276, 0.78)}${flower(146, 286, 0.66)}${flower(198, 244, 1.14)}
      <path d="M0 318H240V400H0Z" fill="${C.stone}" ${S}/><path d="M0 334H240M30 318V334M92 318V334M150 318V334M212 318V334M60 334V350M120 334V350M182 334V350" ${s(1.8)}/>`;
  },
  // XIV Kohtuus – Linehan: kaksi vastakohtaa sekoittuu yhdeksi (dialektiikka)
  temperance() {
    const wing = (m) => `<g transform="translate(120 0) scale(${m} 1)"><path d="M22 214Q40 130 100 100Q112 130 100 150Q112 170 96 188Q104 208 84 220Q84 240 60 240Q40 246 26 236Z" fill="${C.red}" ${S}/><path d="M98 150Q70 158 48 190M94 188Q74 194 54 212" fill="none" ${s(1.9)}/></g>`;
    return `<rect width="240" height="400" fill="${C.sky}"/>
      <path d="M0 226L40 190L72 222L110 200L160 226L206 186L240 214V400H0Z" fill="${C.skyDark}" ${S}/>
      <g class="lamp"><circle cx="120" cy="136" r="62" fill="${C.ochre}" opacity=".5"/></g>
      ${wing(1)}${wing(-1)}
      ${hills(300, C.sage, 14)}
      <path d="M70 400Q74 262 98 206Q120 194 142 206Q166 262 170 400Z" fill="${C.white}" ${S}/>
      <path d="M100 226L120 260L140 226Z" fill="${C.ochre}" ${S}/>
      <path d="M86 138Q78 196 96 212Q100 196 100 150ZM154 138Q162 196 144 212Q140 196 140 150Z" fill="${C.ochreDark}" ${S}/>
      <circle cx="120" cy="150" r="33" fill="${C.skin}" ${S}/>
      <path d="M86 146Q88 110 120 110Q152 110 154 146Q138 122 120 124Q102 122 86 146Z" fill="${C.ochreDark}" ${S}/><circle cx="120" cy="117" r="6" fill="${C.ochre}" ${s(1.8)}/>
      ${face(120, 153, 1.05, { lash: true })}
      <path d="M100 226Q72 232 54 262L68 280Q88 262 110 256Z" fill="${C.white}" ${S}/><path d="M140 226Q172 240 186 284L170 298Q152 272 130 256Z" fill="${C.white}" ${S}/>
      <path class="flow" d="M88 290Q122 262 150 322" fill="none" stroke="${C.petrol}" stroke-width="10" stroke-linecap="round"/><path class="flow" d="M88 290Q122 262 150 322" fill="none" stroke="${C.sky}" stroke-width="5.4" stroke-linecap="round"/>
      <g transform="translate(70 288) rotate(52)"><path d="M-15 -16H15Q15 6 0 9Q-15 6 -15 -16Z" fill="${C.ochre}" ${S}/><path d="M0 9V20M-10 22H10" ${S}/></g><circle cx="60" cy="277" r="7.5" fill="${C.skin}" ${S}/>
      <g transform="translate(158 330)"><path d="M-17 -16H17Q17 8 0 11Q-17 8 -17 -16Z" fill="${C.ochre}" ${S}/><path d="M0 11V24M-12 26H12" ${S}/></g><circle cx="177" cy="300" r="7.5" fill="${C.skin}" ${S}/><path d="M176 307Q176 320 172 326" fill="none"/>`;
  },
  // 0 Narri – Kalle: kunnianosoitus kotitietokoneiden terapeuttiohjelmille
  fool() {
    const px = (x) => `<g transform="translate(${x} 0)"><g class="eye"><rect x="-5" y="-6" width="10" height="12" fill="${C.ochre}"/></g></g>`;
    return `<rect width="240" height="400" fill="${C.ochre}"/>
      <g class="slow-spin">${star(196, 62, 12, 32, 21, C.white)}</g><circle cx="196" cy="62" r="16" fill="${C.white}" ${S}/>
      <path d="M0 262L36 214L66 246L104 206L150 254L196 220L240 258V400H0Z" fill="${C.sky}" ${S}/><path d="M104 206L90 221L102 218L110 224L117 219ZM36 214L26 227L36 224L45 224Z" fill="${C.white}" ${s(1.8)}/>
      ${hills(308, C.sage, 16)}
      <path d="M84 344Q78 260 98 238H146Q166 260 160 344Z" fill="${C.petrol}" ${S}/>
      ${[[104, 266], [138, 276], [112, 300], [142, 312], [98, 326]].map(([x, y]) => star(x, y, 6, 7, 3, C.red, 0, s(1.3))).join('')}
      <path d="M94 238Q120 256 150 238L146 252Q120 266 98 252Z" fill="${C.red}" ${S}/>
      <path d="M72 136Q46 118 34 86Q66 78 92 112Q100 70 122 56Q144 70 152 112Q178 78 208 88Q196 120 170 138Z" fill="${C.red}" ${S}/><path d="M92 112Q100 70 122 56V138H92ZM170 138Q196 120 208 88Q178 78 152 112V138Z" fill="${C.petrol}" ${S}/>
      <circle cx="34" cy="86" r="7" fill="${C.ochre}" ${S}/><circle cx="122" cy="54" r="7" fill="${C.ochre}" ${S}/><circle cx="208" cy="88" r="7" fill="${C.white}" ${S}/>
      <rect x="68" y="134" width="106" height="92" rx="10" fill="${C.bone}" ${S}/><path d="M164 142V218" stroke="${C.stone}" stroke-width="5"/>
      <rect x="80" y="145" width="82" height="62" rx="9" fill="${C.petrol}" ${S}/>
      <g transform="translate(121 172)"><g class="face">${px(-17)}${px(17)}<g class="brows"><path d="M-24 -13H-11M24 -13H11" stroke="${C.ochre}" stroke-width="3"/></g><path class="mouth" d="M-15 16V20H15V16" fill="none" stroke="${C.ochre}" stroke-width="4"/><rect class="mouth-open" x="-12" y="13" width="24" height="10" fill="${C.ochre}"/></g></g>
      <circle cx="152" cy="216" r="3" fill="${C.red}"/><path d="M82 216H112" ${s(2)}/><path d="M100 226H142L150 240H92Z" fill="${C.stone}" ${S}/>
      <path d="M160 268Q184 262 190 240" fill="none" ${s(12)}/><path d="M160 268Q184 262 190 240" fill="none" stroke="${C.petrol}" stroke-width="7.6" stroke-linecap="round"/><path d="M193 236V206" ${s(2.6)}/><path d="M193 222Q204 220 206 210Q194 210 193 222Z" fill="${C.sageDark}" ${s(1.6)}/>${star(193, 200, 5, 12, 7.5, C.white, 0, s(1.8))}<circle cx="193" cy="200" r="3.4" fill="${C.ochre}"/>
      <g transform="translate(38 312)"><path d="M-14 20V-2Q-16 -22 4 -22Q8 -30 12 -20L22 -14Q24 -6 12 -6V20Z" fill="${C.white}" ${S}/><path d="M-14 4Q-26 -4 -22 -14" fill="none" ${S}/><circle cx="9" cy="-15" r="1.8" fill="${C.ink}"/><path d="M-2 -20Q-10 -14 -4 -6" fill="none" ${s(2)}/></g>`;
  },
};

const suits = {
  cup: `<path d="M-30 -36H30Q32 6 6 14V32H18V42H-18V32H-6V14Q-32 6 -30 -36Z" fill="${C.ochre}" ${S}/><path d="M-30 -36Q0 -24 30 -36Q0 -48 -30 -36Z" fill="${C.sky}" ${S}/><path d="M-20 -14Q0 -4 20 -14" fill="none" ${s(1.8)}/>`,
  wand: `<g transform="rotate(18)"><path d="M-6 48L-8 -40Q0 -52 8 -40L6 48Q0 52 -6 48Z" fill="${C.ochreDark}" ${S}/><path d="M7 -14Q26 -16 28 -34Q10 -34 7 -14ZM-7 6Q-26 4 -28 -14Q-10 -14 -7 6ZM6 24Q22 22 24 8Q8 8 6 24Z" fill="${C.sage}" ${S}/></g>`,
quill: `<g transform="rotate(24)"><path d="M0 50V-30" ${s(3)}/><path d="M0 26Q-24 14 -20 -16Q-16 -42 4 -54Q22 -34 20 -8Q18 16 0 26Z" fill="${C.white}" ${S}/><path d="M0 26V-34M-18 -8L0 6M-15 -24L0 -10M19 -12L0 4M15 -30L0 -14" fill="none" ${s(1.8)}/><path d="M-3 40L0 52L3 40Z" fill="${C.red}" ${S}/></g>`,
  coin: `<circle r="40" fill="${C.ochre}" ${S}/><circle r="31" fill="none" ${s(1.8)}/>${star(0, 0, 5, 27, 11, C.white)}`,
};

/** Kortti: kuva, kehys, roomalainen numero ja nimikilpi. */
export function cardSvg(kind, { numeral = '', title = '' } = {}) {
  const id = `c${++uid}`;
  return `<svg class="card-svg" viewBox="0 0 240 400" aria-hidden="true" focusable="false">
    <rect width="240" height="400" rx="15" fill="${C.bone}"/>
    <clipPath id="${id}"><rect x="13" y="13" width="214" height="334" rx="5"/></clipPath>
    <g clip-path="url(#${id})">${art[kind]()}</g>
    <rect x="13" y="13" width="214" height="334" rx="5" fill="none" ${s(2.8)}/>
    <path d="M98 13H142V29Q120 41 98 29Z" fill="${C.bone}" ${s(2.4)}/>
    <text x="120" y="29" class="card-num" text-anchor="middle" fill="${C.ink}">${numeral}</text>
    <text x="120" y="378" class="card-title" text-anchor="middle" fill="${C.ink}" ${title.length > 14 ? 'textLength="200" lengthAdjust="spacingAndGlyphs"' : ''}>${title}</text>
  </svg>`;
}

/** Kysymyskortti: maa ja numero. */
export function questionSvg(suit, numeral) {
  return `<svg class="card-svg" viewBox="0 0 120 190" aria-hidden="true" focusable="false">
    <rect width="120" height="190" rx="10" fill="${C.bone}"/><rect x="8" y="8" width="104" height="174" rx="4" fill="${{ cup: C.rose, wand: C.sage, quill: C.ochre, coin: C.sky }[suit]}" ${s(2)}/>
    <path d="M8 138Q34 128 60 138T112 134V178Q112 182 108 182H12Q8 182 8 178Z" fill="${{ cup: C.skyDark, wand: C.ochre, quill: C.petrol, coin: C.sageDark }[suit]}" ${s(2)}/>
    <g transform="translate(60 100)">${suits[suit]}</g>
    <path d="M36 8H84V27Q60 37 36 27Z" fill="${C.bone}" ${s(2)}/><text x="60" y="27" class="card-num" text-anchor="middle" fill="${C.ink}">${numeral}</text>
  </svg>`;
}

/** Kortin selkä: revontulet ja kahdeksansakarainen tähti. */
export function backSvg(deck = 'peili') {
  const id = `b${++uid}`;
  const band = (y, c) => `<path d="M0 ${y}Q30 ${y - 26} 60 ${y}T120 ${y}V${y + 13}Q90 ${y + 39} 60 ${y + 13}T0 ${y + 13}Z" fill="${c}"/>`;
  const half = `${band(16, C.sky)}${band(36, C.sage)}${band(56, C.ochre)}`;
  return `<svg class="card-svg" viewBox="0 0 120 190" aria-hidden="true" focusable="false">
    <rect width="120" height="190" rx="10" fill="${C.bone}"/><clipPath id="${id}"><rect x="8" y="8" width="104" height="174" rx="4"/></clipPath>
    <g clip-path="url(#${id})"><rect width="120" height="190" fill="${{ peili: C.redDark, kajo: C.night, kotipolku: C.sageDark }[deck]}"/>${half}<g transform="rotate(180 60 95)">${half}</g>
    ${star(60, 95, 8, 32, 14, C.bone, 0, s(2))}<circle cx="60" cy="95" r="8" fill="${C.red}" ${s(2)}/></g>
    <rect x="8" y="8" width="104" height="174" rx="4" fill="none" ${s(2)}/></svg>`;
}

/** Olotila: aurinko nousee horisontista (1 = raskas, 5 = hyvä). */
export function moodSvg(level) {
  const y = 40 - level * 4.2;
  const id = `m${++uid}`;
  const rays = Array.from({ length: 12 }, (_, i) => `<path d="M${polar(24, y, 11, i * 30)}L${polar(24, y, 12.5 + level, i * 30)}" stroke="${C.ochre}" stroke-width="2.6" stroke-linecap="round"/>`).join('');
  return `<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"><clipPath id="${id}"><rect width="48" height="34"/></clipPath>
    <g clip-path="url(#${id})">${rays}<circle cx="24" cy="${y}" r="8" fill="${C.ochre}"/></g>
    <path d="M4 34H44" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><path d="M12 40H36" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" opacity=".5"/></svg>`;
}
