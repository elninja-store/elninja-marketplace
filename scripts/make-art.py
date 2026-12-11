#!/usr/bin/env python3
"""Generates the demo product art (SVG) used by the seed data."""
import os, math

OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'img', 'p')
W = 1000
BG1, BG2 = '#16233d', '#080d17'
INK = '#e8eef8'
LINE = '#8fa8c8'
CY = '#05eaff'

def wrap(inner, glow=(500, 470, 320)):
    gx, gy, gr = glow
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {W}" width="{W}" height="{W}" role="img">
<defs>
  <radialGradient id="bg" cx="50%" cy="42%" r="78%">
    <stop offset="0" stop-color="{BG1}"/><stop offset="1" stop-color="{BG2}"/>
  </radialGradient>
  <radialGradient id="glow" cx="50%" cy="50%" r="50%">
    <stop offset="0" stop-color="{CY}" stop-opacity="0.16"/>
    <stop offset="0.55" stop-color="{CY}" stop-opacity="0.05"/>
    <stop offset="1" stop-color="{CY}" stop-opacity="0"/>
  </radialGradient>
  <pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse">
    <path d="M50 0H0V50" fill="none" stroke="#ffffff" stroke-opacity="0.035" stroke-width="1"/>
  </pattern>
</defs>
<rect width="{W}" height="{W}" fill="url(#bg)"/>
<rect width="{W}" height="{W}" fill="url(#grid)"/>
<circle cx="{gx}" cy="{gy}" r="{gr}" fill="url(#glow)"/>
<g fill="none" stroke="{INK}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" opacity="0.96">
{inner}
</g>
</svg>'''

def acc(s):  # cyan accent stroke
    return f'<g fill="none" stroke="{CY}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">{s}</g>'

def soft(s, op=0.10):  # subtle fill
    return f'<g fill="{INK}" fill-opacity="{op}" stroke="none">{s}</g>'

art = {}

# 1. headphones
art['headphones'] = wrap(
    '<path d="M290 560V430a210 210 0 0 1 420 0v130"/>'
    '<rect x="228" y="520" width="118" height="230" rx="58" fill="#16243c"/>'
    '<rect x="654" y="520" width="118" height="230" rx="58" fill="#16243c"/>'
    '<path d="M287 610h-8M713 610h8"/>' +
    soft('<rect x="252" y="548" width="70" height="174" rx="35"/><rect x="678" y="548" width="70" height="174" rx="35"/>') +
    acc('<path d="M330 470a170 170 0 0 1 340 0" stroke-opacity="0.9"/>')
)

# 2. smartwatch
art['watch'] = wrap(
    '<rect x="360" y="330" width="280" height="340" rx="86" fill="#16243c"/>'
    '<rect x="418" y="388" width="164" height="224" rx="40" stroke="none" fill="#0b1424"/>'
    '<path d="M420 330v-86a28 28 0 0 1 28-28h104a28 28 0 0 1 28 28v86"/>'
    '<path d="M420 670v86a28 28 0 0 0 28 28h104a28 28 0 0 0 28-28v-86"/>'
    '<path d="M640 470h22"/>' +
    acc('<path d="M470 470h20l18 46 22-92 20 78 16-32h30"/>')
)

# 3. speaker
art['speaker'] = wrap(
    '<rect x="330" y="250" width="340" height="500" rx="140" fill="#16243c"/>'
    '<circle cx="500" cy="420" r="96"/>'
    '<circle cx="500" cy="420" r="46" stroke="none" fill="#0b1424"/>'
    + ''.join(f'<circle cx="{410 + c*45}" cy="{600 + r*38}" r="7" stroke="none" fill="{LINE}" fill-opacity="0.55"/>' for r in range(3) for c in range(5)) +
    acc('<path d="M500 590v70"/><path d="M440 620h120"/>')
)

# 4. keyboard
art['keyboard'] = wrap(
    '<rect x="170" y="380" width="660" height="270" rx="34" fill="#16243c"/>'
    + ''.join(f'<rect x="{206 + c*44}" y="{416 + r*52}" width="34" height="40" rx="8" stroke="{LINE}" stroke-width="6" fill="#0b1424"/>'
              for r in range(3) for c in range(13))
    + f'<rect x="206" y="572" width="200" height="40" rx="8" stroke="{LINE}" stroke-width="6" fill="#0b1424"/>'
      f'<rect x="424" y="572" width="300" height="40" rx="8" stroke="{LINE}" stroke-width="6" fill="#0b1424"/>'
    + acc('<rect x="206" y="416" width="34" height="40" rx="8" fill="#05eaff" fill-opacity="0.18"/>')
)

# 5. lamp
art['lamp'] = wrap(
    '<path d="M330 250h280l96 200H234z" fill="#16243c"/>'
    '<path d="M500 450v270"/>'
    '<path d="M392 760h216a24 24 0 0 1 0 48H392a24 24 0 0 1 0-48z" fill="#16243c"/>' +
    acc('<path d="M300 500h400" stroke-opacity="0.55" stroke-dasharray="14 22"/>')
)

# 6. mug
art['mug'] = wrap(
    '<path d="M330 350h300v290a90 90 0 0 1-90 90H420a90 90 0 0 1-90-90z" fill="#16243c"/>'
    '<path d="M630 430h50a80 80 0 0 1 0 160h-50"/>' +
    acc('<path d="M410 250c0 30 26 30 26 60M490 250c0 30 26 30 26 60M570 250c0 30 26 30 26 60" stroke-opacity="0.75"/>')
)

# 7. cushion
art['cushion'] = wrap(
    '<path d="M250 300q250-60 500 0 60 250 0 400-250 60-500 0-60-200 0-400z" fill="#16243c"/>'
    '<path d="M290 340q210-40 420 0M290 660q210 40 420 0" stroke="{LINE}" stroke-opacity="0.5" stroke-width="6"/>' +
    acc('<circle cx="500" cy="500" r="14" fill="#05eaff" fill-opacity="0.25"/>')
)

# 8. plant
art['plant'] = wrap(
    '<path d="M380 560h240l-34 240a30 30 0 0 1-30 26H444a30 30 0 0 1-30-26z" fill="#16243c"/>'
    '<path d="M500 560V330"/>'
    '<path d="M500 430c-70-10-120-60-130-130 80-6 122 44 130 130z" fill="#16243c"/>'
    '<path d="M500 380c70-14 116-64 124-136-78-2-118 50-124 136z" fill="#16243c"/>' +
    acc('<path d="M380 560h240"/>')
)

# 9. bag
art['bag'] = wrap(
    '<path d="M250 420h500l40 320a30 30 0 0 1-30 34H240a30 30 0 0 1-30-34z" fill="#16243c"/>'
    '<path d="M360 420v-60a140 140 0 0 1 280 0v60"/>' +
    acc('<path d="M330 500h340" stroke-opacity="0.45"/>')
)

# 10. sunglasses
art['sunglasses'] = wrap(
    '<path d="M180 430h640"/>'
    '<path d="M190 420h270a20 20 0 0 1 20 20v40a120 120 0 0 1-240 0v-40a20 20 0 0 1 20-20z" fill="#16243c"/>'
    '<path d="M540 420h270a20 20 0 0 1 20 20v40a120 120 0 0 1-240 0v-40a20 20 0 0 1 20-20z" fill="#16243c"/>'
    '<path d="M460 450h80"/>' +
    acc('<path d="M240 480l60 60M600 480l60 60" stroke-opacity="0.5"/>')
)

# 11. backpack
art['backpack'] = wrap(
    '<path d="M320 420h360a70 70 0 0 1 70 70v260a50 50 0 0 1-50 50H300a50 50 0 0 1-50-50V490a70 70 0 0 1 70-70z" fill="#16243c"/>'
    '<path d="M400 420v-50a100 100 0 0 1 200 0v50"/>'
    '<path d="M250 560h500"/>'
    '<path d="M320 470v270M680 470v270" stroke-opacity="0.35"/>' +
    acc('<rect x="440" y="600" width="120" height="60" rx="16" stroke-opacity="0.8"/>')
)

# 12. perfume
art['perfume'] = wrap(
    '<rect x="380" y="380" width="240" height="330" rx="40" fill="#16243c"/>'
    '<rect x="440" y="270" width="120" height="120" rx="16"/>'
    '<rect x="466" y="210" width="68" height="66" rx="12" fill="#16243c"/>' +
    acc('<path d="M420 470h160" stroke-opacity="0.45"/><path d="M420 620h160" stroke-opacity="0.45"/>')
)

# 13. serum (dropper bottle)
art['serum'] = wrap(
    '<path d="M410 420h180v300a40 40 0 0 1-40 40H450a40 40 0 0 1-40-40z" fill="#16243c"/>'
    '<rect x="452" y="250" width="96" height="170" rx="26"/>'
    '<path d="M500 250v-40"/>' +
    acc('<path d="M500 470v90" stroke-dasharray="10 16"/>')
)

# 14. cream jar
art['cream'] = wrap(
    '<path d="M340 470h320v190a60 60 0 0 1-60 60H400a60 60 0 0 1-60-60z" fill="#16243c"/>'
    '<rect x="320" y="360" width="360" height="110" rx="30" fill="#16243c"/>' +
    acc('<path d="M420 550h160" stroke-opacity="0.45"/>')
)

os.makedirs(OUT, exist_ok=True)
for name, svg in art.items():
    with open(os.path.join(OUT, name + '.svg'), 'w', encoding='utf-8') as f:
        f.write(svg)
print('wrote', len(art), 'product images')
