/**
 * Original product and category illustrations for Stillroom.
 *
 * Generates every image in public/images from code so the storefront has one
 * consistent square ratio, warm palette and studio lighting, with no third
 * party photography or licences involved. Run with:
 *
 *   node scripts/generate-art.mjs
 *
 * See public/images/PROVENANCE.md for the provenance record.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = resolve(__dirname, '..');
const productsDir = resolve(root, 'public/images/products');
const categoriesDir = resolve(root, 'public/images/categories');
mkdirSync(productsDir, { recursive: true });
mkdirSync(categoriesDir, { recursive: true });

const C = {
  paper: '#EFE9DE',
  paperDeep: '#E5DDCF',
  plinth: '#E2D8C7',
  surface: '#D6CBB8',
  cream: '#F7F2E7',
  chalk: '#ECE6DA',
  ink: '#26241F',
  forest: '#254A3A',
  forestDeep: '#1B382C',
  sage: '#8FA898',
  moss: '#6F8468',
  clay: '#B46A47',
  clayDeep: '#9C5637',
  walnut: '#7A5236',
  walnutDeep: '#5F3E28',
  brass: '#C8A15A',
  cork: '#C4A57B',
  stone: '#CFC5B3',
  shadow: '#C3B7A2',
  glow: '#F6DCA8',
};

const defs = `
<defs>
  <radialGradient id="bg" cx="32%" cy="24%" r="90%">
    <stop offset="0%" stop-color="#F8F3EA"/>
    <stop offset="55%" stop-color="${C.paper}"/>
    <stop offset="100%" stop-color="${C.paperDeep}"/>
  </radialGradient>
  <radialGradient id="glow" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="${C.glow}" stop-opacity=".85"/>
    <stop offset="100%" stop-color="${C.glow}" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#FBF6EC"/>
    <stop offset="100%" stop-color="#EDE2CE"/>
  </linearGradient>
  <linearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#98A19B"/>
    <stop offset="100%" stop-color="#646C68"/>
  </linearGradient>
  <linearGradient id="brass" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#DAB873"/>
    <stop offset="100%" stop-color="#B38A44"/>
  </linearGradient>
  <linearGradient id="clayGrad" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0%" stop-color="#C47B54"/>
    <stop offset="100%" stop-color="#A75E3E"/>
  </linearGradient>
</defs>`;

/** Shared studio set: backdrop, arch niche, plinth and soft shadow. */
function set({ shadow = true } = {}) {
  return `
  <rect width="800" height="800" fill="url(#bg)"/>
  <path d="M182 640 L182 318 A218 218 0 0 1 618 318 L618 640 Z" fill="#E7DFD1" opacity=".72"/>
  <path d="M212 640 L212 324 A188 188 0 0 1 588 324 L588 640 Z" fill="#EFE9DD" opacity=".65"/>
  <rect x="0" y="636" width="800" height="164" fill="${C.plinth}"/>
  <rect x="0" y="636" width="800" height="3" fill="#F4EEE2" opacity=".8"/>
  ${shadow ? `<ellipse cx="400" cy="646" rx="190" ry="24" fill="${C.shadow}" opacity=".75"/>` : ''}`;
}

function wrap(body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" role="img" width="800" height="800">
${defs}
${body}
</svg>
`;
}

/* ------------------------------------------------------------------ */
/* Product illustrations                                               */
/* ------------------------------------------------------------------ */

const productArt = {
  'cove-table-lamp': () => wrap(`
  ${set()}
  <ellipse cx="400" cy="360" rx="250" ry="190" fill="url(#glow)"/>
  <rect x="352" y="556" width="96" height="64" rx="18" fill="${C.forest}"/>
  <rect x="352" y="556" width="96" height="18" rx="9" fill="${C.forestDeep}"/>
  <circle cx="430" cy="592" r="7" fill="url(#brass)"/>
  <rect x="392" y="418" width="16" height="146" fill="${C.forestDeep}"/>
  <rect x="384" y="414" width="32" height="14" rx="7" fill="url(#brass)"/>
  <path d="M262 446 C262 322 538 322 538 446 Z" fill="url(#shade)"/>
  <path d="M292 446 C292 360 384 336 400 336 C360 356 336 396 332 446 Z" fill="#FFFFFF" opacity=".35"/>
  <rect x="250" y="440" width="300" height="18" rx="9" fill="#E7DBC4"/>
  <rect x="250" y="448" width="300" height="10" rx="5" fill="${C.glow}" opacity=".55"/>
  <ellipse cx="400" cy="608" rx="112" ry="16" fill="${C.shadow}" opacity=".8"/>`),

  'nook-wall-sconce': () => wrap(`
  ${set({ shadow: false })}
  <ellipse cx="400" cy="392" rx="210" ry="240" fill="url(#glow)"/>
  <rect x="366" y="196" width="68" height="128" rx="20" fill="url(#brass)"/>
  <circle cx="400" cy="226" r="5" fill="#8E6C33"/>
  <circle cx="400" cy="296" r="5" fill="#8E6C33"/>
  <path d="M400 320 C400 344 400 356 400 372" stroke="url(#brass)" stroke-width="18" stroke-linecap="round"/>
  <rect x="336" y="356" width="128" height="196" rx="58" fill="url(#shade)"/>
  <rect x="360" y="374" width="18" height="150" rx="9" fill="#FFFFFF" opacity=".4"/>
  <rect x="362" y="544" width="76" height="34" rx="12" fill="url(#brass)"/>
  <rect x="378" y="578" width="44" height="12" rx="6" fill="#A67F3E"/>
  <ellipse cx="400" cy="640" rx="118" ry="16" fill="${C.shadow}" opacity=".55"/>`),

  'halo-desk-light': () => wrap(`
  ${set()}
  <ellipse cx="400" cy="612" rx="160" ry="20" fill="${C.shadow}" opacity=".8"/>
  <rect x="278" y="592" width="244" height="26" rx="13" fill="${C.chalk}"/>
  <rect x="278" y="604" width="244" height="14" rx="7" fill="#D8D0C0"/>
  <path d="M336 592 L392 312" stroke="${C.chalk}" stroke-width="18" stroke-linecap="round"/>
  <path d="M392 312 L514 312" stroke="${C.chalk}" stroke-width="18" stroke-linecap="round"/>
  <circle cx="392" cy="312" r="16" fill="#DDD5C5"/>
  <circle cx="336" cy="592" r="16" fill="#DDD5C5"/>
  <g transform="rotate(18 530 318)">
    <rect x="486" y="292" width="132" height="52" rx="26" fill="${C.chalk}"/>
    <rect x="500" y="332" width="104" height="10" rx="5" fill="${C.glow}"/>
  </g>
  <path d="M470 430 L640 560 L560 650 L400 520 Z" fill="url(#glow)" opacity=".45"/>`),

  'ridge-stoneware-mug': () => wrap(`
  ${set()}
  <ellipse cx="400" cy="616" rx="150" ry="20" fill="${C.shadow}" opacity=".8"/>
  <path d="M486 402 C600 396 616 520 492 538" fill="none" stroke="#D6C8AF" stroke-width="30" stroke-linecap="round"/>
  <path d="M486 402 C600 396 616 520 492 538" fill="none" stroke="#E7DAC4" stroke-width="12" stroke-linecap="round"/>
  <path d="M300 356 C300 348 486 348 486 356 L474 578 C472 604 448 616 418 616 L366 616 C336 616 314 604 312 578 Z" fill="#E3D5BB"/>
  <path d="M306 420 C330 436 456 436 480 420" fill="none" stroke="#C9B896" stroke-width="6" opacity=".8"/>
  <path d="M310 470 C334 486 452 486 476 470" fill="none" stroke="#C9B896" stroke-width="6" opacity=".8"/>
  <path d="M314 520 C336 536 450 536 472 520" fill="none" stroke="#C9B896" stroke-width="6" opacity=".8"/>
  <path d="M440 360 L432 600" stroke="#FFFFFF" stroke-width="16" opacity=".22" stroke-linecap="round"/>
  <ellipse cx="393" cy="356" rx="93" ry="24" fill="#EFE3CC"/>
  <ellipse cx="393" cy="357" rx="76" ry="16" fill="#5C4633"/>
  <ellipse cx="393" cy="353" rx="64" ry="10" fill="#6E5540"/>
  <path d="M340 380 C360 390 420 392 448 382" fill="none" stroke="${C.forest}" stroke-width="5" opacity=".35"/>`),

  'dune-carafe': () => wrap(`
  ${set()}
  <ellipse cx="400" cy="622" rx="140" ry="20" fill="${C.shadow}" opacity=".8"/>
  <path d="M350 300 L450 300 L454 372 C540 410 552 580 506 616 C480 630 320 630 294 616 C248 580 260 410 346 372 Z" fill="url(#glass)" opacity=".92"/>
  <path d="M316 520 C330 560 370 588 420 590 C460 590 486 574 498 548 C494 590 460 612 400 612 C340 612 302 576 316 520 Z" fill="#7E8B84"/>
  <path d="M320 420 C336 452 336 500 322 540" fill="none" stroke="#FFFFFF" stroke-width="14" opacity=".35" stroke-linecap="round"/>
  <path d="M472 420 C482 446 486 478 482 506" fill="none" stroke="#FFFFFF" stroke-width="8" opacity=".22" stroke-linecap="round"/>
  <rect x="348" y="252" width="104" height="62" rx="10" fill="url(#glass)"/>
  <rect x="360" y="214" width="80" height="48" rx="12" fill="${C.cork}"/>
  <rect x="372" y="222" width="14" height="32" rx="7" fill="#D9BC93" opacity=".8"/>
  <ellipse cx="400" cy="306" rx="48" ry="9" fill="#6A736F" opacity=".6"/>`),

  'rim-planter': () => wrap(`
  ${set()}
  <ellipse cx="400" cy="630" rx="168" ry="22" fill="${C.shadow}" opacity=".8"/>
  <g>
    <path d="M400 420 C392 356 356 300 300 272" fill="none" stroke="${C.forestDeep}" stroke-width="7" stroke-linecap="round"/>
    <path d="M400 420 C404 366 428 300 470 258" fill="none" stroke="${C.forestDeep}" stroke-width="7" stroke-linecap="round"/>
    <path d="M400 420 C420 380 476 348 520 342" fill="none" stroke="${C.forestDeep}" stroke-width="7" stroke-linecap="round"/>
    <path d="M400 420 C376 370 332 336 280 342" fill="none" stroke="${C.forestDeep}" stroke-width="7" stroke-linecap="round"/>
    <path d="M400 420 C396 340 384 264 360 214" fill="none" stroke="${C.forestDeep}" stroke-width="7" stroke-linecap="round"/>
    <ellipse cx="292" cy="270" rx="56" ry="30" transform="rotate(-32 292 270)" fill="${C.forest}"/>
    <ellipse cx="478" cy="254" rx="58" ry="28" transform="rotate(-42 478 254)" fill="${C.sage}"/>
    <ellipse cx="522" cy="342" rx="52" ry="25" transform="rotate(12 522 342)" fill="${C.forest}"/>
    <ellipse cx="282" cy="342" rx="48" ry="24" transform="rotate(-14 282 342)" fill="${C.moss}"/>
    <ellipse cx="362" cy="210" rx="42" ry="26" transform="rotate(-22 362 210)" fill="${C.sage}"/>
    <path d="M290 272 C320 262 344 270 362 288" fill="none" stroke="#3C6652" stroke-width="4" opacity=".7"/>
    <path d="M470 256 C450 276 432 296 420 318" fill="none" stroke="#A9BFB0" stroke-width="4" opacity=".8"/>
  </g>
  <path d="M286 474 L514 474 L486 612 C484 624 474 632 460 632 L340 632 C326 632 316 624 314 612 Z" fill="url(#clayGrad)"/>
  <path d="M448 478 L470 616" stroke="#8E4E33" stroke-width="10" opacity=".28"/>
  <rect x="266" y="430" width="268" height="48" rx="14" fill="#C17953"/>
  <rect x="266" y="430" width="268" height="12" rx="6" fill="#D18C65"/>
  <ellipse cx="400" cy="634" rx="138" ry="16" fill="${C.clayDeep}"/>
  <ellipse cx="400" cy="628" rx="120" ry="10" fill="#B96F4C"/>`),

  'walnut-desk-tray': () => wrap(`
  ${set()}
  <ellipse cx="400" cy="640" rx="230" ry="22" fill="${C.shadow}" opacity=".8"/>
  <path d="M188 520 L612 520 L668 620 C672 630 666 638 654 638 L146 638 C134 638 128 630 132 620 Z" fill="${C.walnut}"/>
  <path d="M206 536 L594 536 L640 614 C642 618 640 620 634 620 L166 620 C160 620 158 618 160 614 Z" fill="#8C6142"/>
  <path d="M188 520 L612 520 L620 535 L180 535 Z" fill="#8F6547"/>
  <path d="M188 520 L612 520" stroke="#A47A55" stroke-width="4"/>
  <path d="M250 560 C320 552 380 568 450 560" fill="none" stroke="#7A5236" stroke-width="3" opacity=".55"/>
  <path d="M220 592 C310 582 420 598 560 588" fill="none" stroke="#7A5236" stroke-width="3" opacity=".45"/>
  <g transform="rotate(-18 320 590)">
    <rect x="260" y="578" width="150" height="16" rx="8" fill="${C.forest}"/>
    <rect x="394" y="578" width="30" height="16" rx="4" fill="${C.brass}"/>
    <path d="M424 586 L442 586" stroke="${C.ink}" stroke-width="5" stroke-linecap="round"/>
  </g>
  <g transform="rotate(12 500 596)">
    <circle cx="478" cy="592" r="13" fill="none" stroke="${C.brass}" stroke-width="8"/>
    <path d="M490 596 L562 596" stroke="${C.brass}" stroke-width="9" stroke-linecap="round"/>
    <path d="M540 602 L540 616" stroke="${C.brass}" stroke-width="9" stroke-linecap="round"/>
    <path d="M562 596 L572 606" stroke="${C.brass}" stroke-width="9" stroke-linecap="round"/>
  </g>`),

  'linen-desk-mat': () => wrap(`
  ${set()}
  <ellipse cx="400" cy="660" rx="280" ry="24" fill="${C.shadow}" opacity=".75"/>
  <path d="M150 448 L650 448 L698 654 L102 654 Z" fill="${C.cork}"/>
  <path d="M150 438 L650 438 L690 636 L110 636 Z" fill="${C.moss}"/>
  <path d="M170 456 L630 456 L662 616 L138 616 Z" fill="none" stroke="#D8CBB4" stroke-width="3" stroke-dasharray="12 10" opacity=".8"/>
  <path d="M168 520 C280 512 520 528 640 518" fill="none" stroke="#5D7057" stroke-width="3" opacity=".55"/>
  <path d="M150 560 C300 552 500 568 656 558" fill="none" stroke="#5D7057" stroke-width="3" opacity=".4"/>
  <path d="M184 448 L136 654" stroke="#FFFFFF" stroke-width="10" opacity=".12"/>
  <rect x="470" y="566" width="120" height="22" rx="8" fill="#E9E0CE" opacity=".9"/>
  <rect x="470" y="566" width="10" height="22" rx="4" fill="${C.forest}" opacity=".8"/>`),

  'field-notebook-set': () => wrap(`
  ${set()}
  <ellipse cx="410" cy="640" rx="220" ry="24" fill="${C.shadow}" opacity=".8"/>
  <g transform="rotate(-9 400 480)">
    <rect x="252" y="330" width="236" height="304" rx="14" fill="${C.cork}"/>
    <rect x="476" y="344" width="14" height="278" rx="4" fill="#EFE5D1"/>
    <rect x="262" y="342" width="8" height="280" rx="4" fill="#A88963" opacity=".7"/>
  </g>
  <g transform="rotate(2 400 480)">
    <rect x="286" y="316" width="236" height="304" rx="14" fill="#D8C8AD"/>
    <rect x="510" y="330" width="14" height="278" rx="4" fill="#F6EFE1"/>
    <rect x="296" y="328" width="8" height="280" rx="4" fill="#B7A385" opacity=".7"/>
  </g>
  <g transform="rotate(10 400 470)">
    <rect x="292" y="304" width="236" height="304" rx="14" fill="${C.forest}"/>
    <rect x="516" y="318" width="14" height="278" rx="4" fill="#EFE5D1"/>
    <rect x="338" y="352" width="132" height="78" rx="8" fill="#F3ECDD"/>
    <rect x="356" y="374" width="96" height="8" rx="4" fill="${C.forest}" opacity=".8"/>
    <rect x="356" y="392" width="64" height="6" rx="3" fill="${C.forest}" opacity=".45"/>
    <rect x="302" y="316" width="8" height="280" rx="4" fill="${C.forestDeep}" opacity=".8"/>
    <path d="M516 470 L530 470 L530 520 L523 512 L516 520 Z" fill="${C.brass}" opacity=".9"/>
  </g>`),

  'washed-linen-throw': () => wrap(`
  ${set()}
  <ellipse cx="400" cy="640" rx="250" ry="24" fill="${C.shadow}" opacity=".8"/>
  <g>
    <rect x="150" y="520" width="500" height="96" rx="34" fill="#D8C9AC"/>
    <path d="M170 548 C280 540 520 556 636 546" fill="none" stroke="#C4B392" stroke-width="4" opacity=".7"/>
    <rect x="170" y="448" width="460" height="92" rx="32" fill="#E7DBC4"/>
    <path d="M188 478 C300 470 500 486 612 476" fill="none" stroke="#D2C3A6" stroke-width="4" opacity=".7"/>
    <rect x="190" y="376" width="420" height="92" rx="32" fill="#F0E7D5"/>
    <path d="M210 406 C310 398 490 414 590 404" fill="none" stroke="#DACDB3" stroke-width="4" opacity=".8"/>
    <rect x="190" y="376" width="126" height="92" rx="32" fill="${C.forest}" opacity=".0001"/>
    <path d="M236 378 L236 468" stroke="${C.forest}" stroke-width="18" opacity=".82"/>
    <path d="M278 378 L278 468" stroke="${C.forest}" stroke-width="6" opacity=".55"/>
    ${Array.from({ length: 11 }).map((_, i) => `<path d="M${634 + (i % 3)} ${388 + i * 8} l26 5" stroke="#E3D6BE" stroke-width="5" stroke-linecap="round"/>`).join('')}
    ${Array.from({ length: 14 }).map((_, i) => `<path d="M${158 + i * 34} ${614} l-2 22" stroke="#CDBD9F" stroke-width="5" stroke-linecap="round"/>`).join('')}
    <path d="M420 468 L420 520 M470 550 L520 552" stroke="#CDBD9F" stroke-width="4" opacity=".6"/>
  </g>`),

  'boucle-cushion-cover': () => wrap(`
  ${set()}
  <ellipse cx="400" cy="626" rx="190" ry="24" fill="${C.shadow}" opacity=".8"/>
  <path d="M262 300 C300 286 500 286 538 300 C566 312 566 580 538 600 C500 616 300 616 262 600 C234 580 234 312 262 300 Z" fill="#F1EADD"/>
  <path d="M280 318 C316 306 484 306 520 318 C540 328 540 568 520 584 C484 596 316 596 280 584 C260 568 260 328 280 318 Z" fill="none" stroke="#DCD1BE" stroke-width="4" stroke-dasharray="10 9"/>
  <g fill="#E2D6BF" opacity=".85">
    ${[
      [300, 356], [352, 340], [410, 332], [468, 344], [512, 372],
      [292, 420], [344, 404], [404, 396], [462, 406], [508, 432],
      [296, 484], [350, 470], [410, 462], [468, 472], [510, 498],
      [304, 546], [358, 536], [414, 530], [470, 538], [504, 556],
    ].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7"/>`).join('')}
  </g>
  <circle cx="400" cy="458" r="16" fill="${C.clay}"/>
  <circle cx="400" cy="458" r="6" fill="${C.clayDeep}"/>
  <path d="M262 300 C246 288 238 280 228 270" fill="none" stroke="#E6DCC9" stroke-width="14" stroke-linecap="round"/>
  <path d="M538 300 C554 288 562 280 572 270" fill="none" stroke="#E6DCC9" stroke-width="14" stroke-linecap="round"/>
  <path d="M262 600 C248 612 242 620 236 628" fill="none" stroke="#E6DCC9" stroke-width="12" stroke-linecap="round"/>
  <path d="M538 600 C552 612 558 620 564 628" fill="none" stroke="#E6DCC9" stroke-width="12" stroke-linecap="round"/>`),

  'cotton-table-runner': () => wrap(`
  ${set()}
  <ellipse cx="400" cy="648" rx="250" ry="24" fill="${C.shadow}" opacity=".75"/>
  <path d="M236 372 L564 372 L640 470 L160 470 Z" fill="#F2EBDC"/>
  <path d="M160 470 L640 470 L614 640 L186 640 Z" fill="#E9DFCD"/>
  <path d="M160 470 L640 470" stroke="#D6C9B2" stroke-width="4"/>
  <path d="M246 470 L256 640" stroke="${C.forest}" stroke-width="16" opacity=".85"/>
  <path d="M278 470 L286 640" stroke="${C.forest}" stroke-width="5" opacity=".55"/>
  <path d="M554 470 L544 640" stroke="${C.forest}" stroke-width="16" opacity=".85"/>
  <path d="M522 470 L514 640" stroke="${C.forest}" stroke-width="5" opacity=".55"/>
  <path d="M252 372 L176 470 M548 372 L624 470" stroke="${C.forest}" stroke-width="5" opacity=".4" stroke-dasharray="10 8"/>
  ${Array.from({ length: 13 }).map((_, i) => `<path d="M${196 + i * 34} ${638} l-2 24" stroke="#D1C2A7" stroke-width="5" stroke-linecap="round"/>`).join('')}
  <path d="M420 480 L430 630" stroke="#D8CBB4" stroke-width="4" opacity=".7"/>`),
};

for (const [slug, build] of Object.entries(productArt)) {
  writeFileSync(resolve(productsDir, `${slug}.svg`), build(), 'utf8');
}

/* ------------------------------------------------------------------ */
/* Category illustrations                                              */
/* ------------------------------------------------------------------ */

const categoryArt = {
  lighting: () => wrap(`
  ${set({ shadow: false })}
  <ellipse cx="400" cy="380" rx="250" ry="250" fill="url(#glow)"/>
  <path d="M400 0 L400 212" stroke="${C.ink}" stroke-width="5"/>
  <rect x="380" y="200" width="40" height="28" rx="8" fill="url(#brass)"/>
  <path d="M268 372 C268 256 532 256 532 372 Z" fill="url(#shade)"/>
  <path d="M300 372 C300 292 380 270 400 270 C366 288 344 322 340 372 Z" fill="#FFFFFF" opacity=".4"/>
  <rect x="256" y="366" width="288" height="18" rx="9" fill="#E7DBC4"/>
  <rect x="256" y="375" width="288" height="9" rx="4" fill="${C.glow}" opacity=".6"/>
  <ellipse cx="400" cy="470" rx="120" ry="26" fill="${C.glow}" opacity=".35"/>
  <ellipse cx="400" cy="644" rx="180" ry="18" fill="${C.shadow}" opacity=".5"/>`),

  ceramics: () => wrap(`
  ${set()}
  <ellipse cx="400" cy="638" rx="210" ry="22" fill="${C.shadow}" opacity=".8"/>
  <path d="M430 418 C520 416 530 522 432 530" fill="none" stroke="#D6C8AF" stroke-width="24" stroke-linecap="round"/>
  <path d="M262 390 C262 382 404 382 404 390 L396 596 C394 620 374 634 342 634 L324 634 C292 634 272 620 270 596 Z" fill="#E3D5BB"/>
  <path d="M268 454 C290 468 378 468 400 454 M272 510 C294 524 374 524 396 510" fill="none" stroke="#C9B896" stroke-width="6" opacity=".8"/>
  <ellipse cx="333" cy="390" rx="71" ry="20" fill="#EFE3CC"/>
  <ellipse cx="333" cy="391" rx="56" ry="13" fill="#5C4633"/>
  <path d="M500 470 L584 470 L572 596 C570 614 556 624 536 624 L548 624 C528 624 514 614 512 596 Z" fill="${C.clay}" opacity=".95"/>
  <path d="M474 452 L610 452 L604 474 C602 482 596 486 588 486 L496 486 C488 486 482 482 480 474 Z" fill="#C17953"/>
  <ellipse cx="542" cy="452" rx="68" ry="14" fill="#D18C65"/>
  <ellipse cx="542" cy="452" rx="52" ry="9" fill="#8E4E33" opacity=".7"/>`),

  desk: () => wrap(`
  ${set()}
  <ellipse cx="400" cy="646" rx="250" ry="22" fill="${C.shadow}" opacity=".8"/>
  <path d="M196 500 L604 500 L654 626 C658 636 652 642 640 642 L160 642 C148 642 142 636 146 626 Z" fill="${C.walnut}"/>
  <path d="M214 516 L586 516 L628 618 L172 618 Z" fill="#8C6142"/>
  <g transform="rotate(-8 400 470)">
    <rect x="280" y="288" width="220" height="276" rx="12" fill="${C.forest}"/>
    <rect x="486" y="300" width="12" height="252" rx="4" fill="#EFE5D1"/>
    <rect x="318" y="332" width="118" height="70" rx="8" fill="#F3ECDD"/>
    <rect x="334" y="352" width="84" height="8" rx="4" fill="${C.forest}" opacity=".8"/>
    <rect x="334" y="370" width="54" height="6" rx="3" fill="${C.forest}" opacity=".45"/>
  </g>
  <g transform="rotate(28 520 600)">
    <rect x="440" y="590" width="170" height="16" rx="8" fill="${C.brass}"/>
    <path d="M610 598 L632 598" stroke="${C.ink}" stroke-width="5" stroke-linecap="round"/>
  </g>`),

  textiles: () => wrap(`
  ${set()}
  <ellipse cx="400" cy="640" rx="250" ry="24" fill="${C.shadow}" opacity=".8"/>
  <rect x="166" y="506" width="468" height="102" rx="34" fill="#D8C9AC"/>
  <path d="M186 540 C300 532 500 548 616 538" fill="none" stroke="#C4B392" stroke-width="4" opacity=".7"/>
  <rect x="190" y="420" width="420" height="100" rx="34" fill="#E7DBC4"/>
  <path d="M210 454 C320 446 480 462 592 452" fill="none" stroke="#D2C3A6" stroke-width="4" opacity=".7"/>
  <rect x="222" y="336" width="356" height="98" rx="34" fill="#F0E7D5"/>
  <path d="M242 368 C330 360 470 376 560 366" fill="none" stroke="#DACDB3" stroke-width="4" opacity=".8"/>
  <path d="M272 338 L272 432" stroke="${C.forest}" stroke-width="2" opacity=".0001"/>
  <path d="M266 338 L266 434" stroke="${C.forest}" stroke-width="18" opacity=".8"/>
  <path d="M306 338 L306 434" stroke="${C.forest}" stroke-width="6" opacity=".5"/>
  ${Array.from({ length: 10 }).map((_, i) => `<path d="M${614 + (i % 3)} ${520 + i * 8} l24 4" stroke="#E3D6BE" stroke-width="5" stroke-linecap="round"/>`).join('')}
  ${Array.from({ length: 13 }).map((_, i) => `<path d="M${174 + i * 36} ${606} l-2 22" stroke="#CDBD9F" stroke-width="5" stroke-linecap="round"/>`).join('')}`),
};

for (const [slug, build] of Object.entries(categoryArt)) {
  writeFileSync(resolve(categoriesDir, `${slug}.svg`), build(), 'utf8');
}

/* ------------------------------------------------------------------ */
/* Favicon                                                             */
/* ------------------------------------------------------------------ */

writeFileSync(
  resolve(root, 'public/favicon.svg'),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="${C.forest}"/>
  <path d="M18 46 L18 30 A14 14 0 0 1 46 30 L46 46 Z" fill="none" stroke="#F3ECDD" stroke-width="5" stroke-linejoin="round"/>
  <circle cx="32" cy="40" r="4" fill="#C8A15A"/>
</svg>
`,
  'utf8'
);

const productCount = Object.keys(productArt).length;
const categoryCount = Object.keys(categoryArt).length;
console.log(`Generated ${productCount} product images, ${categoryCount} category images and favicon.`);
