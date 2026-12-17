#!/usr/bin/env python3
"""Import de planches GAMMA dans le depot, par empreinte SHA-256 (jamais par nom).

Usage: python tools/import_planches.py <dossier_source_GAMMA> <zone>
  zone = ex. "parc", "central", "temple-linux", ... -> assets-src/planches-violettes/2026-12-16/<zone>/

- copie chaque image (>= 2 Ko) si son contenu n'est pas deja dans le depot (union des blobs git) ;
- originaux GAMMA jamais modifies/deplaces ;
- met a jour tools/planches_16dec_sources.json : [zone, usage?, nom, sha256, deja_dans_git?].
"""
import hashlib, json, os, subprocess, sys
from pathlib import Path

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def git_blob_sha(data: bytes) -> str:
    h = hashlib.sha1()
    h.update(b'blob %d\0' % len(data))
    h.update(data)
    return h.hexdigest()


def tracked_blobs() -> dict:
    tracked = {}
    for scope in (['git', 'ls-files', '-s'],):
        out = subprocess.run(scope, cwd=ROOT, capture_output=True, text=True).stdout
        for line in out.splitlines():
            parts = line.split('\t')
            tracked[parts[0].split()[1]] = parts[1]
    # union de toutes les branches distantes (les sources deja importees ailleurs comptent)
    refs = subprocess.run(['git', 'for-each-ref', '--format=%(refname)', 'refs/remotes/origin'],
                          cwd=ROOT, capture_output=True, text=True).stdout.split()
    for ref in refs:
        out = subprocess.run(['git', 'ls-tree', '-r', ref], cwd=ROOT, capture_output=True, text=True).stdout
        for line in out.splitlines():
            meta, path = line.split('\t')
            tracked[meta.split()[2]] = f'{ref}:{path}'
    return tracked


def main():
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    src_dir, zone = sys.argv[1], sys.argv[2]
    if not os.path.isdir(src_dir):
        raise SystemExit(f'dossier introuvable: {src_dir}')
    out_dir = os.path.join(ROOT, 'assets-src', 'planches-violettes', '2026-12-16', zone)
    os.makedirs(out_dir, exist_ok=True)
    tracked = tracked_blobs()
    log_path = os.path.join(ROOT, 'tools', 'planches_16dec_sources.json')
    log = json.load(open(log_path, encoding='utf-8')) if os.path.exists(log_path) else []
    n_new = n_dup = 0
    for f in sorted(os.listdir(src_dir)):
        p = os.path.join(src_dir, f)
        if not os.path.isfile(p) or os.path.getsize(p) < 2000:
            continue
        data = open(p, 'rb').read()
        sha = hashlib.sha256(data).hexdigest()
        entry = {'zone': zone, 'nom': f, 'sha256': sha, 'taille': len(data)}
        if git_blob_sha(data) in tracked:
            entry['deja_dans_git'] = tracked[git_blob_sha(data)]
            n_dup += 1
        else:
            entry['fichier'] = Path(os.path.relpath(os.path.join(out_dir, f), ROOT)).as_posix()
            import shutil
            shutil.copy2(p, os.path.join(out_dir, f))
            n_new += 1
        log = [e for e in log if not (e.get('zone') == zone and e.get('nom') == f)]
        log.append(entry)
        print(('deja ' if 'deja_dans_git' in entry else 'NEW  ') + f + '  ' + sha[:12])
    with open(log_path, 'w', encoding='utf-8') as fh:
        json.dump(log, fh, ensure_ascii=False, indent=1)
    print(f'--- {n_new} nouveau(x), {n_dup} doublon(s) -> {out_dir}')


if __name__ == '__main__':
    main()
