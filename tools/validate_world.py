#!/usr/bin/env python3
"""Valide toutes les cartes du monde (public/assets/maps/*.tmj) selon
docs/CARTES.md + docs/FORMAT-MONDE-PARC-2026-12-16.md :
- proprietes de carte : roomId, displayName, music, zone (outdoor/building/temple/cathedral)
- calque objects present ; types connus uniquement
- portes reciproques + spawn cible existe ; spawn "default" dans hall et central_hall
- tables : 2 sieges (1 si kind=bot), table_screen, tableId unique, prefixe = roomId
- aucun spawn/siege sur tuile collides (propriete tileset ou calque collision)
- roomId dans l'enum RoomId du protocole (src/shared/protocol/messages.ts)

Usage: python tools/validate_world.py [--maps DIR]   (code 0 = OK, 1 = erreurs)
"""
import argparse, json, os, re, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAPS = os.path.join(ROOT, 'public', 'assets', 'maps')

KNOWN_TYPES = {'spawn', 'door', 'table', 'seat', 'table_screen', 'npc', 'arcade', 'board', 'sign', 'ambient', 'decor', 'zone', 'trainer', 'boss', 'exit', 'landmark', 'food_shop', 'food_pickup', 'route_monster', 'wild_spawn'}
ZONES = {'outdoor', 'building', 'temple', 'cathedral'}


def room_ids_from_protocol():
    src = open(os.path.join(ROOT, 'src', 'shared', 'protocol', 'messages.ts'), encoding='utf-8').read()
    m = re.search(r"export const RoomId = z\.enum\(\[([\s\S]*?)\]\);", src)
    if not m:
        raise SystemExit('RoomId introuvable dans messages.ts')
    return set(re.findall(r"'([a-z_0-9]+)'", m.group(1)))


def props_of(o):
    return {p['name']: p.get('value') for p in o.get('properties', []) or []}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--maps', default=MAPS)
    args = ap.parse_args()

    allowed_rooms = room_ids_from_protocol()
    errors = []
    maps = {}

    for f in sorted(os.listdir(args.maps)):
        if not f.endswith('.tmj'):
            continue
        room_id = f[:-4]
        m = json.load(open(os.path.join(args.maps, f), encoding='utf-8'))
        mp = {p['name']: p.get('value') for p in m.get('properties', []) or []}
        if room_id not in allowed_rooms:
            errors.append(f'{room_id}: hors enum RoomId (ajouter dans messages.ts)')
        for req in ('roomId', 'displayName', 'music'):
            if req not in mp:
                errors.append(f'{room_id}: propriete de carte manquante "{req}"')
        if mp.get('roomId') != room_id:
            errors.append(f'{room_id}: propriete roomId={mp.get("roomId")!r} != nom de fichier')
        zone = mp.get('zone')
        if zone and zone not in ZONES:
            errors.append(f'{room_id}: zone inconnue {zone!r} (attendu: {sorted(ZONES)})')

        # tilesets : proprietes collides
        blocked = set()
        for ts in m.get('tilesets', []):
            if 'source' not in ts:
                continue
            tsj = json.load(open(os.path.join(args.maps, ts['source']), encoding='utf-8'))
            for t in tsj.get('tiles', []):
                for p in t.get('properties', []):
                    if p.get('name') == 'collides' and p.get('value'):
                        blocked.add(ts.get('firstgid', 1) + t['id'])

        tilew = m.get('tilewidth', 32)
        obj_layer = next((l for l in m.get('layers', []) if l.get('type') == 'objectgroup'), None)
        if obj_layer is None:
            errors.append(f'{room_id}: pas de calque "objects"')
            maps[room_id] = {'spawns': [], 'doors': [], 'tables': {}}
            continue

        # calque collision (alternatif)
        col_layer = next((l for l in m.get('layers', []) if l.get('name') == 'collision'), None)
        col_cells = set()
        if col_layer and col_layer.get('data'):
            w = col_layer['width']
            for i, g in enumerate(col_layer['data']):
                if g:
                    col_cells.add((i % w, i // w))

        def is_blocked(x, y):
            cx, cy = int(x // tilew), int(y // tilew)
            if (cx, cy) in col_cells:
                return True
            for l in m.get('layers', []):
                if l.get('type') != 'tilelayer' or not l.get('data'):
                    continue
                if l.get('name') == 'collision':
                    continue
                g = l['data'][cy * l['width'] + cx] if 0 <= cx < l['width'] and 0 <= cy < l['height'] else 0
                if g in blocked:
                    return True
            return False

        spawns, doors, tables = [], [], {}
        for o in obj_layer.get('objects', []):
            t = o.get('type', '')
            p = props_of(o)
            if t not in KNOWN_TYPES:
                errors.append(f'{room_id}: type d\'objet inconnu {t!r}')
                continue
            if t == 'spawn':
                spawns.append(p.get('spawnId', ''))
                if is_blocked(o.get('x', 0), o.get('y', 0)):
                    errors.append(f'{room_id}: spawn {p.get("spawnId")!r} sur case bloquee')
            elif t == 'wild_spawn':
                creature = p.get('creatureId')
                if not isinstance(creature, str) or not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', creature):
                    errors.append(f'{room_id}: wild_spawn sans creatureId valide')
                if is_blocked(o.get('x', 0), o.get('y', 0)):
                    errors.append(f'{room_id}: wild_spawn {creature!r} sur case bloquee')
            elif t == 'door':
                doors.append((p.get('doorId'), p.get('targetRoom'), p.get('targetSpawn')))
                # régression : une porte doit avoir au moins une case voisine non bloquée
                dx, dy = o.get('x', 0), o.get('y', 0)
                voisins = [(dx + 32, dy), (dx - 32, dy), (dx, dy + 32), (dx, dy - 32)]
                if not any(not is_blocked(vx, vy) for vx, vy in voisins):
                    errors.append(f'{room_id}: porte {p.get("doorId")!r} entouree de murs (inatteignable)')
            elif t == 'table':
                tid = p.get('tableId', '')
                tables[tid] = {'kind': p.get('kind', 'free'), 'seats': 0, 'screen': False, 'room': room_id}
            elif t == 'seat':
                tid = p.get('tableId')
                if tid in tables:
                    tables[tid]['seats'] += 1
                if is_blocked(o.get('x', 0), o.get('y', 0)):
                    errors.append(f'{room_id}: siege {tid} side {p.get("side")} sur case bloquee')
            elif t == 'table_screen':
                tid = p.get('tableId')
                if tid in tables:
                    tables[tid]['screen'] = True
        maps[room_id] = {'spawns': spawns, 'doors': doors, 'tables': tables}

    all_tables = {}
    for room_id, data in maps.items():
        for d in data['doors']:
            did, target, tspawn = d
            if target not in maps:
                errors.append(f'{room_id}: porte {did!r} -> salle inconnue {target!r}')
            elif tspawn not in maps[target]['spawns']:
                errors.append(f'{room_id}: porte {did!r} -> spawn {tspawn!r} introuvable dans {target}')
        for tid, t in data['tables'].items():
            if not tid:
                errors.append(f'{room_id}: table sans tableId')
                continue
            if tid in all_tables:
                errors.append(f'tableId {tid!r} en double ({all_tables[tid]} et {room_id})')
            all_tables[tid] = room_id
            if not tid.startswith(room_id + ':'):
                errors.append(f'{room_id}: tableId {tid!r} devrait commencer par "{room_id}:"')
            want = 1 if t['kind'] == 'bot' else 2
            if t['seats'] != want:
                errors.append(f'{room_id}: table {tid} a {t["seats"]} siege(s), {want} attendu(s)')
            if not t['screen']:
                errors.append(f'{room_id}: table {tid} sans table_screen')
    for hub in ('hall', 'central_hall'):
        if hub in maps and 'default' not in maps[hub]['spawns']:
            errors.append(f'{hub}: aucun spawn "default"')

    # reciproque des portes
    for room_id, data in maps.items():
        for did, target, tspawn in data['doors']:
            if target in maps:
                back = [d for d in maps[target]['doors'] if d[1] == room_id]
                if not back:
                    errors.append(f'{room_id}: porte {did!r} vers {target} sans porte retour')

    if errors:
        print(f'{len(errors)} erreur(s):')
        for e in errors:
            print(' -', e)
        sys.exit(1)
    print(f'OK: {len(maps)} salle(s) valides ({sorted(maps)})')


if __name__ == '__main__':
    main()
