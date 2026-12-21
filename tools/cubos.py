"""Gera a logo do Gambyte (bispo preto em silhueta sobre quatro casas verdes) e a do Pro
(a mesma, neon), em SVG e nos PNGs/ICO do site. Antes a logo era um cubo 2x2x2 (daí o nome);
virou bispo em 2026-12 porque o cubo era quase igual ao ícone de outro app.
Uso: python -I tools/cubos.py   (roda na raiz do projeto)"""
from PIL import Image, ImageDraw

NORMAL = ('#8ff0c4', '#169367')   # casas claras, casas escuras
NEON = ('#b4ffdf', '#10c07e')
PRETO = '#04100b'
GLOW = '#2dffa6'
# meio perfil do bispo, altura 100, x a partir do eixo: (comando, pontos)
PERFIL = [('M', (0, 1)), ('C', (3.2, 1), (5.6, 3.4), (5.6, 6.5)), ('C', (5.6, 8.9), (4.3, 10.8), (2.6, 11.8)),
          ('C', (6.4, 17), (16.2, 25.5), (16.2, 37)), ('C', (16.2, 44), (12.6, 48.6), (8.6, 52)),
          ('L', (12.6, 52.4)), ('C', (15.4, 52.8), (15.4, 56.8), (12.6, 57.2)), ('L', (9.4, 57.4)),
          ('C', (11.4, 58.2), (11.2, 60.8), (8.6, 61.2)),
          ('C', (7.2, 71), (9.4, 79.5), (16.4, 84.6)), ('C', (20, 85), (20, 89.4), (17.4, 89.8)),
          ('C', (22.4, 91.4), (25, 94), (25, 97.4)), ('C', (25, 99.2), (24, 100), (22.4, 100)), ('L', (0, 100))]
# (centro, topo, altura, largura, fenda): a da aba (16 px) é maior, mais gorda e sem a fenda
GRANDE = (32, 7.5, 49, 1.0, 4.2)
PEQUENA = (32, 5, 54, 1.22, 0)

def _xy(g, m, x, y):
    cx, topo, h, gordo, _ = g
    return cx + m * x * h / 100 * gordo, topo + y * h / 100

def _fenda(g):   # o corte da mitra, na diagonal
    return _xy(g, 1, 1.5, 39.5), _xy(g, 1, 19, 20.5), g[4] * g[2] / 100

def svg(pro=False, g=GRANDE, id=''):
    claro, escuro = NEON if pro else NORMAL
    d = ''.join(''.join(c + ' '.join('%.2f %.2f' % _xy(g, m, *p) for p in pts) for c, *pts in PERFIL) + 'Z' for m in (-1, 1))
    a, b, w = _fenda(g)
    corpo = (f'<defs><clipPath id="{id}r"><rect x="3" y="3" width="58" height="58" rx="13"/></clipPath>'
             f'<mask id="{id}f"><path fill="#fff" d="M-40-40h160v160H-40z"/><path d="M{a[0]:.2f} {a[1]:.2f}L{b[0]:.2f} {b[1]:.2f}" stroke="#000" stroke-width="{w:.2f}" stroke-linecap="round"/></mask></defs>'
             f'<g clip-path="url(#{id}r)"><path d="M3 3h29v29H3zM32 32h29v29H32z" fill="{claro}"/><path d="M32 3h29v29H32zM3 32h29v29H3z" fill="{escuro}"/>'
             f'<path d="{d}" fill="{PRETO}" mask="url(#{id}f)"/></g>')
    if pro:   # neon: encolhe para o brilho caber
        corpo = (f'<defs><filter id="{id}n" x="-40%" y="-40%" width="180%" height="180%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="2.6" result="b"/>'
                 f'<feFlood flood-color="{GLOW}" flood-opacity=".75"/><feComposite in2="b" operator="in" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>'
                 f'<g transform="translate(32 32) scale(0.84) translate(-32 -32)" filter="url(#{id}n)">{corpo}</g>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">{corpo}</svg>'

def _contorno(g, m):
    """meio bispo como lista de pontos (curvas achatadas)"""
    pts, atual = [], None
    for c, *ps in PERFIL:
        ps = [_xy(g, m, *p) for p in ps]
        if c in 'ML':
            atual = ps[0]; pts.append(atual)
        else:
            p1, p2, p3 = ps
            for k in range(1, 17):
                t = k / 16; u = 1 - t
                pts.append(tuple(u**3 * a + 3 * u * u * t * b + 3 * u * t * t * c2 + t**3 * d for a, b, c2, d in zip(atual, p1, p2, p3)))
            atual = p3
    return pts

def png(tam, fundo=None, area=1.0, g=GRANDE):
    """PNG com supersampling. area = fração do lado ocupada pelos 64 de viewBox."""
    S = 4; W = tam * S; lado = W * area; off = (W - lado) / 2
    T = lambda p: (off + p[0] / 64 * lado, off + p[1] / 64 * lado)
    logo = Image.new('RGBA', (W, W), (0, 0, 0, 0)); d = ImageDraw.Draw(logo)
    for (x, y), cor in (((3, 3), 0), ((32, 32), 0), ((32, 3), 1), ((3, 32), 1)):
        d.rectangle([T((x, y)), T((x + 29, y + 29))], fill=NORMAL[cor])
    peca = Image.new('L', (W, W), 0); dp = ImageDraw.Draw(peca)
    for m in (-1, 1):
        dp.polygon([T(p) for p in _contorno(g, m)], fill=255)
    if g[4]:
        a, b, w = _fenda(g); w = w / 64 * lado; dp.line([T(a), T(b)], fill=0, width=round(w))
        for p in (a, b):
            x, y = T(p); dp.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=0)
    logo.paste(Image.new('RGBA', (W, W), PRETO), (0, 0), peca)
    canto = Image.new('L', (W, W), 0)
    ImageDraw.Draw(canto).rounded_rectangle([T((3, 3)), T((61, 61))], radius=13 / 64 * lado, fill=255)
    logo.putalpha(canto)
    base = Image.new('RGBA', (W, W), fundo or (0, 0, 0, 0))
    return Image.alpha_composite(base, logo).resize((tam, tam), Image.LANCZOS)

if __name__ == '__main__':
    open('logo.svg', 'w', encoding='utf-8').write(svg())
    open('logo-pro.svg', 'w', encoding='utf-8').write(svg(pro=True))
    png(192, None, .98).save('logo.png')
    ESCURO = (7, 9, 11, 255)
    png(192, ESCURO, .78).save('icone-v3-192.png')
    png(512, ESCURO, .78).save('icone-v3-512.png')
    png(512, ESCURO, .62).save('icone-mascara-v3-512.png')   # zona segura do maskable (80%)
    png(180, ESCURO, .78).save('apple-touch-icon-v3.png')
    ico = [png(16, None, 1.06, PEQUENA), png(32, None, 1.06), png(48, None, 1.06)]
    ico[2].save('favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)], append_images=ico[:2])
    print('ok')
