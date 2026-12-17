#!/usr/bin/env python3
"""Lot VFX restants (16/12) : 6 planches d'effets du stock 15/12 -> exports prêts à brancher.

- vfx_combat        : grille 6x4 (256) — etincelle / explosion / orbe_glace / anneau_etoiles, 6 frames
- vfx_magie_doree   : grille 6x4 (256, « 24 phases de magie dorée ») — taureau_charge / eclair_dore /
                      portail_dore / baton_magie, 6 frames
- vfx_emeraude      : grille 6x4 (256) — sceau_vert / laser_vert / bouclier_vert / vortex_vert, 6 frames
- vfx_arcade        : 7x4 irrégulier (composantes) — feu_follet / eclair_rampant / nuage_fumee / feu_sol, 7 frames
- vfx_cyan          : 7x4 irrégulier — sceau_cyan / slash_cyan / fleche_cyan / triangle_glace, 7 frames
- vfx_shadow        : 6x4 irrégulier (Shadow Strike) — vortex_rouge / faux_rouge / dash_ombre /
                      bouclier_cadenas, 6 frames

Réutilise le pipeline de tools/make_hud_vfx_exports.py. Aucun code de jeu modifié.
Usage: python tools/make_vfx2_exports.py
"""
import hashlib
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image

from make_hud_vfx_exports import comp_sheet, find_src, grid_sheet, key_magenta, publish

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


SHEETS = [
    ('combat_rétro-7', 'vfx_combat', 'grid', 6, 4, 256, 256,
     ['etincelle', 'explosion', 'orbe_glace', 'anneau_etoiles'],
     'Effets de combat rétro : étincelle, explosion, orbe de glace, anneau d’étoiles — 6 frames/rangée.'),
    ('magie dorée-13', 'vfx_magie_doree', 'grid', 6, 4, 256, 256,
     ['taureau_charge', 'eclair_dore', 'portail_dore', 'baton_magie'],
     'Magie dorée (24 phases en 6x4) : taureau charge, éclair doré, portail, bâton — 6 frames/rangée.'),
    ('émeraude et or-15', 'vfx_emeraude', 'grid', 6, 4, 256, 256,
     ['sceau_vert', 'laser_vert', 'bouclier_vert', 'vortex_vert'],
     'Effets magiques émeraude/or : sceau tech, laser, bouclier qui se brise, vortex à clés — 6 frames/rangée.'),
    ('effets_rétro_arcade-1', 'vfx_arcade', 'grid', 6, 4, 256, 256,
     ['feu_follet', 'eclair_rampant', 'nuage_fumee', 'feu_sol'],
     'Effets rétro arcade : feu follet, éclair rampant, nuage de fumée, feu de sol — 6 frames/rangée.'),
    ('cyan du ninja', 'vfx_cyan', 'grid', 6, 4, 256, 256,
     ['sceau_cyan', 'slash_cyan', 'fleche_cyan', 'triangle_glace'],
     'Effets cyan du ninja cybernétique : sceau, slash X, flèche, triangle de glace — 6 frames/rangée.'),
    ('Shadow Strike-11', 'vfx_shadow', 'grid', 6, 4, 256, 256,
     ['vortex_rouge', 'faux_rouge', 'dash_ombre', 'bouclier_cadenas'],
     'Effets Shadow Strike : vortex, faux, dash d’ombre, bouclier cadenas — 6 frames/rangée.'),
]


def even_sheet(src, name, cols, rows, fw, fh, row_tags, note):
    """Grille non entière (ex. 7 cols sur 1536 px) : par rangée (bandes h/rows), k-means 1D
    sur les centres x des composantes -> `cols` colonnes, bbox par cellule, contenu centré."""
    from make_hud_vfx_exports import components
    im = key_magenta(Image.open(src).convert('RGBA'))
    w, h = im.size
    bh = h // rows
    comps = components(im, min_area=25)

    def row_of(c):
        return min(rows - 1, int(((c[1] + c[3]) / 2) / bh))

    def kmeans1d(xs, k):
        centers = [(i + 0.5) * w / k for i in range(k)]
        for _ in range(50):
            groups = [[] for _ in range(k)]
            for x in xs:
                groups[min(range(k), key=lambda i: abs(x - centers[i]))].append(x)
            new = [sum(g) / len(g) if g else centers[i] for i, g in enumerate(groups)]
            if all(abs(new[i] - centers[i]) < 0.5 for i in range(k)):
                return new, groups
            centers = new
        return centers, groups

    sheet = Image.new('RGBA', (cols * fw, rows * fh), (0, 0, 0, 0))
    for r in range(rows):
        rcomps = [c for c in comps if row_of(c) == r]
        assert rcomps, (name, r)
        xs = [(c[0] + c[2]) / 2 for c in rcomps]
        centers, groups = kmeans1d(xs, cols)
        # répare les clusters vides en scindant le plus gros
        for _ in range(cols):
            if all(groups[i] for i in range(cols)):
                break
            empty = [i for i in range(cols) if not groups[i]]
            big = max(range(cols), key=lambda i: len(groups[i]))
            if len(groups[big]) < 2:
                break
            g = sorted(groups[big])
            half = len(g) // 2
            stolen, groups[big] = g[half:], g[:half]
            groups[empty[0]] = stolen
        cells = [[] for _ in range(cols)]
        for c in rcomps:
            cx = (c[0] + c[2]) / 2
            col = min(range(cols), key=lambda i: abs(cx - (sum(groups[i]) / len(groups[i])) if groups[i] else 1e18))
            cells[col].append(c)
        for c in range(cols):
            assert cells[c], (name, r, c)
            x0 = min(x[0] for x in cells[c]); y0 = min(x[1] for x in cells[c])
            x1 = max(x[2] for x in cells[c]); y1 = max(x[3] for x in cells[c])
            cell = im.crop((x0, y0, x1, y1))
            assert cell.width <= fw and cell.height <= fh, (name, r, c, cell.size)
            i = r * cols + c
            sheet.paste(cell, ((i % cols) * fw + (fw - cell.width) // 2,
                              (i // cols) * fh + (fh - cell.height) // 2), cell)
    frames = [{'i': i, 'x': (i % cols) * fw, 'y': (i // cols) * fh, 'w': fw, 'h': fh}
              for i in range(cols * rows)]
    tags = {t: {'from': r * cols, 'to': (r + 1) * cols - 1} for r, t in enumerate(row_tags)}
    man = {'name': name, 'image': 'sheet.png', 'frameW': fw, 'frameH': fh,
           'cols': cols, 'rows': rows, 'frames': frames, 'tags': tags}
    import json as _json
    import os as _os
    d = _os.path.join(ROOT, 'public', 'assets', 'sprites', name)
    _os.makedirs(d, exist_ok=True)
    sheet.save(_os.path.join(d, 'sheet.png'))
    with open(_os.path.join(d, name + '.json'), 'w', encoding='utf-8') as f:
        _json.dump(man, f, ensure_ascii=False, indent=1)
    with open(_os.path.join(d, name + '.meta.json'), 'w', encoding='utf-8') as f:
        _json.dump({'note': note, 'ancre': 'centre', 'source': _os.path.basename(src)}, f,
                   ensure_ascii=False, indent=1)
    for bgname, rgb in (('clair', (240, 240, 244)), ('sombre', (24, 24, 32))):
        bg = Image.new('RGBA', sheet.size, rgb + (255,))
        bg.alpha_composite(sheet)
        out = bg.convert('RGB')
        sc = min(1.0, 1400 / out.width)
        if sc < 1.0:
            out = out.resize((int(out.width * sc), int(out.height * sc)), Image.LANCZOS)
        out.save('C:/Users/azoth/captures/exp_' + name + '_' + bgname + '.jpg', quality=88)
    print('OK', name, f'{cols}x{rows} @{fw}x{fh}', len(tags), 'tags (even)')


def main():
    log_path = os.path.join(ROOT, 'tools', 'salon_16dec_sources.json')
    raw = open(log_path, 'rb').read()
    log = []
    for enc in ('utf-8', 'cp1252'):
        try:
            log = json.loads(raw.decode(enc))
            break
        except (UnicodeDecodeError, json.JSONDecodeError):
            continue
    known = {e[2] for e in log}

    for fragment, name, mode, cols, rows, fw, fh, row_tags, note in SHEETS:
        src = find_src(fragment)
        with open(src, 'rb') as f:
            sha = hashlib.sha256(f.read()).hexdigest()
        if sha not in known:
            log.append([name, os.path.basename(src), sha])
        if mode == 'grid':
            grid_sheet(src, name, cols, rows, fw, fh, row_tags, note)
        elif mode == 'even':
            even_sheet(src, name, cols, rows, fw, fh, row_tags, note)
        else:
            comp_sheet(src, name, fw, fh, cols, rows, row_tags, merge_gap=10,
                       min_area=30, note=note)

    with open(log_path, 'w', encoding='utf-8') as f:
        json.dump(log, f, ensure_ascii=False, indent=1)
    print('sources log à jour:', len(log))


if __name__ == '__main__':
    main()
