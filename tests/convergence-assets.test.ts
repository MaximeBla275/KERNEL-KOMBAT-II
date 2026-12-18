import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { expect, it } from 'vitest';
import { parseManifest } from '../src/shared/spritesManifest';
import { roomMusic } from '../src/shared/world/roomMusic';

it('conserve les dix-huit variantes importées octet pour octet et rejoue la musique des cartes', () => {
  const sources = JSON.parse(readFileSync('tools/audio_17dec_sources.json', 'utf8')) as {
    fichiers: { fichier: string; sha256: string; taille: number }[];
  };
  expect(sources.fichiers).toHaveLength(18);
  for (const track of sources.fichiers) {
    const data = readFileSync(track.fichier);
    expect(data.length, track.fichier).toBe(track.taille);
    expect(createHash('sha256').update(data).digest('hex'), track.fichier).toBe(track.sha256);
  }
  expect(readdirSync('public/assets/audio').filter(f => f.endsWith('.mp3'))).toHaveLength(26);
  for (const file of readdirSync('public/assets/maps').filter(f => f.endsWith('.tmj'))) {
    const { properties } = JSON.parse(readFileSync('public/assets/maps/' + file, 'utf8'));
    expect(roomMusic(file.slice(0, -4)), file).toBe(properties.find((p: { name: string }) => p.name === 'music').value);
  }
});

it('la borne jouable du Hall utilise bien un atlas avec alpha et un cadre de repos', () => {
  const dir = 'public/assets/sprites/borne_arcade/';
  const atlas = parseManifest(JSON.parse(readFileSync(dir + 'borne_arcade.json', 'utf8')));
  expect(atlas.frames[atlas.tags.idle.from]).toMatchObject({ w: 256, h: 256 });
  const image = readFileSync(dir + atlas.image);
  expect(image[25]).toBe(6); // PNG RGBA
  const hall = JSON.parse(readFileSync('public/assets/maps/hall.tmj', 'utf8'));
  const arcades = hall.layers.flatMap((l: { objects?: { type: string }[] }) => l.objects ?? []).filter((o: { type: string }) => o.type === 'arcade');
  expect(arcades).toHaveLength(1);
  expect(arcades[0]).toMatchObject({ x: 160, y: 96, width: 48, height: 48 });
});
