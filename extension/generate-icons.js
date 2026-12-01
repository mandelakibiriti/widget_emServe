/**
 * generate-icons.js
 * Run with: node generate-icons.js
 * Generates placeholder SVG icons for the Chrome extension.
 * Replace with real branding icons before production deployment.
 */

const fs   = require('fs');
const path = require('path');

const iconsDir = path.join(__dirname, 'icons');
if (!fs.existsSync(iconsDir)) fs.mkdirSync(iconsDir);

const sizes = [16, 48, 128];

sizes.forEach(size => {
  const r      = size / 2;
  const cx     = r;
  const cy     = r;
  const shield = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <defs>
        <radialGradient id="g" cx="40%" cy="35%">
          <stop offset="0%" stop-color="#6366f1"/>
          <stop offset="100%" stop-color="#1e1b4b"/>
        </radialGradient>
      </defs>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#g)"/>
      <text
        x="${cx}" y="${cy + size * 0.13}"
        text-anchor="middle"
        font-family="sans-serif"
        font-weight="bold"
        font-size="${size * 0.38}px"
        fill="white">A</text>
    </svg>`.trim();

  // Write SVG (Chrome accepts SVG icons in manifest for dev)
  const svgPath = path.join(iconsDir, `icon${size}.svg`);
  fs.writeFileSync(svgPath, shield, 'utf8');
  console.log(`✓ Created ${svgPath}`);
});

console.log('\nNote: Rename .svg → .png references in manifest.json or convert to PNG for production.');
