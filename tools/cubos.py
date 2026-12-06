"""Gera a logo do Gambyte (cubo 2x2x2, cores normais) e a do Pro (o mesmo cubo, neon),
em SVG e nos PNGs/ICO do site.
Uso: python -I tools/cubos.py   (roda na raiz do projeto)"""
import re
from PIL import Image, ImageDraw, ImageFilter

# geometria do cubo (8 cubinhos), em coordenadas 0..64
TOPO = ['32.00,30.84 42.55,24.75 32.00,18.66 21.45,24.75', '19.44,23.59 29.99,17.50 19.44,11.41 8.90,17.50',
        '44.56,23.59 55.10,17.50 44.56,11.41 34.01,17.50', '32.00,16.34 42.55,10.25 32.00,4.16 21.45,10.25']
ESQ = ['31.00,32.58 20.45,26.49 20.45,38.67 31.00,44.76', '31.00,47.08 20.45,40.99 20.45,53.17 31.00,59.26',
       '18.44,25.33 7.89,19.24 7.89,31.42 18.44,37.51', '18.44,39.83 7.89,33.74 7.89,45.92 18.44,52.01']
DIR = ['33.00,32.58 43.55,26.49 43.55,38.67 33.00,44.76', '33.00,47.08 43.55,40.99 43.55,53.17 33.00,59.26',
       '45.56,25.33 56.11,19.24 56.11,31.42 45.56,37.51', '45.56,39.83 56.11,33.74 56.11,45.92 45.56,52.01']
NEON = {'topo': '#b4ffdf', 'esq': '#3cf5a8', 'dir': '#10c07e'}
NORMAL = {'topo': '#8ff0c4', 'esq': '#3fd69a', 'dir': '#14a372'}
COR = NORMAL
BORDA = '#eafff5'
GLOW = '#2dffa6'
# encolhe em volta do centro para o brilho caber
ESC, CX, CY = 0.84, 32.0, 31.7

def pts(s):
    return [tuple(map(float, p.split(','))) for p in s.split()]

def faces(cor=None):
    for k, lista in (('topo', TOPO), ('esq', ESQ), ('dir', DIR)):
        for s in lista:
            yield (cor or COR)[k], pts(s)

def svg(neon=True):
    if not neon:
        corpo = ''.join(f'<polygon points="{" ".join(f"{x:.2f},{y:.2f}" for x, y in p)}" fill="{c}"/>' for c, p in faces(NORMAL))
        return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">{corpo}</svg>'
    brilho = True
    corpo = ''.join(f'<polygon points="{" ".join(f"{x:.2f},{y:.2f}" for x, y in p)}" fill="{c}"/>' for c, p in faces(NEON))
    arestas = f'<g fill="none" stroke="{BORDA}" stroke-opacity=".55" stroke-width=".45" stroke-linejoin="round">' + \
        ''.join(f'<polygon points="{" ".join(f"{x:.2f},{y:.2f}" for x, y in p)}"/>' for c, p in faces()) + '</g>'
    filtro = ''
    g_attr = f'transform="translate({CX} {CY}) scale({ESC}) translate({-CX} {-CY})"'
    if brilho:
        filtro = (f'<defs><filter id="n" x="-40%" y="-40%" width="180%" height="180%" color-interpolation-filters="sRGB">'
                  f'<feGaussianBlur in="SourceAlpha" stdDeviation="2.6" result="b"/>'
                  f'<feFlood flood-color="{GLOW}" flood-opacity=".75"/><feComposite in2="b" operator="in" result="g"/>'
                  f'<feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>')
        g_attr += ' filter="url(#n)"'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">{filtro}<g {g_attr}>{corpo}{arestas}</g></svg>'

def png(tam, fundo=None, area=1.0, brilho=False, arestas=False, esc=1.0):
    """Desenha o cubo em PNG com supersampling. area = fração do lado ocupada pelos 64 de viewBox."""
    S = 4; W = tam * S
    lado = W * area; off = (W - lado) / 2
    def T(p):
        x, y = p; x = CX + (x - CX) * esc; y = CY + (y - CY) * esc
        return (off + x / 64 * lado, off + y / 64 * lado)
    cubo = Image.new('RGBA', (W, W), (0, 0, 0, 0)); d = ImageDraw.Draw(cubo)
    for c, p in faces():
        d.polygon([T(q) for q in p], fill=c)
    if arestas and tam >= 64:
        for c, p in faces():
            d.line([T(q) for q in p] + [T(p[0])], fill=(234, 255, 245, 140), width=max(1, round(lado / 64 * .45)), joint='curve')
    base = Image.new('RGBA', (W, W), fundo or (0, 0, 0, 0))
    if brilho:
        a = cubo.split()[3].filter(ImageFilter.GaussianBlur(lado / 64 * 2.6))
        g = Image.new('RGBA', (W, W), (45, 255, 166, 0)); g.putalpha(a.point(lambda v: int(v * .75)))
        base = Image.alpha_composite(base, g)
    base = Image.alpha_composite(base, cubo)
    return base.resize((tam, tam), Image.LANCZOS)

if __name__ == '__main__':
    open('logo.svg', 'w', encoding='utf-8').write(svg(neon=False))
    open('logo-pro.svg', 'w', encoding='utf-8').write(svg(neon=True))
    png(192, None, .98).save('logo.png')
    ESCURO = (7, 9, 11, 255)
    png(192, ESCURO, .78).save('icone-v3-192.png')
    png(512, ESCURO, .78).save('icone-v3-512.png')
    png(512, ESCURO, .62).save('icone-mascara-v3-512.png')   # zona segura do maskable (80%)
    png(180, ESCURO, .78).save('apple-touch-icon-v3.png')
    ico = [png(s, None, 1.08) for s in (16, 32, 48)]
    ico[2].save('favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)], append_images=ico[:2])
    print('ok')
