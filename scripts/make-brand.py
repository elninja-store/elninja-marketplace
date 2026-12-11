#!/usr/bin/env python3
"""Trader logos (monogram tiles) and cover strips for the seed data."""
import os
ROOT = os.path.join(os.path.dirname(__file__), '..', 'public', 'img')

stores = [
    ('tech-ninja', 'ت'),
    ('beit-elherfa', 'ب'),
    ('style-code', 'س'),
    ('dar-el-otr', 'د'),
]

def logo(letter):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="400" height="400">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="#16233d"/><stop offset="1" stop-color="#0a1120"/></linearGradient></defs>
<rect width="400" height="400" rx="96" fill="url(#g)"/>
<circle cx="330" cy="80" r="120" fill="#05eaff" opacity="0.10"/>
<path d="M60 300h280" stroke="#05eaff" stroke-width="4" opacity="0.45"/>
<text x="200" y="252" text-anchor="middle" font-family="Noto Kufi Arabic, Tahoma, sans-serif"
 font-size="190" font-weight="700" fill="#e8eef8">{letter}</text>
</svg>'''

def cover():
    return '''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 420" width="1600" height="420">
<defs>
<linearGradient id="c" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="#12203a"/><stop offset="0.55" stop-color="#0c1526"/><stop offset="1" stop-color="#0a101c"/></linearGradient>
<pattern id="s" width="60" height="60" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
<path d="M0 0v60" stroke="#ffffff" stroke-opacity="0.04" stroke-width="14"/></pattern>
</defs>
<rect width="1600" height="420" fill="url(#c)"/>
<rect width="1600" height="420" fill="url(#s)"/>
<circle cx="1350" cy="60" r="260" fill="#05eaff" opacity="0.07"/>
</svg>'''

os.makedirs(os.path.join(ROOT, 't'), exist_ok=True)
os.makedirs(os.path.join(ROOT, 'c'), exist_ok=True)
for slug, letter in stores:
    open(os.path.join(ROOT, 't', slug + '.svg'), 'w', encoding='utf-8').write(logo(letter))
    open(os.path.join(ROOT, 'c', slug + '.svg'), 'w', encoding='utf-8').write(cover())
print('brand tiles written')
