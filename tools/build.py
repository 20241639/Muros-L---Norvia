#!/usr/bin/env python3
"""Gera a app NRV Muros L num único ficheiro HTML.

Saídas:
  dist/NRV_Muros_L.html  ficheiro único que funciona sem internet (jsPDF embutido)
  docs/index.html        cópia para publicar no GitHub Pages

Requer as dependências de npm (npm install) para embutir o jsPDF.
Sem node_modules, gera uma versão que carrega o jsPDF da CDN.

Copyright © NRV 2026 - 2027 · Dias DevSoft
"""
import base64, os, shutil, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
P = lambda *a: os.path.join(ROOT, *a)
b64 = lambda f: base64.b64encode(open(P(f), 'rb').read()).decode()
txt = lambda f: open(P(f), encoding='utf-8').read()

h = txt('src/app.html')
logo = b64('assets/nrv_mark.png')
rep = {
    '{{LOGO_HD_B64}}': b64('assets/nrv_mark512.png'),
    '{{GLYPH_HD_B64}}': b64('assets/nrv_mark_inv512.png'),
    '{{GLYPH}}': 'data:image/png;base64,' + b64('assets/nrv_glyph.png'),
    '{{LOGO}}': 'data:image/png;base64,' + logo,
    '{{LOGO_B64}}': logo,
    '{{FONT_R}}': b64('assets/fonts/LiberationSans-Regular.ttf'),
    '{{FONT_B}}': b64('assets/fonts/LiberationSans-Bold.ttf'),
    '{{CALC}}': txt('src/calc.js'),
    '{{REPORT}}': txt('src/report.js'),
    '{{MUN}}': txt('src/data/municipios.json'),
    '{{HELPIMG}}': txt('src/help/imgs.json'),
}
for k, v in rep.items():
    h = h.replace(k, v)

cdn1 = '<script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js"></script>'
cdn2 = '<script src="https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js"></script>'
lib1 = P('node_modules/jspdf/dist/jspdf.umd.min.js')
lib2 = P('node_modules/jspdf-autotable/dist/jspdf.plugin.autotable.min.js')
if os.path.exists(lib1) and os.path.exists(lib2):
    for f, tag in ((lib1, cdn1), (lib2, cdn2)):
        js = open(f, encoding='utf-8').read()
        assert '</script' not in js.lower()
        assert h.count(tag) == 1
        h = h.replace(tag, '<script>' + js + '</script>')
    offline = True
else:
    print('Aviso: node_modules em falta (corra "npm install"). O PDF vai carregar o jsPDF da internet.', file=sys.stderr)
    offline = False

base = ('html,body{margin:0}body{font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}'
        ':root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}')
i = h.index('</style>') + len('</style>')
out = ('<!doctype html>\n<html lang="pt-PT"><head><meta charset="utf-8">'
       '<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><style>' + base + '</style>\n'
       + h[:i] + '\n</head><body>\n' + h[i:] + '\n</body></html>\n')

os.makedirs(P('dist'), exist_ok=True)
os.makedirs(P('docs'), exist_ok=True)
open(P('dist/NRV_Muros_L.html'), 'w', encoding='utf-8').write(out)
shutil.copyfile(P('dist/NRV_Muros_L.html'), P('docs/index.html'))
print('dist/NRV_Muros_L.html', round(len(out.encode()) / 1e6, 2), 'MB', '(offline)' if offline else '(jsPDF da CDN)')
