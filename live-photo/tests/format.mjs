// Vérifie le format produit, sans navigateur : node live-photo/tests/format.mjs SORTIE
// Prend une vidéo HEVC fabriquée par ffmpeg et écrit photo, vidéo et zip dans SORTIE.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { creerMov, marquerJpeg, creerPvtZip } from '../live-photo.js';

const dir = process.argv[2];
mkdirSync(dir, { recursive: true });
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);
ff('-f', 'lavfi', '-i', 'testsrc2=s=886x1920:r=30:d=3', '-c:v', 'libx265', '-pix_fmt', 'yuv420p', '-tag:v', 'hvc1',
  '-x265-params', 'bframes=0:keyint=30:log-level=error', `${dir}/src.mp4`);
ff('-ss', '1.5', '-i', `${dir}/src.mp4`, '-frames:v', '1', `${dir}/src.jpg`);

// Relit la configuration et les images du MP4
const mp4 = readFileSync(`${dir}/src.mp4`);
const paquets = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v',
  '-show_entries', 'packet=pos,size,flags', '-of', 'json', `${dir}/src.mp4`])).packets;
const images = paquets.map(p => ({ data: new Uint8Array(mp4.subarray(+p.pos, +p.pos + +p.size)), cle: p.flags.startsWith('K') }));
const h = mp4.indexOf('hvcC');
const hvcC = new Uint8Array(mp4.subarray(h + 4, h - 4 + mp4.readUInt32BE(h - 4)));

const uuid = '3F2504E0-4F89-41D3-9A0C-0305E82C3301', date = new Date(2026, 11, 29, 12, 34, 56);
const mov = creerMov({ images, hvcC, largeur: 886, hauteur: 1920, ips: 30, imageCle: 45, uuid, date });
const jpeg = marquerJpeg(new Uint8Array(readFileSync(`${dir}/src.jpg`)), uuid, date);
writeFileSync(`${dir}/IMG_0001.MOV`, mov);
writeFileSync(`${dir}/IMG_0001.JPG`, jpeg);
writeFileSync(`${dir}/live.pvt.zip`, creerPvtZip({ nom: 'IMG_0001', jpeg, mov, date }));
// Images HEVC réutilisées par l'essai de la page, dont le navigateur ne sait pas encoder en HEVC
writeFileSync(`${dir}/flux.json`, JSON.stringify({
  hvcC: Buffer.from(hvcC).toString('base64'),
  images: images.map(i => ({ cle: i.cle, data: Buffer.from(i.data).toString('base64') })),
}));
