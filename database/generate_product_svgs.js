/**
 * Generates beautiful, responsive SVGs (400x300) for all 17 new ChakBazaar products
 */
const fs = require('fs');
const path = require('path');

const targetDir = path.join(__dirname, '..', 'public', 'images', 'products');
if (!fs.existsSync(targetDir)) {
  fs.mkdirSync(targetDir, { recursive: true });
}

const svgs = {
  // 1. Bike Headlight
  'bike-headlight.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
  <defs>
    <linearGradient id="bgHeadlight" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f8fafc"/>
      <stop offset="100%" stop-color="#e2e8f0"/>
    </linearGradient>
    <radialGradient id="lensGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="50%" stop-color="#38bdf8"/>
      <stop offset="85%" stop-color="#0284c7"/>
      <stop offset="100%" stop-color="#0369a1"/>
    </radialGradient>
    <filter id="shadow">
      <feDropShadow dx="0" dy="6" stdDeviation="6" flood-opacity="0.2"/>
    </filter>
  </defs>
  <rect width="400" height="300" fill="url(#bgHeadlight)"/>
  <circle cx="200" cy="140" r="105" fill="#475569" filter="url(#shadow)"/>
  <circle cx="200" cy="140" r="96" fill="#1e293b"/>
  <circle cx="200" cy="140" r="88" fill="#334155"/>
  <circle cx="200" cy="140" r="80" fill="#0f172a"/>
  <!-- Bezel Notch Screws -->
  <circle cx="200" cy="48" r="4" fill="#94a3b8"/>
  <circle cx="200" cy="232" r="4" fill="#94a3b8"/>
  <circle cx="108" cy="140" r="4" fill="#94a3b8"/>
  <circle cx="292" cy="140" r="4" fill="#94a3b8"/>
  <!-- Projector Eye -->
  <circle cx="200" cy="140" r="60" fill="url(#lensGlow)"/>
  <ellipse cx="200" cy="125" rx="35" ry="20" fill="#ffffff" opacity="0.45"/>
  <circle cx="200" cy="140" r="28" fill="#ffffff" opacity="0.8"/>
  <!-- DRL Ring -->
  <circle cx="200" cy="140" r="74" fill="none" stroke="#e0f2fe" stroke-width="4" stroke-dasharray="12 4"/>
  <!-- Badge -->
  <rect x="120" y="255" width="160" height="28" rx="14" fill="#4e6328"/>
  <text x="200" y="273" fill="#ffffff" font-family="Arial, sans-serif" font-size="12" font-weight="bold" text-anchor="middle">6500K LED PROJECTOR</text>
</svg>`,

  // 2. Bike Chain Sprocket Kit
  'bike-chain.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
  <defs>
    <linearGradient id="bgChain" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f1f5f9"/>
      <stop offset="100%" stop-color="#cbd5e1"/>
    </linearGradient>
    <radialGradient id="steelGlow" cx="40%" cy="40%" r="60%">
      <stop offset="0%" stop-color="#f8fafc"/>
      <stop offset="60%" stop-color="#64748b"/>
      <stop offset="100%" stop-color="#334155"/>
    </radialGradient>
    <filter id="chainShadow">
      <feDropShadow dx="2" dy="5" stdDeviation="5" flood-opacity="0.25"/>
    </filter>
  </defs>
  <rect width="400" height="300" fill="url(#bgChain)"/>
  <!-- Big Rear Sprocket Gear -->
  <g filter="url(#chainShadow)" transform="translate(180, 130)">
    <circle cx="0" cy="0" r="85" fill="url(#steelGlow)"/>
    <!-- Gear Teeth -->
    <path d="M-85,0 L-95,-8 L-95,8 Z M0,-85 L-8,-95 L8,-95 Z M85,0 L95,-8 L95,8 Z M0,85 L-8,95 L8,95 Z M-60,-60 L-70,-65 L-65,-70 Z M60,-60 L70,-65 L65,-70 Z M-60,60 L-70,65 L-65,70 Z M60,60 L70,65 L65,70 Z" fill="#475569"/>
    <circle cx="0" cy="0" r="45" fill="#e2e8f0"/>
    <circle cx="0" cy="0" r="28" fill="#64748b"/>
    <!-- Weight-reduction circular cutouts -->
    <circle cx="0" cy="-35" r="9" fill="#94a3b8"/>
    <circle cx="35" cy="0" r="9" fill="#94a3b8"/>
    <circle cx="0" cy="35" r="9" fill="#94a3b8"/>
    <circle cx="-35" cy="0" r="9" fill="#94a3b8"/>
    <circle cx="0" cy="0" r="14" fill="#1e293b"/>
  </g>
  <!-- Small Front Sprocket -->
  <g filter="url(#chainShadow)" transform="translate(90, 85)">
    <circle cx="0" cy="0" r="38" fill="url(#steelGlow)"/>
    <circle cx="0" cy="0" r="14" fill="#1e293b"/>
    <circle cx="0" cy="-20" r="4" fill="#cbd5e1"/>
    <circle cx="20" cy="0" r="4" fill="#cbd5e1"/>
    <circle cx="0" cy="20" r="4" fill="#cbd5e1"/>
    <circle cx="-20" cy="0" r="4" fill="#cbd5e1"/>
  </g>
  <!-- Chain Links Swag -->
  <path d="M90,47 Q140,25 210,50 Q280,75 260,165" fill="none" stroke="#d97706" stroke-width="10" stroke-dasharray="14 4" stroke-linecap="round"/>
  <!-- Gold Chain Link Indicator -->
  <rect x="110" y="255" width="180" height="28" rx="14" fill="#4e6328"/>
  <text x="200" y="273" fill="#ffffff" font-family="Arial, sans-serif" font-size="12" font-weight="bold" text-anchor="middle">428H GOLD HEAVY CHAIN</text>
</svg>`,

  // 3. Engine Oil
  'bike-oil.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
  <defs>
    <linearGradient id="bgOil" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fefce8"/>
      <stop offset="100%" stop-color="#fef08a"/>
    </linearGradient>
    <linearGradient id="bottleBody" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#b91c1c"/>
      <stop offset="25%" stop-color="#dc2626"/>
      <stop offset="80%" stop-color="#ef4444"/>
      <stop offset="100%" stop-color="#991b1b"/>
    </linearGradient>
    <filter id="oilShadow">
      <feDropShadow dx="2" dy="6" stdDeviation="6" flood-opacity="0.2"/>
    </filter>
  </defs>
  <rect width="400" height="300" fill="url(#bgOil)"/>
  <!-- Bottle Contour -->
  <g filter="url(#oilShadow)" transform="translate(135, 30)">
    <!-- Cap -->
    <rect x="42" y="5" width="46" height="22" rx="4" fill="#1e293b"/>
    <rect x="45" y="0" width="40" height="6" rx="2" fill="#334155"/>
    <!-- Neck -->
    <path d="M50,27 L50,45 L80,45 L80,27 Z" fill="#b91c1c"/>
    <!-- Handle -->
    <path d="M25,50 C10,65 10,120 25,145 L35,140 C22,120 22,70 35,55 Z" fill="#991b1b"/>
    <!-- Main Jug Body -->
    <rect x="25" y="45" width="88" height="175" rx="16" fill="url(#bottleBody)"/>
    <!-- Golden Label -->
    <rect x="33" y="80" width="72" height="110" rx="8" fill="#ffffff"/>
    <rect x="33" y="80" width="72" height="24" rx="4" fill="#4e6328"/>
    <text x="69" y="96" fill="#ffffff" font-family="Arial, sans-serif" font-size="10" font-weight="bold" text-anchor="middle">HAVOLINE</text>
    <circle cx="69" cy="122" r="14" fill="#f59e0b"/>
    <text x="69" y="126" fill="#ffffff" font-family="Arial, sans-serif" font-size="9" font-weight="bold" text-anchor="middle">4T</text>
    <text x="69" y="150" fill="#1e293b" font-family="Arial, sans-serif" font-size="11" font-weight="900" text-anchor="middle">20W-50</text>
    <text x="69" y="165" fill="#64748b" font-family="Arial, sans-serif" font-size="8" font-weight="bold" text-anchor="middle">1 LITRE NET</text>
    <rect x="43" y="174" width="52" height="10" rx="3" fill="#dc2626"/>
    <text x="69" y="182" fill="#ffffff" font-family="Arial, sans-serif" font-size="7" font-weight="bold" text-anchor="middle">JASO MA2</text>
  </g>
  <!-- Oil Drop Accent -->
  <path d="M280,180 C280,180 305,215 305,230 C305,245 293,255 280,255 C267,255 255,245 255,230 C255,215 280,180 280,180 Z" fill="#eab308" opacity="0.85"/>
  <ellipse cx="274" cy="225" rx="4" ry="10" fill="#ffffff" opacity="0.6"/>
  <!-- Bottom Pill -->
  <rect x="120" y="260" width="160" height="26" rx="13" fill="#4e6328"/>
  <text x="200" y="277" fill="#ffffff" font-family="Arial, sans-serif" font-size="11" font-weight="bold" text-anchor="middle">GENUINE 4T MOTOR OIL</text>
</svg>`,

  // 4. Bike Cover
  'bike-cover.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
  <defs>
    <linearGradient id="bgCover" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f8fafc"/>
      <stop offset="100%" stop-color="#e2e8f0"/>
    </linearGradient>
    <linearGradient id="silverFabric" x1="0%" y1="0%" x2="100%" y2="60%">
      <stop offset="0%" stop-color="#f1f5f9"/>
      <stop offset="50%" stop-color="#94a3b8"/>
      <stop offset="100%" stop-color="#475569"/>
    </linearGradient>
    <filter id="coverShadow">
      <feDropShadow dx="0" dy="8" stdDeviation="6" flood-opacity="0.25"/>
    </filter>
  </defs>
  <rect width="400" height="300" fill="url(#bgCover)"/>
  <!-- Motorcycle Silhouette Covered -->
  <g filter="url(#coverShadow)">
    <path d="M70,215 C60,210 55,185 70,165 C85,145 110,130 130,110 C145,95 160,70 180,68 C195,66 210,95 240,115 C270,130 315,145 335,175 C345,190 340,215 325,220 C270,225 210,215 170,225 C130,220 90,222 70,215 Z" fill="url(#silverFabric)"/>
    <!-- Fold and Contour Creases -->
    <path d="M180,68 Q195,140 215,220" stroke="#cbd5e1" stroke-width="2.5" fill="none"/>
    <path d="M130,110 Q145,160 160,222" stroke="#64748b" stroke-width="2" fill="none"/>
    <path d="M240,115 Q265,165 290,218" stroke="#334155" stroke-width="2" fill="none"/>
    <!-- Olive High-Vis Reflective Strip -->
    <path d="M90,165 Q190,145 315,175" stroke="#4e6328" stroke-width="8" fill="none" stroke-linecap="round"/>
    <!-- Wheel Base shadows -->
    <ellipse cx="105" cy="225" rx="30" ry="8" fill="#1e293b" opacity="0.3"/>
    <ellipse cx="295" cy="225" rx="30" ry="8" fill="#1e293b" opacity="0.3"/>
  </g>
  <!-- Weather Icons (Rain & Sun Proof) -->
  <circle cx="85" cy="65" r="16" fill="#38bdf8" opacity="0.2"/>
  <text x="85" y="70" font-size="14" text-anchor="middle">🌧️</text>
  <circle cx="315" cy="65" r="16" fill="#f59e0b" opacity="0.2"/>
  <text x="315" y="70" font-size="14" text-anchor="middle">☀️</text>
  <rect x="115" y="255" width="170" height="28" rx="14" fill="#4e6328"/>
  <text x="200" y="273" fill="#ffffff" font-family="Arial, sans-serif" font-size="11" font-weight="bold" text-anchor="middle">WATERPROOF & UV PROOF</text>
</svg>`,

  // 5. Chinioti Wooden Wall Clock
  'wall-clock.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
  <defs>
    <linearGradient id="bgClock" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fffbeb"/>
      <stop offset="100%" stop-color="#fef3c7"/>
    </linearGradient>
    <radialGradient id="woodBezel" cx="50%" cy="50%" r="50%">
      <stop offset="70%" stop-color="#78350f"/>
      <stop offset="90%" stop-color="#451a03"/>
      <stop offset="100%" stop-color="#291102"/>
    </radialGradient>
    <radialGradient id="dialGrad" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="85%" stop-color="#fefce8"/>
      <stop offset="100%" stop-color="#fef08a"/>
    </radialGradient>
    <filter id="clockShadow">
      <feDropShadow dx="3" dy="8" stdDeviation="8" flood-opacity="0.35"/>
    </filter>
  </defs>
  <rect width="400" height="300" fill="url(#bgClock)"/>
  <!-- Carved Wooden Outer Crown -->
  <g filter="url(#clockShadow)" transform="translate(200, 135)">
    <!-- Floral Petal Outlines -->
    <circle cx="0" cy="0" r="105" fill="url(#woodBezel)"/>
    <circle cx="0" cy="0" r="95" fill="#92400e" stroke="#d97706" stroke-width="2"/>
    <!-- Gold Carved Inlay Dots -->
    <g fill="#f59e0b">
      <circle cx="0" cy="-85" r="3"/><circle cx="43" cy="-74" r="3"/><circle cx="74" cy="-43" r="3"/>
      <circle cx="85" cy="0" r="3"/><circle cx="74" cy="43" r="3"/><circle cx="43" cy="74" r="3"/>
      <circle cx="0" cy="85" r="3"/><circle cx="-43" cy="74" r="3"/><circle cx="-74" cy="43" r="3"/>
      <circle cx="-85" cy="0" r="3"/><circle cx="-74" cy="-43" r="3"/><circle cx="-43" cy="-74" r="3"/>
    </g>
    <!-- Dial -->
    <circle cx="0" cy="0" r="75" fill="url(#dialGrad)" stroke="#451a03" stroke-width="3"/>
    <!-- Roman Numerals -->
    <text x="0" y="-55" fill="#451a03" font-family="'Times New Roman', serif" font-size="12" font-weight="bold" text-anchor="middle">XII</text>
    <text x="58" y="4" fill="#451a03" font-family="'Times New Roman', serif" font-size="12" font-weight="bold" text-anchor="middle">III</text>
    <text x="0" y="65" fill="#451a03" font-family="'Times New Roman', serif" font-size="12" font-weight="bold" text-anchor="middle">VI</text>
    <text x="-58" y="4" fill="#451a03" font-family="'Times New Roman', serif" font-size="12" font-weight="bold" text-anchor="middle">IX</text>
    <!-- Hands -->
    <!-- Hour Hand -->
    <line x1="0" y1="0" x2="28" y2="-20" stroke="#1c1917" stroke-width="4" stroke-linecap="round"/>
    <!-- Minute Hand -->
    <line x1="0" y1="0" x2="-8" y2="-48" stroke="#1c1917" stroke-width="2.5" stroke-linecap="round"/>
    <!-- Second Hand (Golden) -->
    <line x1="0" y1="12" x2="35" y2="40" stroke="#dc2626" stroke-width="1.5" stroke-linecap="round"/>
    <circle cx="0" cy="0" r="5" fill="#d97706"/>
  </g>
  <rect x="110" y="260" width="180" height="26" rx="13" fill="#4e6328"/>
  <text x="200" y="277" fill="#ffffff" font-family="Arial, sans-serif" font-size="11" font-weight="bold" text-anchor="middle">SOLID WOOD ROYAL CLOCK</text>
</svg>`,

  // 6. Fairy Lights
  'fairy-lights.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
  <defs>
    <linearGradient id="bgLights" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="50%" stop-color="#1e293b"/>
      <stop offset="100%" stop-color="#0f172a"/>
    </linearGradient>
    <radialGradient id="bulbGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="35%" stop-color="#fef08a"/>
      <stop offset="70%" stop-color="#f59e0b"/>
      <stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="400" height="300" fill="url(#bgLights)"/>
  <!-- Swags of Copper Wire -->
  <path d="M20,60 Q100,140 180,80 Q260,30 380,90" fill="none" stroke="#d97706" stroke-width="2.5"/>
  <path d="M30,120 Q120,200 220,130 Q300,70 370,160" fill="none" stroke="#d97706" stroke-width="2"/>
  <path d="M50,180 Q150,240 270,190 Q340,160 380,210" fill="none" stroke="#d97706" stroke-width="1.8"/>

  <!-- Glowing Fairy Bulbs along curves -->
  <g>
    <!-- Curve 1 -->
    <circle cx="50" cy="85" r="18" fill="url(#bulbGlow)"/>
    <circle cx="50" cy="85" r="3" fill="#ffffff"/>
    <circle cx="100" cy="115" r="18" fill="url(#bulbGlow)"/>
    <circle cx="100" cy="115" r="3" fill="#ffffff"/>
    <circle cx="150" cy="98" r="18" fill="url(#bulbGlow)"/>
    <circle cx="150" cy="98" r="3" fill="#ffffff"/>
    <circle cx="210" cy="65" r="18" fill="url(#bulbGlow)"/>
    <circle cx="210" cy="65" r="3" fill="#ffffff"/>
    <circle cx="270" cy="50" r="18" fill="url(#bulbGlow)"/>
    <circle cx="270" cy="50" r="3" fill="#ffffff"/>
    <circle cx="330" cy="75" r="18" fill="url(#bulbGlow)"/>
    <circle cx="330" cy="75" r="3" fill="#ffffff"/>

    <!-- Curve 2 -->
    <circle cx="70" cy="145" r="18" fill="url(#bulbGlow)"/>
    <circle cx="70" cy="145" r="3" fill="#ffffff"/>
    <circle cx="135" cy="170" r="18" fill="url(#bulbGlow)"/>
    <circle cx="135" cy="170" r="3" fill="#ffffff"/>
    <circle cx="185" cy="155" r="18" fill="url(#bulbGlow)"/>
    <circle cx="185" cy="155" r="3" fill="#ffffff"/>
    <circle cx="250" cy="115" r="18" fill="url(#bulbGlow)"/>
    <circle cx="250" cy="115" r="3" fill="#ffffff"/>
    <circle cx="310" cy="95" r="18" fill="url(#bulbGlow)"/>
    <circle cx="310" cy="95" r="3" fill="#ffffff"/>

    <!-- Curve 3 -->
    <circle cx="100" cy="205" r="18" fill="url(#bulbGlow)"/>
    <circle cx="100" cy="205" r="3" fill="#ffffff"/>
    <circle cx="190" cy="225" r="18" fill="url(#bulbGlow)"/>
    <circle cx="190" cy="225" r="3" fill="#ffffff"/>
    <circle cx="270" cy="190" r="18" fill="url(#bulbGlow)"/>
    <circle cx="270" cy="190" r="3" fill="#ffffff"/>
  </g>
  <rect x="115" y="255" width="170" height="28" rx="14" fill="#4e6328"/>
  <text x="200" y="273" fill="#ffffff" font-family="Arial, sans-serif" font-size="11" font-weight="bold" text-anchor="middle">WARM GOLDEN 10M STRING</text>
</svg>`,

  // 7. Ceramic Vase
  'ceramic-vase.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
  <defs>
    <linearGradient id="bgVase" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f8fafc"/>
      <stop offset="100%" stop-color="#f1f5f9"/>
    </linearGradient>
    <linearGradient id="vaseGlaze" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#3f5120"/>
      <stop offset="35%" stop-color="#607d2f"/>
      <stop offset="70%" stop-color="#7a9a3b"/>
      <stop offset="100%" stop-color="#2d3b17"/>
    </linearGradient>
    <filter id="vaseShadow">
      <feDropShadow dx="2" dy="8" stdDeviation="6" flood-opacity="0.25"/>
    </filter>
  </defs>
  <rect width="400" height="300" fill="url(#bgVase)"/>
  <!-- Vase Body -->
  <g filter="url(#vaseShadow)" transform="translate(200, 145)">
    <!-- Pampas Grass Spikes Coming Out -->
    <g stroke="#d97706" stroke-width="2" stroke-linecap="round">
      <line x1="0" y1="-85" x2="-40" y2="-140"/>
      <line x1="0" y1="-85" x2="0" y2="-150"/>
      <line x1="0" y1="-85" x2="35" y2="-135"/>
    </g>
    <!-- Feathery tops -->
    <ellipse cx="-40" cy="-140" rx="6" ry="14" fill="#fef3c7" transform="rotate(-25 -40 -140)"/>
    <ellipse cx="0" cy="-150" rx="7" ry="16" fill="#fef3c7"/>
    <ellipse cx="35" cy="-135" rx="6" ry="14" fill="#fef3c7" transform="rotate(25 35 -135)"/>
    <!-- Vase Silhouette -->
    <path d="M-22,-85 C-18,-70 -30,-40 -50,-10 C-65,20 -60,60 -45,85 C-30,95 30,95 45,85 C60,60 65,20 50,-10 C30,-40 18,-70 22,-85 Z" fill="url(#vaseGlaze)"/>
    <!-- Rim opening -->
    <ellipse cx="0" cy="-85" rx="22" ry="6" fill="#1b240f" stroke="#607d2f" stroke-width="2"/>
    <!-- Glaze highlight -->
    <path d="M-30,-5 C-42,15 -35,55 -25,75" stroke="#ffffff" stroke-width="3" fill="none" opacity="0.35" stroke-linecap="round"/>
    <ellipse cx="0" cy="88" rx="42" ry="6" fill="#1e293b" opacity="0.15"/>
  </g>
  <rect x="110" y="260" width="180" height="26" rx="13" fill="#4e6328"/>
  <text x="200" y="277" fill="#ffffff" font-family="Arial, sans-serif" font-size="11" font-weight="bold" text-anchor="middle">POTOHAR GLAZED CERAMIC</text>
</svg>`,

  // 8. Traditional Geometric Floor Rug
  'floor-rug.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
  <defs>
    <linearGradient id="bgRug" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fafaf9"/>
      <stop offset="100%" stop-color="#e7e5e4"/>
    </linearGradient>
    <filter id="rugShadow">
      <feDropShadow dx="3" dy="6" stdDeviation="6" flood-opacity="0.2"/>
    </filter>
  </defs>
  <rect width="400" height="300" fill="url(#bgRug)"/>
  <!-- Carpet Base -->
  <g filter="url(#rugShadow)" transform="translate(60, 45)">
    <!-- Fringes -->
    <line x1="-10" y1="0" x2="-1" y2="0" stroke="#f5f5f4" stroke-width="190" stroke-dasharray="3 3"/>
    <line x1="281" y1="0" x2="290" y2="0" stroke="#f5f5f4" stroke-width="190" stroke-dasharray="3 3"/>
    <!-- Main Rug Rectangle -->
    <rect x="0" y="0" width="280" height="190" rx="6" fill="#78350f"/>
    <!-- Outer Border -->
    <rect x="10" y="10" width="260" height="170" fill="#4e6328" stroke="#d97706" stroke-width="2"/>
    <rect x="22" y="22" width="236" height="146" fill="#991b1b" stroke="#fef08a" stroke-width="1.5"/>
    <!-- Inner Medallions / Diamond Motifs -->
    <g fill="#fef08a" stroke="#78350f" stroke-width="1.5">
      <!-- Left Diamond -->
      <polygon points="70,95 90,65 110,95 90,125"/>
      <!-- Center Diamond -->
      <polygon points="120,95 140,55 160,95 140,135" fill="#4e6328" stroke="#fef08a" stroke-width="2"/>
      <!-- Right Diamond -->
      <polygon points="170,95 190,65 210,95 190,125"/>
    </g>
    <!-- Micro Geometric Corner Accents -->
    <polygon points="30,30 45,30 30,45" fill="#f59e0b"/>
    <polygon points="250,30 235,30 250,45" fill="#f59e0b"/>
    <polygon points="30,160 45,160 30,145" fill="#f59e0b"/>
    <polygon points="250,160 235,160 250,145" fill="#f59e0b"/>
  </g>
  <rect x="110" y="260" width="180" height="26" rx="13" fill="#4e6328"/>
  <text x="200" y="277" fill="#ffffff" font-family="Arial, sans-serif" font-size="11" font-weight="bold" text-anchor="middle">HANDWOVEN ETHNIC RUG</text>
</svg>`,

  // 9. 360 Revolving Spice Rack
  'spice-rack.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
  <defs>
    <linearGradient id="bgSpice" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f8fafc"/>
      <stop offset="100%" stop-color="#e2e8f0"/>
    </linearGradient>
    <linearGradient id="steelPillar" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#94a3b8"/>
      <stop offset="50%" stop-color="#f8fafc"/>
      <stop offset="100%" stop-color="#64748b"/>
    </linearGradient>
    <filter id="spiceShadow">
      <feDropShadow dx="0" dy="6" stdDeviation="6" flood-opacity="0.2"/>
    </filter>
  </defs>
  <rect width="400" height="300" fill="url(#bgSpice)"/>
  <g filter="url(#spiceShadow)" transform="translate(200, 135)">
    <!-- Base Plate -->
    <ellipse cx="0" cy="85" rx="90" ry="16" fill="url(#steelPillar)"/>
    <ellipse cx="0" cy="83" rx="85" ry="13" fill="#334155"/>
    <!-- Center Post -->
    <rect x="-14" y="-80" width="28" height="165" fill="url(#steelPillar)"/>
    <!-- Top Cap Handle -->
    <ellipse cx="0" cy="-80" rx="35" ry="8" fill="url(#steelPillar)"/>
    <circle cx="0" cy="-92" r="10" fill="url(#steelPillar)"/>

    <!-- Spice Jars Level 1 (Top) -->
    <!-- Left Jar -->
    <g transform="translate(-65, -55)">
      <rect x="0" y="0" width="34" height="42" rx="4" fill="#ffffff" opacity="0.85" stroke="#94a3b8"/>
      <rect x="2" y="10" width="30" height="30" fill="#dc2626" opacity="0.8"/> <!-- Chili Powder -->
      <rect x="3" y="-6" width="28" height="8" rx="2" fill="#1e293b"/>
    </g>
    <!-- Right Jar -->
    <g transform="translate(30, -55)">
      <rect x="0" y="0" width="34" height="42" rx="4" fill="#ffffff" opacity="0.85" stroke="#94a3b8"/>
      <rect x="2" y="10" width="30" height="30" fill="#eab308" opacity="0.8"/> <!-- Turmeric / Haldi -->
      <rect x="3" y="-6" width="28" height="8" rx="2" fill="#1e293b"/>
    </g>

    <!-- Spice Jars Level 2 (Bottom) -->
    <!-- Far Left Jar -->
    <g transform="translate(-75, 15)">
      <rect x="0" y="0" width="34" height="42" rx="4" fill="#ffffff" opacity="0.85" stroke="#94a3b8"/>
      <rect x="2" y="10" width="30" height="30" fill="#15803d" opacity="0.8"/> <!-- Dhaniya / Herbs -->
      <rect x="3" y="-6" width="28" height="8" rx="2" fill="#1e293b"/>
    </g>
    <!-- Center Left Jar -->
    <g transform="translate(-20, 25)">
      <rect x="0" y="0" width="34" height="42" rx="4" fill="#ffffff" opacity="0.85" stroke="#94a3b8"/>
      <rect x="2" y="10" width="30" height="30" fill="#78350f" opacity="0.8"/> <!-- Zeera / Cumin -->
      <rect x="3" y="-6" width="28" height="8" rx="2" fill="#1e293b"/>
    </g>
    <!-- Far Right Jar -->
    <g transform="translate(40, 15)">
      <rect x="0" y="0" width="34" height="42" rx="4" fill="#ffffff" opacity="0.85" stroke="#94a3b8"/>
      <rect x="2" y="10" width="30" height="30" fill="#0f172a" opacity="0.8"/> <!-- Black Pepper -->
      <rect x="3" y="-6" width="28" height="8" rx="2" fill="#1e293b"/>
    </g>
  </g>
  <rect x="115" y="260" width="170" height="26" rx="13" fill="#4e6328"/>
  <text x="200" y="277" fill="#ffffff" font-family="Arial, sans-serif" font-size="11" font-weight="bold" text-anchor="middle">360° REVOLVING 16 JARS</text>
</svg>`,

  // 10. Granite Non-Stick Frying Pan
  'frying-pan.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
  <defs>
    <linearGradient id="bgPan" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f8fafc"/>
      <stop offset="100%" stop-color="#e2e8f0"/>
    </linearGradient>
    <radialGradient id="graniteSurface" cx="45%" cy="45%" r="55%">
      <stop offset="0%" stop-color="#475569"/>
      <stop offset="70%" stop-color="#334155"/>
      <stop offset="100%" stop-color="#1e293b"/>
    </radialGradient>
    <linearGradient id="woodHandle" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#b45309"/>
      <stop offset="50%" stop-color="#d97706"/>
      <stop offset="100%" stop-color="#78350f"/>
    </linearGradient>
    <filter id="panShadow">
      <feDropShadow dx="3" dy="8" stdDeviation="7" flood-opacity="0.3"/>
    </filter>
  </defs>
  <rect width="400" height="300" fill="url(#bgPan)"/>
  <g filter="url(#panShadow)" transform="translate(160, 135)">
    <!-- Wooden Handle -->
    <path d="M75,20 L180,65 C185,67 185,78 178,82 L165,88 C160,90 152,88 148,85 L65,40 Z" fill="url(#woodHandle)"/>
    <circle cx="170" cy="78" r="4" fill="#334155"/> <!-- Hanging Hole -->
    <!-- Pan Rim Rim and Base -->
    <ellipse cx="-20" cy="0" rx="95" ry="75" fill="#0f172a"/>
    <ellipse cx="-20" cy="-3" rx="90" ry="70" fill="url(#graniteSurface)" stroke="#64748b" stroke-width="2"/>
    <!-- Speckles (Granite Texture) -->
    <g fill="#e2e8f0" opacity="0.6">
      <circle cx="-50" cy="-20" r="1.5"/><circle cx="-10" cy="-40" r="1.5"/><circle cx="20" cy="-10" r="1.5"/>
      <circle cx="-40" cy="15" r="1.5"/><circle cx="0" cy="25" r="1.5"/><circle cx="35" cy="10" r="1.5"/>
      <circle cx="-25" cy="-5" r="2"/><circle cx="10" cy="-25" r="1.5"/>
    </g>
    <!-- Cooking Oil Sheen / Egg Illustration -->
    <ellipse cx="-20" cy="0" rx="30" ry="20" fill="#ffffff" opacity="0.9"/>
    <circle cx="-18" cy="-2" r="10" fill="#f59e0b"/>
  </g>
  <rect x="110" y="260" width="180" height="26" rx="13" fill="#4e6328"/>
  <text x="200" y="277" fill="#ffffff" font-family="Arial, sans-serif" font-size="11" font-weight="bold" text-anchor="middle">28CM GRANITE NON-STICK</text>
</svg>`,

  // 11. Vacuum Thermal Flask
  'thermal-flask.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
  <defs>
    <linearGradient id="bgFlask" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f0fdf4"/>
      <stop offset="100%" stop-color="#dcfce7"/>
    </linearGradient>
    <linearGradient id="flaskSteel" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#94a3b8"/>
      <stop offset="25%" stop-color="#f8fafc"/>
      <stop offset="70%" stop-color="#e2e8f0"/>
      <stop offset="100%" stop-color="#64748b"/>
    </linearGradient>
    <filter id="flaskShadow">
      <feDropShadow dx="3" dy="7" stdDeviation="6" flood-opacity="0.2"/>
    </filter>
  </defs>
  <rect width="400" height="300" fill="url(#bgFlask)"/>
  <g filter="url(#flaskShadow)" transform="translate(155, 30)">
    <!-- Flask Cap / Cup -->
    <rect x="22" y="0" width="46" height="38" rx="6" fill="#1e293b"/>
    <rect x="25" y="4" width="40" height="8" rx="2" fill="#4e6328"/>
    <!-- Pouring Spout Ring -->
    <rect x="18" y="38" width="54" height="12" rx="3" fill="#475569"/>
    <!-- Flask Main Cylinder -->
    <rect x="10" y="50" width="70" height="170" rx="16" fill="url(#flaskSteel)"/>
    <!-- Olive Matte Grip Sleeve -->
    <rect x="10" y="85" width="70" height="85" fill="#4e6328"/>
    <text x="45" y="125" fill="#ffffff" font-family="Arial, sans-serif" font-size="9" font-weight="900" text-anchor="middle" letter-spacing="1">THERMAL</text>
    <text x="45" y="140" fill="#fef08a" font-family="Arial, sans-serif" font-size="8" font-weight="bold" text-anchor="middle">1.2L VACUUM</text>
    <!-- Handle -->
    <path d="M80,75 C105,85 105,160 80,175" fill="none" stroke="#1e293b" stroke-width="10" stroke-linecap="round"/>
    <path d="M80,75 C105,85 105,160 80,175" fill="none" stroke="#4e6328" stroke-width="4" stroke-linecap="round"/>
  </g>
  <!-- Hot Chai Steam Icon -->
  <path d="M125,55 Q120,40 125,25 Q130,10 125,0" stroke="#94a3b8" stroke-width="2" fill="none" stroke-linecap="round"/>
  <path d="M135,50 Q130,35 135,20 Q140,5 135,-5" stroke="#94a3b8" stroke-width="2" fill="none" stroke-linecap="round"/>
  <rect x="110" y="260" width="180" height="26" rx="13" fill="#4e6328"/>
  <text x="200" y="277" fill="#ffffff" font-family="Arial, sans-serif" font-size="11" font-weight="bold" text-anchor="middle">18H HOT / 24H COLD CHILL</text>
</svg>`,

  // 12. All-in-One Glam Makeup Kit
  'makeup-kit.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
  <defs>
    <linearGradient id="bgMakeup" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fff1f2"/>
      <stop offset="100%" stop-color="#ffe4e6"/>
    </linearGradient>
    <linearGradient id="paletteCase" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#18181b"/>
      <stop offset="100%" stop-color="#27272a"/>
    </linearGradient>
    <filter id="makeupShadow">
      <feDropShadow dx="2" dy="8" stdDeviation="8" flood-opacity="0.25"/>
    </filter>
  </defs>
  <rect width="400" height="300" fill="url(#bgMakeup)"/>
  <!-- Palette Open Box -->
  <g filter="url(#makeupShadow)" transform="translate(70, 40)">
    <!-- Top Lid with Mirror -->
    <path d="M0,0 L260,0 L245,65 L15,65 Z" fill="#27272a"/>
    <path d="M25,8 L235,8 L225,55 L35,55 Z" fill="#e2e8f0" stroke="#94a3b8"/> <!-- Mirror -->
    <text x="130" y="36" fill="#64748b" font-family="sans-serif" font-size="9" font-weight="bold" text-anchor="middle">GLAM PALETTE MIRROR</text>

    <!-- Base Tray of Eyeshadow Pots -->
    <rect x="0" y="65" width="260" height="135" rx="8" fill="url(#paletteCase)"/>

    <!-- Row 1 of Pots -->
    <circle cx="35" cy="92" r="14" fill="#fb7185"/>
    <circle cx="73" cy="92" r="14" fill="#f43f5e"/>
    <circle cx="111" cy="92" r="14" fill="#fda4af"/>
    <circle cx="149" cy="92" r="14" fill="#e11d48"/>
    <circle cx="187" cy="92" r="14" fill="#f59e0b"/> <!-- Gold Shimmer -->
    <circle cx="225" cy="92" r="14" fill="#d97706"/> <!-- Bronze -->

    <!-- Row 2 of Pots -->
    <circle cx="35" cy="130" r="14" fill="#a855f7"/> <!-- Purple -->
    <circle cx="73" cy="130" r="14" fill="#ec4899"/> <!-- Fuchsia -->
    <circle cx="111" cy="130" r="14" fill="#8b5cf6"/> <!-- Violet -->
    <circle cx="149" cy="130" r="14" fill="#78350f"/> <!-- Warm Espresso -->
    <circle cx="187" cy="130" r="14" fill="#4e6328"/> <!-- Olive Green Glam -->
    <circle cx="225" cy="130" r="14" fill="#1e293b"/> <!-- Smokey Black -->

    <!-- Dual Contour Pans at Bottom -->
    <rect x="25" y="156" width="95" height="30" rx="6" fill="#fde047" stroke="#ca8a04" stroke-width="1.5"/> <!-- Highlighter -->
    <text x="72" y="175" fill="#713f12" font-family="sans-serif" font-size="8" font-weight="bold" text-anchor="middle">HIGHLIGHTER</text>
    <rect x="140" y="156" width="95" height="30" rx="6" fill="#b45309" stroke="#78350f" stroke-width="1.5"/> <!-- Bronzer -->
    <text x="187" y="175" fill="#fef3c7" font-family="sans-serif" font-size="8" font-weight="bold" text-anchor="middle">CONTOUR</text>
  </g>
  <rect x="115" y="260" width="170" height="26" rx="13" fill="#4e6328"/>
  <text x="200" y="277" fill="#ffffff" font-family="Arial, sans-serif" font-size="11" font-weight="bold" text-anchor="middle">ALL-IN-ONE 54 COLOR KIT</text>
</svg>`,

  // 13. Liquid Lipstick Set
  'lipstick-set.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
  <defs>
    <linearGradient id="bgLip" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fff5f5"/>
      <stop offset="100%" stop-color="#fed7aa"/>
    </linearGradient>
    <filter id="lipShadow">
      <feDropShadow dx="2" dy="6" stdDeviation="5" flood-opacity="0.2"/>
    </filter>
  </defs>
  <rect width="400" height="300" fill="url(#bgLip)"/>
  <g filter="url(#lipShadow)" transform="translate(75, 45)">
    <!-- 4 Standing Lipsticks with Different Iconic Colors -->
    <!-- Lipstick 1: Nude Peach -->
    <g transform="translate(0, 0)">
      <rect x="0" y="0" width="40" height="60" rx="4" fill="#0f172a"/>
      <rect x="15" y="10" width="10" height="40" rx="2" fill="#d97706"/>
      <rect x="2" y="60" width="36" height="110" rx="4" fill="#ffffff" opacity="0.4" stroke="#94a3b8"/>
      <rect x="5" y="70" width="30" height="95" rx="3" fill="#f97316"/>
    </g>
    <!-- Lipstick 2: Classic Red Velvet -->
    <g transform="translate(65, 0)">
      <rect x="0" y="0" width="40" height="60" rx="4" fill="#0f172a"/>
      <rect x="15" y="10" width="10" height="40" rx="2" fill="#d97706"/>
      <rect x="2" y="60" width="36" height="110" rx="4" fill="#ffffff" opacity="0.4" stroke="#94a3b8"/>
      <rect x="5" y="70" width="30" height="95" rx="3" fill="#dc2626"/>
    </g>
    <!-- Lipstick 3: Berry Rose -->
    <g transform="translate(130, 0)">
      <rect x="0" y="0" width="40" height="60" rx="4" fill="#0f172a"/>
      <rect x="15" y="10" width="10" height="40" rx="2" fill="#d97706"/>
      <rect x="2" y="60" width="36" height="110" rx="4" fill="#ffffff" opacity="0.4" stroke="#94a3b8"/>
      <rect x="5" y="70" width="30" height="95" rx="3" fill="#be185d"/>
    </g>
    <!-- Lipstick 4: Deep Plum / Wine -->
    <g transform="translate(195, 0)">
      <rect x="0" y="0" width="40" height="60" rx="4" fill="#0f172a"/>
      <rect x="15" y="10" width="10" height="40" rx="2" fill="#d97706"/>
      <rect x="2" y="60" width="36" height="110" rx="4" fill="#ffffff" opacity="0.4" stroke="#94a3b8"/>
      <rect x="5" y="70" width="30" height="95" rx="3" fill="#881337"/>
    </g>
  </g>
  <!-- Swatch Streaks -->
  <path d="M80,235 Q130,225 180,235" stroke="#f97316" stroke-width="6" fill="none" stroke-linecap="round"/>
  <path d="M140,245 Q190,235 240,245" stroke="#dc2626" stroke-width="6" fill="none" stroke-linecap="round"/>
  <path d="M200,235 Q250,225 300,235" stroke="#be185d" stroke-width="6" fill="none" stroke-linecap="round"/>
  <rect x="110" y="260" width="180" height="26" rx="13" fill="#4e6328"/>
  <text x="200" y="277" fill="#ffffff" font-family="Arial, sans-serif" font-size="11" font-weight="bold" text-anchor="middle">VELVET MATTE 6-PIECE SET</text>
</svg>`,

  // 14. Organic Face Wash
  'face-wash.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
  <defs>
    <linearGradient id="bgWash" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#ecfdf5"/>
      <stop offset="100%" stop-color="#d1fae5"/>
    </linearGradient>
    <linearGradient id="tubeBody" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#15803d"/>
      <stop offset="40%" stop-color="#22c55e"/>
      <stop offset="80%" stop-color="#86efac"/>
      <stop offset="100%" stop-color="#16a34a"/>
    </linearGradient>
    <filter id="washShadow">
      <feDropShadow dx="2" dy="7" stdDeviation="6" flood-opacity="0.2"/>
    </filter>
  </defs>
  <rect width="400" height="300" fill="url(#bgWash)"/>
  <g filter="url(#washShadow)" transform="translate(150, 30)">
    <!-- Flip Cap (Bottom standing tube) -->
    <rect x="25" y="185" width="50" height="24" rx="4" fill="#ffffff" stroke="#94a3b8"/>
    <!-- Squeezable Tube Body -->
    <path d="M10,20 C15,90 20,150 25,185 L75,185 C80,150 85,90 90,20 Z" fill="url(#tubeBody)"/>
    <!-- Sealed Crimp at Top -->
    <rect x="8" y="10" width="84" height="12" rx="2" fill="#14532d" stroke="#166534"/>
    <line x1="8" y1="16" x2="92" y2="16" stroke="#86efac" stroke-width="1.5" stroke-dasharray="2 2"/>
    <!-- Label Details -->
    <rect x="22" y="60" width="56" height="85" rx="6" fill="#ffffff" opacity="0.9"/>
    <!-- Aloe Leaf Icon -->
    <path d="M50,70 C40,85 45,95 50,105 C55,95 60,85 50,70 Z" fill="#16a34a"/>
    <text x="50" y="118" fill="#14532d" font-family="sans-serif" font-size="8" font-weight="900" text-anchor="middle">ALOE VERA</text>
    <text x="50" y="128" fill="#047857" font-family="sans-serif" font-size="7" font-weight="bold" text-anchor="middle">& TEA TREE</text>
    <text x="50" y="139" fill="#64748b" font-family="sans-serif" font-size="6" text-anchor="middle">150ml FOAM</text>
  </g>
  <!-- Splash Droplets -->
  <circle cx="115" cy="140" r="8" fill="#38bdf8" opacity="0.4"/>
  <circle cx="280" cy="120" r="12" fill="#38bdf8" opacity="0.3"/>
  <circle cx="265" cy="170" r="6" fill="#38bdf8" opacity="0.5"/>
  <rect x="110" y="260" width="180" height="26" rx="13" fill="#4e6328"/>
  <text x="200" y="277" fill="#ffffff" font-family="Arial, sans-serif" font-size="11" font-weight="bold" text-anchor="middle">ORGANIC HERBAL FACE WASH</text>
</svg>`,

  // 15. Glass Baby Feeding Bottle
  'baby-feeder.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
  <defs>
    <linearGradient id="bgFeeder" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f0f9ff"/>
      <stop offset="100%" stop-color="#e0f2fe"/>
    </linearGradient>
    <linearGradient id="glassBottle" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="30%" stop-color="#e0f2fe"/>
      <stop offset="70%" stop-color="#ffffff"/>
      <stop offset="100%" stop-color="#bae6fd"/>
    </linearGradient>
    <filter id="feederShadow">
      <feDropShadow dx="2" dy="7" stdDeviation="6" flood-opacity="0.2"/>
    </filter>
  </defs>
  <rect width="400" height="300" fill="url(#bgFeeder)"/>
  <g filter="url(#feederShadow)" transform="translate(155, 30)">
    <!-- Silicone Nipple Tip -->
    <path d="M35,25 C35,5 45,0 45,0 C45,0 55,5 55,25 Z" fill="#fed7aa" opacity="0.9"/>
    <!-- Screw Collar Cap -->
    <rect x="22" y="25" width="46" height="18" rx="4" fill="#38bdf8"/>
    <!-- Borosilicate Glass Bottle Body -->
    <rect x="12" y="43" width="66" height="165" rx="14" fill="url(#glassBottle)" stroke="#7dd3fc" stroke-width="1.5"/>
    <!-- Milk Level Inside -->
    <path d="M14,105 L76,105 L76,195 C76,202 70,206 63,206 L27,206 C20,206 14,202 14,195 Z" fill="#ffffff" opacity="0.85"/>
    <!-- Measurement Scale Lines (ml) -->
    <g stroke="#0284c7" stroke-width="1.5">
      <line x1="20" y1="70" x2="30" y2="70"/><text x="35" y="73" fill="#0284c7" font-size="7" font-family="sans-serif">240</text>
      <line x1="20" y1="95" x2="28" y2="95"/>
      <line x1="20" y1="120" x2="30" y2="120"/><text x="35" y="123" fill="#0284c7" font-size="7" font-family="sans-serif">160</text>
      <line x1="20" y1="145" x2="28" y2="145"/>
      <line x1="20" y1="170" x2="30" y2="170"/><text x="35" y="173" fill="#0284c7" font-size="7" font-family="sans-serif">80</text>
    </g>
    <!-- Glass Highlight -->
    <line x1="68" y1="55" x2="68" y2="190" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.8"/>
  </g>
  <!-- Anti-colic badge -->
  <rect x="110" y="260" width="180" height="26" rx="13" fill="#4e6328"/>
  <text x="200" y="277" fill="#ffffff" font-family="Arial, sans-serif" font-size="11" font-weight="bold" text-anchor="middle">BPA-FREE ANTI-COLIC GLASS</text>
</svg>`,

  // 16. Silicone Fruit Teether & Pacifier
  'baby-pacifier.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
  <defs>
    <linearGradient id="bgPacifier" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fdf4ff"/>
      <stop offset="100%" stop-color="#fae8ff"/>
    </linearGradient>
    <radialGradient id="teetherGlow" cx="40%" cy="40%" r="60%">
      <stop offset="0%" stop-color="#fbcfe8"/>
      <stop offset="60%" stop-color="#ec4899"/>
      <stop offset="100%" stop-color="#db2777"/>
    </radialGradient>
    <filter id="paciShadow">
      <feDropShadow dx="2" dy="6" stdDeviation="6" flood-opacity="0.2"/>
    </filter>
  </defs>
  <rect width="400" height="300" fill="url(#bgPacifier)"/>
  <g filter="url(#paciShadow)" transform="translate(200, 135)">
    <!-- Shield / Base plate -->
    <ellipse cx="0" cy="0" rx="65" ry="42" fill="#38bdf8" stroke="#0284c7" stroke-width="2"/>
    <circle cx="-35" cy="0" r="8" fill="#ffffff"/> <!-- Breathing Vent 1 -->
    <circle cx="35" cy="0" r="8" fill="#ffffff"/> <!-- Breathing Vent 2 -->
    <!-- Teether Silicone Nipple Bulge with Perforations -->
    <path d="M-22,-35 C-22,-75 22,-75 22,-35 Z" fill="#fef08a" opacity="0.9" stroke="#f59e0b" stroke-width="1.5"/>
    <circle cx="0" cy="-55" r="3" fill="#d97706"/>
    <circle cx="-10" cy="-45" r="2.5" fill="#d97706"/>
    <circle cx="10" cy="-45" r="2.5" fill="#d97706"/>
    <!-- Easy-Hold Circular Ring Handle -->
    <circle cx="0" cy="45" r="32" fill="none" stroke="#f472b6" stroke-width="12"/>
    <!-- Center Button -->
    <circle cx="0" cy="0" r="22" fill="#ffffff"/>
    <circle cx="0" cy="0" r="16" fill="url(#teetherGlow)"/>
    <text x="0" y="5" fill="#ffffff" font-family="sans-serif" font-size="14" font-weight="bold" text-anchor="middle">👶</text>
  </g>
  <rect x="110" y="260" width="180" height="26" rx="13" fill="#4e6328"/>
  <text x="200" y="277" fill="#ffffff" font-family="Arial, sans-serif" font-size="11" font-weight="bold" text-anchor="middle">FOOD-GRADE SILICONE TEETHER</text>
</svg>`,

  // 17. Hypoallergenic Baby Wet Wipes
  'baby-wipes.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="100%" height="100%">
  <defs>
    <linearGradient id="bgWipes" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#f0fdf4"/>
      <stop offset="100%" stop-color="#dcfce7"/>
    </linearGradient>
    <linearGradient id="packGradient" x1="0%" y1="0%" x2="100%" y2="70%">
      <stop offset="0%" stop-color="#ffffff"/>
      <stop offset="50%" stop-color="#e0e7ff"/>
      <stop offset="100%" stop-color="#c7d2fe"/>
    </linearGradient>
    <filter id="wipesShadow">
      <feDropShadow dx="3" dy="8" stdDeviation="7" flood-opacity="0.2"/>
    </filter>
  </defs>
  <rect width="400" height="300" fill="url(#bgWipes)"/>
  <g filter="url(#wipesShadow)" transform="translate(85, 60)">
    <!-- Rectangular Soft Plastic Wipe Pack -->
    <rect x="0" y="15" width="230" height="145" rx="20" fill="url(#packGradient)" stroke="#818cf8" stroke-width="1.5"/>
    <!-- Pillow creasing on edges -->
    <path d="M0,35 Q30,85 0,140" stroke="#a5b4fc" stroke-width="2" fill="none"/>
    <path d="M230,35 Q200,85 230,140" stroke="#a5b4fc" stroke-width="2" fill="none"/>

    <!-- Plastic Pop-up Lid (Flipped Open) -->
    <ellipse cx="115" cy="85" rx="50" ry="30" fill="#38bdf8" stroke="#0284c7" stroke-width="2"/>
    <ellipse cx="115" cy="85" rx="38" ry="20" fill="#ffffff"/>

    <!-- Pull-out embossed wipe sheet popping up -->
    <path d="M95,85 C90,40 120,30 135,15 C140,45 140,75 135,85 Z" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
    <ellipse cx="115" cy="45" rx="4" ry="10" fill="#f1f5f9" opacity="0.8"/>

    <!-- Pack Branding / Features -->
    <text x="115" y="130" fill="#312e81" font-family="sans-serif" font-size="10" font-weight="900" text-anchor="middle">PURE WATER 99.9%</text>
    <text x="115" y="145" fill="#4338ca" font-family="sans-serif" font-size="8" font-weight="bold" text-anchor="middle">80 WIPES • 0% ALCOHOL</text>
  </g>
  <rect x="110" y="260" width="180" height="26" rx="13" fill="#4e6328"/>
  <text x="200" y="277" fill="#ffffff" font-family="Arial, sans-serif" font-size="11" font-weight="bold" text-anchor="middle">ORGANIC COTTON 3-PACK</text>
</svg>`
};

console.log('Generating 17 product SVG files...');
for (const [filename, content] of Object.entries(svgs)) {
  const filePath = path.join(targetDir, filename);
  fs.writeFileSync(filePath, content.trim(), 'utf8');
  console.log(`Saved: ${filename}`);
}
console.log('All 17 product SVGs generated successfully!');
