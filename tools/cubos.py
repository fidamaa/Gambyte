"""Gera a logo do Gambyte (bispo preto com contorno branco, mira esmeralda na cabeça,
sobre quatro casas verdes) e a do Pro (a mesma, neon), em SVG e nos PNGs/ICO do site.
O nome do arquivo vem do cubo 2x2x2 que era a logo até 2026-12 (quase igual ao ícone de outro app).
O desenho é próprio. Para a aba (16 px) há uma versão simples: sem contorno nem mira.
Uso: python -I tools/cubos.py   (roda na raiz do projeto)"""
from PIL import Image, ImageDraw

# meio perfil do bispo, altura 100, x a partir do eixo: (comando, pontos)
PERFIL = [('M', (0, 0.5)), ('C', (3.5, 0.5), (6.2, 3), (6.2, 6.4)), ('C', (6.2, 9.4), (4.4, 11.4), (2.5, 12.4)),
          ('C', (9, 18), (18.4, 27.5), (18.4, 39)), ('C', (18.4, 45.5), (15, 50), (10, 53.4)),
          ('L', (14.4, 53.8)), ('C', (17.8, 54.2), (17.8, 59.6), (14.4, 60)), ('L', (10.8, 60.2)),
          ('C', (9.2, 67), (10, 77), (16, 84.2)), ('C', (20.4, 84.8), (20.4, 90), (17.2, 90.4)),
          ('C', (23.5, 92), (27.4, 95), (27.4, 98)), ('C', (27.4, 99.4), (26.4, 100), (24.8, 100)), ('L', (0, 100))]
NORMAL = dict(claro='#8ff0c4', escuro='#169367', mira='#3fd69a')
NEON = dict(claro='#b4ffdf', escuro='#10c07e', mira='#b4ffdf')
CORPO, LINHA = '#0e1514', '#f6fbf8'
GLOW = '#2dffa6'
# (topo, altura, largura, espessura do contorno): a da aba é maior, mais gorda e sem contorno
GRANDE = (5.5, 53, 1.0, 1.5)
PEQUENA = (4.5, 54, 1.2, 0)
CX, MIRA_Y = 32, 24.8   # eixo do bispo e centro da mira (a cabeça)
ABA_Y = 24.2            # centro do anel na versão da aba (bispo menor e mais gordo)

def _P(g, m, p): return CX + m * p[0] * g[1] / 100 * g[2], g[0] + p[1] * g[1] / 100

def caminho(g):
    """contorno do bispo como segmentos (um só caminho, sem costura no eixo)"""
    ini = PERFIL[0][1]; segs = []; atual = ini
    for c, *ps in PERFIL[1:]:
        segs.append((c, atual, ps)); atual = ps[-1]
    out = [('M', [_P(g, 1, ini)])]
    for c, de, ps in segs: out.append((c, [_P(g, 1, p) for p in ps]))
    for c, de, ps in reversed(segs):   # volta pelo lado esquerdo, com as curvas invertidas
        out.append(('L', [_P(g, -1, de)]) if c == 'L' else ('C', [_P(g, -1, ps[1]), _P(g, -1, ps[0]), _P(g, -1, de)]))
    return out

def _d(g):
    f = lambda q: f'{q[0]:.2f} {q[1]:.2f}'
    return ''.join(c + ' '.join(f(q) for q in ps) for c, ps in caminho(g)) + 'Z'

def _mira(cor):
    t = ''.join(f'<path d="M{CX + dx * 3:.1f} {MIRA_Y + dy * 3:.1f}L{CX + dx * 8.2:.1f} {MIRA_Y + dy * 8.2:.1f}"/>' for dx, dy in ((0, -1), (0, 1), (-1, 0), (1, 0)))
    return (f'<g fill="none" stroke="{cor}" stroke-width="1.5" stroke-linecap="round"><circle cx="{CX}" cy="{MIRA_Y}" r="5"/>{t}</g>'
            f'<circle cx="{CX}" cy="{MIRA_Y}" r="1" fill="{cor}"/>')

def svg(pro=False, pequeno=False, id=''):
    c = NEON if pro else NORMAL; g = PEQUENA if pequeno else GRANDE
    if pequeno:   # aba: silhueta com o corte da mitra, sem contorno nem mira
        a, b = _P(g, 1, (2.5, 42)), _P(g, 1, (15.2, 25))
        peca = (f'<path d="{_d(g)}" fill="{CORPO}"/><path d="M{a[0]:.2f} {a[1]:.2f}L{b[0]:.2f} {b[1]:.2f}" stroke="{LINHA}" stroke-width="2.4" stroke-linecap="round"/>')
    else:
        peca = f'<path d="{_d(g)}" fill="{CORPO}" stroke="{LINHA}" stroke-width="{g[3]}" stroke-linejoin="round"/>' + _mira(c['mira'])
    corpo = (f'<defs><clipPath id="{id}r"><rect x="3" y="3" width="58" height="58" rx="13"/></clipPath></defs><g clip-path="url(#{id}r)">'
             f'<path d="M3 3h29v29H3zM32 32h29v29H32z" fill="{c["claro"]}"/><path d="M32 3h29v29H32zM3 32h29v29H3z" fill="{c["escuro"]}"/>{peca}</g>')
    if pro:   # neon: encolhe para o brilho caber
        corpo = (f'<defs><filter id="{id}n" x="-40%" y="-40%" width="180%" height="180%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="2.4" result="b"/>'
                 f'<feFlood flood-color="{GLOW}" flood-opacity=".75"/><feComposite in2="b" operator="in" result="g"/><feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>'
                 f'<g transform="translate(32 32) scale(0.84) translate(-32 -32)" filter="url(#{id}n)">{corpo}</g>')
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">{corpo}</svg>'

def _pontos(g):
    pts, atual = [], None
    for c, ps in caminho(g):
        if c in 'ML': atual = ps[0]; pts.append(atual)
        else:
            p1, p2, p3 = ps
            for k in range(1, 25):
                t = k / 24; u = 1 - t
                pts.append(tuple(u**3 * a + 3 * u * u * t * b + 3 * u * t * t * c2 + t**3 * d for a, b, c2, d in zip(atual, p1, p2, p3)))
            atual = p3
    return pts

def png(tam, fundo=None, area=1.0, pequeno=False, aba=False):
    """PNG com supersampling. area = fração do lado ocupada pelos 64 de viewBox."""
    S = 4; W = tam * S; lado = W * area; off = (W - lado) / 2; u = lado / 64
    T = lambda p: (off + p[0] * u, off + p[1] * u)
    g = PEQUENA if pequeno else GRANDE; c = NORMAL
    im = Image.new('RGBA', (W, W), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for (x, y), k in (((3, 3), 'claro'), ((32, 32), 'claro'), ((32, 3), 'escuro'), ((3, 32), 'escuro')):
        d.rectangle([T((x, y)), T((x + 29, y + 29))], fill=c[k])
    pts = [T(p) for p in _pontos(g)]
    d.polygon(pts, fill=CORPO)
    if pequeno and aba:   # aba: sem corte da mitra; a mira vira um anel grosso na cabeça
        x, y = T((CX, ABA_Y)); r = 4.4 * u; e = (3.4 if tam <= 16 else 2.6) * u
        if tam <= 16:   # 16 px: não cabe anel, vira um ponto de mira, bem aceso
            d.ellipse([x - 3.6 * u, y - 3.6 * u, x + 3.6 * u, y + 3.6 * u], fill=c['mira'])
        else:
            d.ellipse([x - r - e / 2, y - r - e / 2, x + r + e / 2, y + r + e / 2], fill=c['mira'])
            d.ellipse([x - r + e / 2, y - r + e / 2, x + r - e / 2, y + r - e / 2], fill=CORPO)
            d.ellipse([x - 1.3 * u, y - 1.3 * u, x + 1.3 * u, y + 1.3 * u], fill=c['mira'])
    elif pequeno:
        a, b = _P(g, 1, (2.5, 42)), _P(g, 1, (15.2, 25)); w = 2.4 * u
        d.line([T(a), T(b)], fill=LINHA, width=round(w))
        for p in (a, b): x, y = T(p); d.ellipse([x - w / 2, y - w / 2, x + w / 2, y + w / 2], fill=LINHA)
    else:
        r = g[3] * u / 2   # contorno = círculos ao longo do caminho (bordas lisas, juntas redondas)
        for (x0, y0), (x1, y1) in zip(pts, pts[1:] + pts[:1]):
            n = max(1, int(((x1 - x0) ** 2 + (y1 - y0) ** 2) ** .5 / (r / 3 + .5)))
            for k in range(n):
                x, y = x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n
                d.ellipse([x - r, y - r, x + r, y + r], fill=LINHA)
        cor, e = c['mira'], 1.5 * u
        x, y = T((CX, MIRA_Y)); r = 5 * u
        d.ellipse([x - r, y - r, x + r, y + r], outline=cor, width=round(e))
        d.ellipse([x - u, y - u, x + u, y + u], fill=cor)
        for dx, dy in ((0, -1), (0, 1), (-1, 0), (1, 0)):
            p1, p2 = T((CX + dx * 3, MIRA_Y + dy * 3)), T((CX + dx * 8.2, MIRA_Y + dy * 8.2))
            d.line([p1, p2], fill=cor, width=round(e))
            for q in (p1, p2): d.ellipse([q[0] - e / 2, q[1] - e / 2, q[0] + e / 2, q[1] + e / 2], fill=cor)
    canto = Image.new('L', (W, W), 0)
    ImageDraw.Draw(canto).rounded_rectangle([T((3, 3)), T((61, 61))], radius=13 * u, fill=255)
    im.putalpha(Image.composite(im.getchannel('A'), Image.new('L', (W, W), 0), canto))
    base = Image.new('RGBA', (W, W), fundo or (0, 0, 0, 0))
    return Image.alpha_composite(base, im).resize((tam, tam), Image.LANCZOS)

if __name__ == '__main__':
    open('logo.svg', 'w', encoding='utf-8').write(svg())
    open('logo-pro.svg', 'w', encoding='utf-8').write(svg(pro=True))
    png(192, None, .98).save('logo.png')
    ESCURO = (7, 9, 11, 255)
    ICONES = [('icone-v3-192.png', 192, .78), ('icone-v3-512.png', 512, .78), ('icone-mascara-v3-512.png', 512, .62),   # máscara: zona segura de 80%
              ('apple-touch-icon-v3.png', 180, .78)]
    for nome, t, a in ICONES: png(t, ESCURO, a).save(nome)
    ico = [png(16, None, 1.06, pequeno=True, aba=True), png(32, None, 1.06, pequeno=True, aba=True), png(48, None, 1.06)]
    ico[2].save('favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)], append_images=ico[:2])
    ico[0].save('favicon-16.png'); ico[1].save('favicon-32.png')   # a aba pede 16 ou 32 (tela de alta definição)
    print('ok')
