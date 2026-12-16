#!/usr/bin/env python3
"""Lot 3 (16/12) : exports HUD / annonces / VFX prêts à brancher (assets + manifestes uniquement).

Depuis les planches 15/12 de public/assets/recup/ (fond magenta -> transparence) :

- annonces_combat  : grille 4x4 (cases 384x256) — ko / double_ko / time_over / perfect, 4 frames
- annonces_match   : grille 4x4 (384x256) — you_win / you_lose / draw / new_record, 4 frames
- annonces_round   : planche irrégulière 1774x887, 4 rangées x 4 frames (projection alpha)
                       — round1 / round2 / final / fight, cases 480x240 centrées
- chiffres_retro   : 2 rangées x 10 chiffres (projection) — d0..d9 (argent) + d0_rouge..d9_rouge,
                       cases 256x256 centrées
- hud_elements     : planche HUD 1774x887 par projection — 18 éléments nommés (barres de vie
                       cadres/remplissages, MAX x2, flammes x2, icônes rond/pièce/étoile,
                       boucliers), cases 640x160 centrées, 1 frame par tag
- vfx_flammes      : grille 6x4 (256x256) — poing_feu / pilier_feu / anneau_feu / feu_sol
- vfx_projectiles  : grille 6x4 (256x256) — mail / boule_feu / shuriken / onde
- vfx_meteo        : grille 6x4 (256x256) — pluie / splash / eclair_bleu / confettis
- vfx_runes        : grille 6x4 (256x256) — rune_cercle / rayon_chip / rune_bouclier / portail_glace
- vfx_eclairs      : grille 6x2 (362x362) — eclair_cyan / flash_etoile
- vfx_glitch       : grille 6x2 (362x362) — glitch / visee
- vfx_eclair_vs    : planche 1774x887, 2 rangées x 6 (projection) — eclair_hero / vs, cases 320x448

Sortie : public/assets/sprites/<name>/{sheet.png,<name>.json[,<name>.meta.json]} + captures de
contrôle C:/Users/azoth/captures/exp_<name>_{clair,sombre}.jpg. Aucun code de jeu modifié.

Usage: python tools/make_hud_vfx_exports.py
"""
import glob
import hashlib
import json
import os

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RECUP = os.path.join(ROOT, 'public', 'assets', 'recup')
OUT = os.path.join(ROOT, 'public', 'assets', 'sprites')
CAPTURES = 'C:/Users/azoth/captures'


def find_src(fragment):
    hits = [f for f in os.listdir(RECUP) if fragment in f]
    if len(hits) != 1:
        raise SystemExit(f'source ambiguë/introuvable pour {fragment!r}: {hits}')
    return os.path.join(RECUP, hits[0])


def key_magenta(im):
    px = im.load()
    w, h = im.size
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and r > 195 and g < 60 and b > 195:
                px[x, y] = (r, g, b, 0)
    return im


def runs(flags, min_len):
    out, start = [], None
    for i, f in enumerate(flags):
        if f and start is None:
            start = i
        elif not f and start is not None:
            if i - start >= min_len:
                out.append((start, i - 1))
            start = None
    if start is not None and len(flags) - start >= min_len:
        out.append((start, len(flags) - 1))
    return out


def merge_runs(rs, gap):
    """Fusionne les runs séparés par moins de `gap` pixels."""
    if not rs:
        return rs
    out = [list(rs[0])]
    for s, e in rs[1:]:
        if s - out[-1][1] - 1 <= gap:
            out[-1][1] = e
        else:
            out.append([s, e])
    return [tuple(r) for r in out]


def proj_cells(im, row_min=12, col_min=12, gap=0):
    """Découpe par projection alpha : bandes de rangées puis runs de colonnes (fusionnables)."""
    a = im.getchannel('A')
    w, h = im.size
    row_flags = [any(a.getpixel((x, y)) > 8 for x in range(w)) for y in range(h)]
    cells = []
    for y0, y1 in runs(row_flags, row_min):
        col_flags = [any(a.getpixel((x, y)) > 8 for y in range(y0, y1 + 1)) for x in range(w)]
        for x0, x1 in merge_runs(runs(col_flags, col_min), gap):
            cells.append((x0, y0, x1, y1))
    return cells


def publish(name, frame_w, frame_h, cols, rows, cells, tags, meta=None):
    """cells : liste de (x0,y0,x1,y1) à coller centrées, dans l'ordre des frames."""
    sheet = Image.new('RGBA', (cols * frame_w, rows * frame_h), (0, 0, 0, 0))
    for i, (x0, y0, x1, y1) in enumerate(cells):
        cell = src_im.crop((x0, y0, x1 + 1, y1 + 1))
        assert cell.width <= frame_w and cell.height <= frame_h, (name, i, cell.size)
        ox = (i % cols) * frame_w + (frame_w - cell.width) // 2
        oy = (i // cols) * frame_h + (frame_h - cell.height) // 2
        sheet.paste(cell, (ox, oy), cell)
    frames = [{'i': i, 'x': (i % cols) * frame_w, 'y': (i // cols) * frame_h,
               'w': frame_w, 'h': frame_h} for i in range(cols * rows)]
    man = {'name': name, 'image': 'sheet.png', 'frameW': frame_w, 'frameH': frame_h,
           'cols': cols, 'rows': rows, 'frames': frames, 'tags': tags}
    d = os.path.join(OUT, name)
    os.makedirs(d, exist_ok=True)
    sheet.save(os.path.join(d, 'sheet.png'))
    with open(os.path.join(d, name + '.json'), 'w', encoding='utf-8') as f:
        json.dump(man, f, ensure_ascii=False, indent=1)
    if meta:
        with open(os.path.join(d, name + '.meta.json'), 'w', encoding='utf-8') as f:
            json.dump(meta, f, ensure_ascii=False, indent=1)
    # captures de contrôle clair / sombre
    for bgname, rgb in (('clair', (240, 240, 244)), ('sombre', (24, 24, 32))):
        bg = Image.new('RGBA', sheet.size, rgb + (255,))
        bg.alpha_composite(sheet)
        im = bg.convert('RGB')
        scale = min(1.0, 1400 / im.width)
        if scale < 1.0:
            im = im.resize((int(im.width * scale), int(im.height * scale)), Image.LANCZOS)
        im.save(os.path.join(CAPTURES, f'exp_{name}_{bgname}.jpg'), quality=88)
    print('OK', name, f'{cols}x{rows} @{frame_w}x{frame_h}', len(tags), 'tags')
    return man


src_im = None  # image source courante (utile à publish pour les planches par projection)


def grid_sheet(src, name, cols, rows, frame_w, frame_h, row_tags, note):
    """Grille fixe : case (r,c) = crop direct, tag par rangée."""
    global src_im
    src_im = key_magenta(Image.open(src).convert('RGBA'))
    w, h = src_im.size
    assert w == cols * frame_w and h == rows * frame_h, (name, w, h)
    cells = [(c * frame_w, r * frame_h, c * frame_w + frame_w - 1, r * frame_h + frame_h - 1)
             for r in range(rows) for c in range(cols)]
    tags = {t: {'from': r * cols, 'to': r * cols + cols - 1} for r, t in enumerate(row_tags)}
    return publish(name, frame_w, frame_h, cols, rows, cells, tags,
                   meta={'note': note, 'ancre': 'centre', 'source': os.path.basename(src)})


def components(im, min_area=150):
    """Composantes connexes (alpha > 10), renvoie des bbox (x0,y0,x1,y1) exclus."""
    w, h = im.size
    px = im.load()
    seen = bytearray(w * h)
    out = []
    for y in range(h):
        for x in range(w):
            if px[x, y][3] > 10 and not seen[y * w + x]:
                stack = [(x, y)]
                seen[y * w + x] = 1
                minx = maxx = x
                miny = maxy = y
                area = 0
                while stack:
                    cx, cy = stack.pop()
                    area += 1
                    if cx < minx: minx = cx
                    if cx > maxx: maxx = cx
                    if cy < miny: miny = cy
                    if cy > maxy: maxy = cy
                    for dx in (-1, 0, 1):
                        for dy in (-1, 0, 1):
                            nx, ny = cx + dx, cy + dy
                            if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] > 10 and not seen[ny * w + nx]:
                                seen[ny * w + nx] = 1
                                stack.append((nx, ny))
                if area >= min_area:
                    out.append((minx, miny, maxx + 1, maxy + 1))
    return out


def cluster_rows(comps, n_rows):
    """Regroupe les composantes en n_rows rangées en coupant aux plus grands écarts de centre Y."""
    cs = sorted(comps, key=lambda c: (c[1] + c[3]) / 2)
    centers = [(c[1] + c[3]) / 2 for c in cs]
    gaps = [(centers[i + 1] - centers[i], i) for i in range(len(cs) - 1)]
    cuts = sorted(i for _, i in sorted(gaps, reverse=True)[: n_rows - 1])
    rows, prev = [], 0
    for i in cuts:
        rows.append(cs[prev:i + 1])
        prev = i + 1
    rows.append(cs[prev:])
    return rows


def comp_sheet(src, name, frame_w, frame_h, cols, expected_rows, row_tags, merge_gap, min_area=150, note='',
               one_tag_per_cell=False):
    """Planche irrégulière : bandes de rangées régulières (hauteur = h/rows), composantes connexes
    par bande, fusion x si écart <= merge_gap -> `cols` cases par rangée."""
    global src_im
    src_im = key_magenta(Image.open(src).convert('RGBA'))
    w, h = src_im.size
    band = h // expected_rows
    comps = components(src_im, min_area)
    cells = []
    for r in range(expected_rows):
        y0, y1 = r * band, (r + 1) * band if r < expected_rows - 1 else h
        # affectation par centre Y (les éclairs traversent les frontières de bandes)
        row = [c for c in comps if y0 <= (c[1] + c[3]) / 2 < y1]
        assert row, (name, 'band vide', r)
        row.sort(key=lambda c: (c[0] + c[2]) / 2)
        if len(row) == cols:
            clusters = [[c] for c in row]
        else:
            # coupe aux `cols-1` plus grands écarts entre centres x (sépare les frames,
            # même quand un caractère isolé chevauche la frame voisine)
            centers = [(c[0] + c[2]) / 2 for c in row]
            cuts = sorted(sorted(range(len(row) - 1), key=lambda i: centers[i + 1] - centers[i],
                                 reverse=True)[: cols - 1])
            clusters, prev = [], 0
            for i in cuts:
                clusters.append(row[prev:i + 1])
                prev = i + 1
            clusters.append(row[prev:])
        assert len(clusters) == cols, (name, 'clusters', r, len(clusters), clusters)
        for cl in clusters:
            cells.append((min(c[0] for c in cl), min(c[1] for c in cl),
                          max(c[2] for c in cl) - 1, max(c[3] for c in cl) - 1))
    if one_tag_per_cell:
        assert len(row_tags) == len(cells)
        tags = {t: {'from': i, 'to': i} for i, t in enumerate(row_tags)}
    else:
        tags = {t: {'from': r * cols, 'to': (r + 1) * cols - 1} for r, t in enumerate(row_tags)}
    return publish(name, frame_w, frame_h, cols, expected_rows, cells, tags,
                   meta={'note': note, 'ancre': 'centre', 'source': os.path.basename(src)})


def main():
    global src_im
    sources = []

    def reg(path):
        with open(path, 'rb') as f:
            sha = hashlib.sha256(f.read()).hexdigest()
        sources.append([path and os.path.basename(path), os.path.basename(path), sha])
        return path

    # --- grilles fixes ---
    grid_sheet(reg(find_src('Annonces_de_combat_rétro')), 'annonces_combat', 4, 4, 384, 256,
               ['ko', 'double_ko', 'time_over', 'perfect'],
               'Annonces de combat 16-bit : 1 rangée = 1 annonce, 4 frames (taille croissante).')
    grid_sheet(reg(find_src('Annonces_de_match')), 'annonces_match', 4, 4, 384, 256,
               ['you_win', 'you_lose', 'draw', 'new_record'],
               'Annonces de match 16-bit : 1 rangée = 1 annonce, 4 frames.')
    grid_sheet(reg(find_src('Effets_de_flammes')), 'vfx_flammes', 6, 4, 256, 256,
               ['poing_feu', 'pilier_feu', 'anneau_feu', 'feu_sol'],
               'Flammes 6 frames par rangée : poing, pilier, anneau, sol.')
    grid_sheet(reg(find_src('projectiles')), 'vfx_projectiles', 6, 4, 256, 256,
               ['mail', 'boule_feu', 'shuriken', 'onde'],
               'Projectiles 6 frames par rangée : mail, boule de feu, shuriken, onde sonique.')
    grid_sheet(reg(find_src('Effets_météo')), 'vfx_meteo', 6, 4, 256, 256,
               ['pluie', 'splash', 'eclair_bleu', 'confettis'],
               'Météo 6 frames par rangée : pluie, éclaboussure, éclair bleu, confettis.')
    grid_sheet(reg(find_src('Runes')), 'vfx_runes', 6, 4, 256, 256,
               ['rune_cercle', 'rayon_chip', 'rune_bouclier', 'portail_glace'],
               'Runes/boucliers dorés 6 frames par rangée + portail glace.')
    grid_sheet(reg(find_src('éclairs_cyan')), 'vfx_eclairs', 6, 2, 362, 362,
               ['eclair_cyan', 'flash_etoile'],
               'Éclairs cyan 16-bit : rangée 0 éclair fin, rangée 1 flash étoile, 6 frames.')
    grid_sheet(reg(find_src('glitch')), 'vfx_glitch', 6, 2, 362, 362,
               ['glitch', 'visee'],
               'Glitch cyber (r0) et visée/flash (r1), 6 frames.')

    # --- planches irrégulières (composantes connexes) ---
    comp_sheet(reg(find_src('Animations_d')), 'annonces_round', 480, 240, 4, 4,
               ['round1', 'round2', 'final', 'fight'], merge_gap=90, min_area=400,
               note='Rangées ROUND 1 / ROUND 2 / FINAL ROUND / FIGHT!, 4 frames chacune, centrées.')
    comp_sheet(reg(find_src('Chiffres_rétro')), 'chiffres_retro', 256, 256, 10, 2,
               [f'd{i}' for i in range(10)] + [f'd{i}_rouge' for i in range(10)], merge_gap=15, min_area=800, one_tag_per_cell=True,
               note='Chiffres 0-9 argent (r0) et rouge (r1), 1 frame par chiffre.')
    comp_sheet(reg(find_src('Éclairs_électriques')), 'vfx_eclair_vs', 384, 512, 6, 2,
               ['eclair_hero', 'vs'], merge_gap=40, min_area=80,
               note='Rangée 0 : éclair héros 6 frames ; rangée 1 : médaillons VS 6 variantes.')

    # --- HUD : 5 rangées, nombre variable de cases (composantes connexes) ---
    global_src = reg(find_src('Planche_HUD_rétro'))
    src_im = key_magenta(Image.open(global_src).convert('RGBA'))
    w, h = src_im.size
    band = h // 5
    comps = components(src_im, min_area=300)
    hud_names = [
        'barre_cadre_jaune_g', 'barre_cadre_jaune_d',
        'barre_vert', 'barre_rouge', 'barre_vide',
        'barre_cadre_bleu_g', 'barre_cyan', 'max', 'max_flash',
        'barre_cadre_orange_g', 'barre_orange', 'flamme', 'flamme_flash',
        'icone_rond', 'icone_piece', 'icone_etoile', 'bouclier_vide', 'bouclier_plein',
    ]
    cells = []
    band_counts = [2, 3, 4, 4, 5]
    for r in range(5):
        y0, y1 = r * band, (r + 1) * band if r < 4 else h
        row = [c for c in comps if y0 <= (c[1] + c[3]) / 2 < y1]
        assert row, ('hud band vide', r)
        row.sort(key=lambda c: (c[0] + c[2]) / 2)
        n = band_counts[r]
        if len(row) == n:
            clusters = [[c] for c in row]
        else:
            centers = [(c[0] + c[2]) / 2 for c in row]
            cuts = sorted(sorted(range(len(row) - 1), key=lambda i: centers[i + 1] - centers[i],
                                 reverse=True)[: n - 1])
            clusters, prev = [], 0
            for i in cuts:
                clusters.append(row[prev:i + 1])
                prev = i + 1
            clusters.append(row[prev:])
        assert len(clusters) == n, ('hud clusters', r, len(clusters))
        for cl in clusters:
            cells.append((min(c[0] for c in cl), min(c[1] for c in cl),
                          max(c[2] for c in cl) - 1, max(c[3] for c in cl) - 1))
    assert len(cells) == len(hud_names), ('hud cells', len(cells), 'vs', len(hud_names))
    tags = {n: {'from': i, 'to': i} for i, n in enumerate(hud_names)}
    publish('hud_elements', 896, 160, 5, 4, cells, tags,
            meta={'note': 'Éléments HUD rétro (barres de vie cadres + remplissages vert/rouge/vide/cyan/orange, '
                           'MAX x2, flammes x2, icônes rond/pièce/étoile, boucliers vide/plein). '
                           '1 frame par élément, contenu centré.',
                  'ancre': 'centre', 'source': os.path.basename(global_src)})

    # --- inventaire des sources (empreintes) ---
    log_path = os.path.join(ROOT, 'tools', 'salon_16dec_sources.json')
    log = []
    if os.path.exists(log_path):
        raw = open(log_path, 'rb').read()
        for enc in ('utf-8', 'cp1252'):
            try:
                log = json.loads(raw.decode(enc))
                break
            except (UnicodeDecodeError, json.JSONDecodeError):
                continue
    known = {entry[2] for entry in log}
    for entry in sources:
        if entry[2] not in known:
            log.append(entry)
    with open(log_path, 'w', encoding='utf-8') as f:
        json.dump(log, f, ensure_ascii=False, indent=1)
    print('sources:', len(sources), 'nouvelles entrées log:', sum(1 for e in sources if e[2] in {x[2] for x in log}))


if __name__ == '__main__':
    main()
