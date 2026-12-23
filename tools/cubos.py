"""Gera a logo do Gambyte (o bispo "A dobra": só a peça, em planos retos, luz de um lado e sombra
do outro) e a do Pro (só a mira, neon e brilhante), em SVG e nos PNGs/ICO do site.
O nome do arquivo vem do cubo 2x2x2 que era a logo até 2026-12. O desenho é próprio.
Uso: python -I tools/cubos.py   (roda na raiz do projeto)"""
from PIL import Image, ImageDraw

# (lado, pontos) num quadro de 200x200
BISPO = [('luz', [(100, 4), (58, 68), (72, 110), (100, 121)]), ('sombra', [(100, 4), (121, 36), (100, 68)]),
         ('sombra', [(128, 47), (142, 68), (128, 110), (100, 121), (100, 87)]),
         ('luz', [(66, 119), (100, 132), (100, 145), (73, 135)]), ('sombra', [(134, 119), (100, 132), (100, 145), (127, 135)]),
         ('luz', [(77, 144), (100, 153), (100, 192), (42, 192), (50, 174), (70, 166)]),
         ('sombra', [(123, 144), (100, 153), (100, 192), (158, 192), (150, 174), (130, 166)])]
ESCURO = dict(luz='#f6e6dc', sombra='#e0637f')   # sobre o fundo do site
SOLTO = dict(luz='#e0637f', sombra='#a52a4c')    # aba: aparece em fundo claro e escuro
FUNDO = (10, 5, 7, 255)
PRO_COR, GLOW = '#ffd9d2', '#ff5c86'

def svg(cor=ESCURO):
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">'
            + ''.join(f'<path fill="{cor[k]}" d="M{"L".join(f"{x} {y}" for x, y in ps)}Z"/>' for k, ps in BISPO) + '</svg>')

def svg_pro(id=''):
    """Pro: só a mira, neon e com brilho"""
    d4 = ((0, -1), (0, 1), (-1, 0), (1, 0))
    risco = lambda a, b: ''.join(f'<path d="M{32 + x * a:g} {32 + y * a:g}L{32 + x * b:g} {32 + y * b:g}"/>' for x, y in d4)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><filter id="{id}n" x="-40%" y="-40%" width="180%" height="180%" color-interpolation-filters="sRGB">'
            f'<feGaussianBlur in="SourceAlpha" stdDeviation="2.4" result="b"/><feFlood flood-color="{GLOW}" flood-opacity=".8"/><feComposite in2="b" operator="in" result="g"/>'
            f'<feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>'
            f'<g transform="translate(32 32) scale(0.86) translate(-32 -32)" filter="url(#{id}n)" fill="none" stroke="{PRO_COR}" stroke-linecap="round">'
            f'<circle cx="32" cy="32" r="22" stroke-width="2.6"/><g stroke-width="1.4">{risco(7, 21)}</g><g stroke-width="3.6">{risco(15, 29)}</g><circle cx="32" cy="32" r="2.4" fill="{PRO_COR}" stroke="none"/></g></svg>')

def png(tam, fundo=None, area=1.0, cor=ESCURO):
    """area = altura do quadro da peça em relação ao lado da imagem"""
    S = 8 if tam < 100 else 4; W = tam * S; u = W * area / 200; off = (W - 200 * u) / 2
    im = Image.new('RGBA', (W, W), fundo or (*Image.new('RGB', (1, 1), cor['luz']).getpixel((0, 0)), 0)); d = ImageDraw.Draw(im)
    for k, ps in BISPO: d.polygon([(off + x * u, off + (y + 2) * u) for x, y in ps], fill=cor[k])
    return im.resize((tam, tam), Image.LANCZOS)

if __name__ == '__main__':
    open('logo.svg', 'w', encoding='utf-8').write(svg())
    open('logo-pro.svg', 'w', encoding='utf-8').write(svg_pro())
    png(192).save('logo.png')
    # LOGO NOVA PEDE NOME NOVO (-v5, -v6...) no manifest, nas páginas e no sw.js; nunca trocar só por cima:
    # o celular decide se o ícone mudou pelo endereço, e o app instalado fica com o desenho antigo.
    # Os nomes antigos são de instalações antigas: mesmo desenho, ficam no ar.
    for v in ('', '-v2', '-v3', '-v4'):
        for t in (192, 512): png(t, FUNDO, .74).save(f'icone{v}-{t}.png', optimize=True)
        png(512, FUNDO, .58).save(f'icone-mascara{v}-512.png', optimize=True)   # máscara: zona segura de 80%
        png(180, FUNDO, .74).save(f'apple-touch-icon{v}.png', optimize=True)
    ico = [png(t, area=1.04, cor=SOLTO) for t in (16, 32, 48)]
    ico[2].save('favicon.ico', sizes=[(16, 16), (32, 32), (48, 48)], append_images=ico[:2])
    ico[0].save('favicon-16.png'); ico[1].save('favicon-32.png')
    print('ok')
