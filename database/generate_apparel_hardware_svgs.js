/**
 * Generates clean, flat product illustrations (400x300 SVG) for the two categories
 * that had no product photography: Apparel & Footwear and Home & Hardware.
 *
 *   node database/generate_apparel_hardware_svgs.js
 *
 * Files land in public/images/products/ with the same naming convention as the
 * existing photos. To use real photos later, just drop a .jpg with the same name
 * in that folder and change the extension in the products' image_url.
 */
const fs = require('fs');
const path = require('path');

const dir = path.join(__dirname, '..', 'public', 'images', 'products');
fs.mkdirSync(dir, { recursive: true });

const C = { bg: '#EEF1E8', sage: '#8FA07F', dark: '#5E6E52', cream: '#F7F3EA', tomato: '#D9472F', tan: '#C9A27A', brown: '#8B6A47', ink: '#2F352B', white: '#FFFFFF' };
const wrap = inner => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%" role="img">\n  <rect width="400" height="300" fill="${C.bg}"/>\n  <ellipse cx="200" cy="262" rx="120" ry="12" fill="#000" opacity=".07"/>\n  ${inner}\n</svg>\n`;

const svgs = {
  // ---------------- Apparel & Footwear ----------------
  'khussa.svg': wrap(`
  <path d="M58 196 C58 158 108 148 160 156 L250 166 C300 170 336 148 344 116 C364 140 358 196 306 214 L110 224 C80 224 58 216 58 196Z" fill="${C.tan}"/>
  <path d="M58 198 C60 214 82 224 110 224 L306 214 C344 204 356 184 356 168 C332 194 300 200 250 198 L110 196 C84 196 64 196 58 198Z" fill="${C.brown}"/>
  <path d="M150 160 C190 150 230 160 262 172" stroke="${C.cream}" stroke-width="4" fill="none" stroke-dasharray="2 8" stroke-linecap="round"/>
  <circle cx="200" cy="182" r="6" fill="${C.tomato}"/><circle cx="224" cy="184" r="4" fill="${C.sage}"/><circle cx="176" cy="180" r="4" fill="${C.sage}"/>`),
  'sandals.svg': wrap(`
  <path d="M62 214 C62 190 110 180 200 182 C300 184 346 196 346 216 C346 236 300 242 200 242 C110 242 62 234 62 214Z" fill="${C.brown}"/>
  <path d="M74 208 C80 192 120 186 200 188 C290 190 330 198 334 212 C320 202 280 198 200 198 C120 198 84 202 74 208Z" fill="${C.tan}"/>
  <path d="M116 196 Q200 120 284 196" stroke="${C.tan}" stroke-width="22" fill="none" stroke-linecap="round"/>
  <path d="M158 196 L200 148 L242 196" stroke="${C.tomato}" stroke-width="10" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`),
  'fabric.svg': wrap(`
  <rect x="70" y="150" width="260" height="56" rx="28" fill="${C.cream}" stroke="${C.sage}" stroke-width="3"/>
  <rect x="86" y="96" width="228" height="56" rx="28" fill="${C.sage}"/>
  <rect x="70" y="204" width="260" height="56" rx="28" fill="${C.dark}"/>
  <circle cx="98" cy="178" r="20" fill="${C.bg}" stroke="${C.sage}" stroke-width="3"/><circle cx="114" cy="124" r="20" fill="${C.bg}" opacity=".6"/><circle cx="98" cy="232" r="20" fill="${C.sage}"/>
  <path d="M140 124 H290 M130 178 H300 M130 232 H300" stroke="${C.tomato}" stroke-width="3" stroke-dasharray="3 9" stroke-linecap="round"/>`),
  'shawl.svg': wrap(`
  <path d="M70 80 C140 60 260 60 330 80 L346 224 C270 246 130 246 54 224Z" fill="${C.sage}"/>
  <path d="M70 80 C140 60 260 60 330 80 L336 130 C260 112 140 112 64 130Z" fill="${C.dark}"/>
  <path d="M60 170 C140 190 260 190 340 170 M58 196 C140 216 260 216 342 196" stroke="${C.cream}" stroke-width="4" fill="none"/>
  <path d="M60 226 V250 M80 230 V254 M100 233 V257 M120 236 V260 M140 237 V261 M160 238 V262 M180 238 V262 M200 238 V262 M220 238 V262 M240 237 V261 M260 236 V260 M280 233 V257 M300 230 V254 M320 226 V250 M340 222 V246" stroke="${C.cream}" stroke-width="3" stroke-linecap="round"/>`),
  'polo.svg': wrap(`
  <path d="M140 56 L90 82 L58 140 L98 160 L120 130 V236 H280 V130 L302 160 L342 140 L310 82 L260 56 C250 80 150 80 140 56Z" fill="${C.sage}"/>
  <path d="M140 56 C150 80 250 80 260 56 L238 52 L200 100 L162 52Z" fill="${C.cream}"/>
  <path d="M200 100 V150" stroke="${C.dark}" stroke-width="4"/><circle cx="200" cy="116" r="4" fill="${C.cream}"/><circle cx="200" cy="136" r="4" fill="${C.cream}"/>
  <rect x="120" y="226" width="160" height="10" fill="${C.dark}"/>`),
  'kurta.svg': wrap(`
  <path d="M146 44 L96 70 L62 150 L100 168 L124 120 V254 H276 V120 L300 168 L338 150 L304 70 L254 44 C244 66 156 66 146 44Z" fill="${C.cream}" stroke="${C.sage}" stroke-width="3"/>
  <path d="M146 44 C156 66 244 66 254 44" fill="none" stroke="${C.sage}" stroke-width="3"/>
  <path d="M200 66 V150" stroke="${C.sage}" stroke-width="3"/>
  <circle cx="200" cy="84" r="4" fill="${C.tomato}"/><circle cx="200" cy="104" r="4" fill="${C.tomato}"/><circle cx="200" cy="124" r="4" fill="${C.tomato}"/>
  <path d="M130 248 H270" stroke="${C.tomato}" stroke-width="3" stroke-dasharray="2 7" stroke-linecap="round"/>`),
  'sweater.svg': wrap(`
  <path d="M146 50 L88 78 L52 176 L96 192 L124 128 V244 H276 V128 L304 192 L348 176 L312 78 L254 50 C242 76 158 76 146 50Z" fill="${C.dark}"/>
  <path d="M146 50 C158 76 242 76 254 50" fill="none" stroke="${C.cream}" stroke-width="5"/>
  <path d="M124 150 H276 M124 176 H276 M124 202 H276" stroke="${C.sage}" stroke-width="5" stroke-dasharray="12 8"/>
  <rect x="124" y="232" width="152" height="12" fill="${C.sage}"/><circle cx="200" cy="114" r="9" fill="${C.tomato}"/>`),
  'cap.svg': wrap(`
  <path d="M96 190 C96 120 140 84 200 84 C260 84 304 120 304 190Z" fill="${C.sage}"/>
  <path d="M84 190 H316 V214 C316 222 306 226 296 226 H104 C94 226 84 222 84 214Z" fill="${C.dark}"/>
  <path d="M140 188 C150 150 170 126 200 118 C230 126 250 150 260 188" fill="none" stroke="${C.cream}" stroke-width="3" stroke-dasharray="3 7" stroke-linecap="round"/>
  <circle cx="200" cy="96" r="6" fill="${C.tomato}"/>`),

  // ---------------- Home & Hardware ----------------
  'tools.svg': wrap(`
  <rect x="190" y="110" width="22" height="150" rx="10" fill="${C.brown}" transform="rotate(28 200 190)"/>
  <rect x="130" y="70" width="130" height="46" rx="8" fill="${C.dark}" transform="rotate(28 195 93)"/>
  <rect x="236" y="74" width="40" height="38" rx="6" fill="${C.sage}" transform="rotate(28 256 93)"/>
  <rect x="120" y="226" width="150" height="14" rx="7" fill="${C.tomato}" transform="rotate(-12 195 233)"/>`),
  'screws.svg': wrap(`
  <rect x="96" y="150" width="96" height="40" rx="18" fill="${C.tomato}"/>
  <rect x="190" y="164" width="124" height="12" fill="${C.sage}"/>
  <path d="M314 160 L338 170 L314 180Z" fill="${C.dark}"/>
  <g fill="${C.dark}"><circle cx="110" cy="92" r="18"/><circle cx="170" cy="92" r="18"/><circle cx="230" cy="92" r="18"/><circle cx="290" cy="92" r="18"/></g>
  <g stroke="${C.cream}" stroke-width="4" stroke-linecap="round"><path d="M100 92 H120 M160 92 H180 M220 92 H240 M280 92 H300"/></g>
  <rect x="96" y="218" width="220" height="14" rx="7" fill="${C.sage}"/>`),
  'drill.svg': wrap(`
  <path d="M96 100 H266 C284 100 292 112 292 126 V148 H96Z" fill="${C.dark}"/>
  <rect x="96" y="148" width="196" height="12" fill="${C.ink}"/>
  <path d="M150 160 H206 L190 250 H134 Z" fill="${C.sage}"/>
  <rect x="292" y="112" width="40" height="28" rx="4" fill="${C.ink}"/><rect x="332" y="120" width="40" height="12" fill="${C.sage}"/>
  <circle cx="130" cy="124" r="8" fill="${C.tomato}"/><rect x="150" y="112" width="70" height="8" rx="4" fill="${C.cream}" opacity=".7"/>`),
  'tap.svg': wrap(`
  <rect x="150" y="62" width="100" height="30" rx="8" fill="${C.sage}"/>
  <rect x="184" y="92" width="32" height="46" fill="${C.dark}"/>
  <path d="M200 138 C200 190 260 176 268 214" stroke="${C.dark}" stroke-width="30" fill="none" stroke-linecap="round" transform="translate(-70 -20)"/>
  <circle cx="200" cy="62" r="22" fill="${C.tomato}"/>
  <path d="M130 224 C130 244 150 252 160 240 C170 252 190 244 190 224" fill="${C.sage}" opacity=".0"/>
  <path d="M154 236 q8 -16 16 0 q-8 12 -16 0Z" fill="${C.sage}"/>`),
  'paint.svg': wrap(`
  <path d="M110 112 H290 L274 250 H126Z" fill="${C.sage}"/>
  <ellipse cx="200" cy="112" rx="90" ry="16" fill="${C.cream}"/>
  <path d="M110 112 C110 60 290 60 290 112" fill="none" stroke="${C.dark}" stroke-width="6"/>
  <path d="M122 112 C132 138 150 132 152 112 C158 150 182 140 186 112" fill="${C.tomato}"/>
  <rect x="126" y="160" width="148" height="50" fill="${C.cream}" opacity=".9"/><circle cx="200" cy="185" r="14" fill="${C.tomato}"/>`),
  'lock.svg': wrap(`
  <path d="M148 140 V108 C148 62 252 62 252 108 V140" fill="none" stroke="${C.dark}" stroke-width="20" stroke-linecap="round"/>
  <rect x="116" y="136" width="168" height="112" rx="16" fill="${C.sage}"/>
  <rect x="116" y="136" width="168" height="28" rx="14" fill="${C.dark}"/>
  <circle cx="200" cy="190" r="14" fill="${C.cream}"/><rect x="194" y="196" width="12" height="32" rx="5" fill="${C.cream}"/>
  <circle cx="200" cy="190" r="5" fill="${C.tomato}"/>`),
  'bulb.svg': wrap(`
  <path d="M200 40 C150 40 120 80 120 118 C120 150 142 164 150 190 H250 C258 164 280 150 280 118 C280 80 250 40 200 40Z" fill="${C.cream}" stroke="${C.sage}" stroke-width="4"/>
  <path d="M176 150 L190 112 L200 132 L212 112 L224 150" fill="none" stroke="${C.tomato}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="150" y="190" width="100" height="14" rx="4" fill="${C.sage}"/><rect x="154" y="208" width="92" height="14" rx="4" fill="${C.dark}"/><rect x="160" y="226" width="80" height="14" rx="4" fill="${C.sage}"/>
  <path d="M200 8 V24 M96 60 L108 70 M304 60 L292 70 M70 120 H88 M312 120 H330" stroke="${C.tomato}" stroke-width="4" stroke-linecap="round"/>`),
  'wire.svg': wrap(`
  <circle cx="200" cy="150" r="96" fill="${C.sage}"/>
  <circle cx="200" cy="150" r="78" fill="none" stroke="${C.dark}" stroke-width="10"/>
  <circle cx="200" cy="150" r="58" fill="none" stroke="${C.tomato}" stroke-width="10"/>
  <circle cx="200" cy="150" r="38" fill="none" stroke="${C.dark}" stroke-width="10"/>
  <circle cx="200" cy="150" r="18" fill="${C.bg}"/>
  <path d="M296 150 H350 C366 150 366 176 350 176 H300" fill="none" stroke="${C.tomato}" stroke-width="10" stroke-linecap="round"/>`)
};

for (const [file, content] of Object.entries(svgs)) {
  fs.writeFileSync(path.join(dir, file), content);
  console.log('Saved', file);
}
