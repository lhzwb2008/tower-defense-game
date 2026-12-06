# Draws top-down previews of every level from shots/levels.json into one contact sheet.
import json
from PIL import Image, ImageDraw

data = json.load(open('shots/levels.json'))
S = 16
COL = {'arrow': (120, 200, 90), 'cannon': (255, 140, 70), 'frost': (120, 220, 255), 'tesla': (180, 140, 255),
       'ballista': (255, 210, 100), 'flame': (255, 80, 60), 'mine': (255, 205, 50)}
tiles = []
for L in data:
    W, H = L['size']
    im = Image.new('RGB', (W * S, H * S + 18), (70, 120, 60))
    d = ImageDraw.Draw(im)
    for lk in L['lakes']:
        x, z, r = lk
        d.ellipse([(x - r) * S, (z - r) * S, (x + r) * S, (z + r) * S], fill=(60, 120, 190))
    for h in L['hills']:
        x, z, r = h[0], h[1], h[2]
        d.ellipse([(x - r) * S, (z - r) * S, (x + r) * S, (z + r) * S], fill=(110, 140, 70))
    for f in L['forest']:
        x, z, r = f
        d.ellipse([(x - r) * S, (z - r) * S, (x + r) * S, (z + r) * S], outline=(30, 70, 30), width=2)
    for p in L['paths']:
        d.line([(x * S, z * S) for x, z in p], fill=(200, 170, 110), width=int(1.9 * S))
    for p in L['air']:
        d.line([(x * S, z * S) for x, z in p], fill=(230, 230, 255), width=2)
    for pr in L['props']:
        d.rectangle([pr['x'] * S - 6, pr['z'] * S - 6, pr['x'] * S + 6, pr['z'] * S + 6], fill=(150, 110, 80))
    for p in L['pads']:
        c = COL.get(p['t'], (255, 255, 255))
        x, z = p['x'] * S, p['z'] * S
        d.ellipse([x - 1.3 * S, z - 1.3 * S, x + 1.3 * S, z + 1.3 * S], fill=c, outline=(0, 0, 0))
        d.text((x - 8, z - 6), f"{p['id']}{p.get('u', '') if p.get('u') is not None else ''}", fill=(0, 0, 0))
    bx, bz = L['base']
    d.rectangle([(bx - 1.2) * S, (bz - 1.2) * S, (bx + 1.2) * S, (bz + 1.2) * S], fill=(90, 90, 200))
    sx, sz = L['start']
    d.ellipse([sx * S - 5, sz * S - 5, sx * S + 5, sz * S + 5], fill=(255, 255, 255))
    d.rectangle([0, H * S, W * S, H * S + 18], fill=(20, 20, 20))
    d.text((4, H * S + 3), f"L{L['id']} {L['name']}  len={L['lens']}", fill=(255, 255, 255))
    tiles.append(im)
cols = 2
tw = max(t.width for t in tiles); th = max(t.height for t in tiles)
rows = (len(tiles) + cols - 1) // cols
sheet = Image.new('RGB', (tw * cols + 10 * (cols - 1), th * rows + 10 * (rows - 1)), (0, 0, 0))
for i, t in enumerate(tiles):
    sheet.paste(t, ((i % cols) * (tw + 10), (i // cols) * (th + 10)))
sheet.save('shots/levels.png')
print('saved', sheet.size)
