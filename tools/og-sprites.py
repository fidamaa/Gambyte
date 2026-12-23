# Gera worker/_lib/sprites.js: paleta de 256 cores + as 24 peças (50x50, sobre casa clara e escura)
# em índices da paleta, para a imagem do tabuleiro da prévia de link (worker/og.js).
# Entrada: tools/og-sprites.json (peças das pieces/*.svg desenhadas no navegador, RGB em base64).
import json, base64
from PIL import Image
Q = 50
CLARA, ESCURA = (0xf1, 0xe6, 0xdf), (0x9a, 0x6d, 0x6c)
ORIG = (0xe4, 0xe9, 0xe3), (0x6f, 0x8c, 0x80)   # casas em que o JSON foi desenhado
d = json.load(open('tools/og-sprites.json'))
nomes = sorted(d)
crus = {k: base64.b64decode(d[k]) for k in nomes}
# a mesma peça nas duas casas diz quanto da casa aparece em cada ponto: troca só essa parte
def repinta(k):
    a, b = crus[k[0] + '0'], crus[k[0] + '1']; i = int(k[1]); nova = (CLARA, ESCURA)[i]; out = bytearray(crus[k])
    for j in range(0, len(out), 3):
        t = min(1, max(0, (a[j] - b[j]) / (ORIG[0][0] - ORIG[1][0])))
        for c in range(3): out[j + c] = min(255, max(0, round(out[j + c] + t * (nova[c] - ORIG[i][c]))))
    return bytes(out)
crus = {k: repinta(k) for k in nomes}
mosaico = Image.frombytes('RGB', (Q, Q * len(nomes)), b''.join(crus[k] for k in nomes))
p = mosaico.quantize(254, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE).getpalette()[:254 * 3]
pal = [CLARA, ESCURA] + [tuple(p[i:i + 3]) for i in range(0, len(p), 3)]  # 0 = casa clara, 1 = escura
cache, erro = {}, 0
def perto(c):
    if c not in cache:
        cache[c] = min(range(len(pal)), key=lambda i: sum((a - b) ** 2 for a, b in zip(c, pal[i])))
    return cache[c]
out = {}
for k in nomes:
    b = crus[k]
    ix = bytes(perto(tuple(b[i:i + 3])) for i in range(0, len(b), 3))
    erro = max(erro, sum(abs(pal[ix[j // 3]][j % 3] - b[j]) for j in range(len(b))) / len(b))
    out[k] = base64.b64encode(ix).decode()
print('paleta', len(pal), 'erro medio max por peca', round(erro, 2))
with open('worker/_lib/sprites.js', 'w', encoding='utf-8') as f:
    f.write('// Gerado por tools/og-sprites.py. Não editar à mão.\n')
    f.write('export const Q = %d;\nexport const PALETA = "%s";\nexport const PECAS = %s;\n' % (
        Q, base64.b64encode(bytes(v for c in pal for v in c)).decode(), json.dumps(out)))
