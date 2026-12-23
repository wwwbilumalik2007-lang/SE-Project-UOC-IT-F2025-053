// Renames CartAura to Shopping Wopping. Run once from the SE Project folder: node rename_brand.js
const fs = require('fs');
const path = require('path');
const skip = ['node_modules', 'backups', 'uploads'];
let count = 0;
function walk(p) {
  if (!fs.existsSync(p)) return;
  if (fs.statSync(p).isDirectory()) {
    if (!skip.includes(path.basename(p))) fs.readdirSync(p).forEach(f => walk(path.join(p, f)));
    return;
  }
  if (!/\.(ejs|js|json|css|svg)$/.test(p) || p.endsWith('logo.svg')) return;
  const old = fs.readFileSync(p, 'utf8');
  const next = old.replace(/کارٹ اورا \(CartAura\)/g, 'شاپنگ ووپنگ (Shopping Wopping)')
    .replace(/کارٹ اورا/g, 'شاپنگ ووپنگ')
    .replace(/CARTAURA/g, 'SHOPPING WOPPING')
    .replace(/CartAura/g, 'Shopping Wopping');
  if (next !== old) { fs.writeFileSync(p, next); count++; console.log('Updated', p); }
}
['src', 'public', 'config', 'server.js'].forEach(f => walk(path.join(__dirname, f)));
fs.writeFileSync(path.join(__dirname, 'public/images/logo.svg'),
`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 54" width="250" height="54">
  <rect x="4" y="7" width="40" height="40" rx="10" fill="#0f766e"/>
  <text x="24" y="34" text-anchor="middle" font-family="Arial, sans-serif" font-size="19" font-weight="800" fill="#fff">SW</text>
  <text x="52" y="27" font-family="Arial, sans-serif" font-size="21" font-weight="800" fill="#1f2937">Shopping</text>
  <text x="52" y="47" font-family="Arial, sans-serif" font-size="21" font-weight="800" fill="#0f766e">Wopping</text>
</svg>
`);
console.log(`Done. ${count} files updated, plus the logo.`);
