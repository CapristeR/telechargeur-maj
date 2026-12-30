// Fabrique une Live Photo (paquet .pvt zippé) à partir d'une photo JPEG et d'images HEVC.
//
// La photo et la vidéo portent le même identifiant (UUID), et une piste still-image-time indique
// quelle image de la vidéo correspond à la photo : c'est ce qui permet à Photos de les associer.
// Aucune donnée d'appareil photo n'est inventée : ni marque, ni modèle, ni relevé de capteur.
// iOS peut donc refuser d'animer le résultat en fond d'écran verrouillé.

const ECHELLE = 600; // unités de temps par seconde

// ---------- octets ----------

const texte = s => new TextEncoder().encode(s);
const u16 = (...v) => Uint8Array.from(v.flatMap(n => [n >> 8 & 255, n & 255]));
const u32 = (...v) => Uint8Array.from(v.flatMap(n => [n >>> 24, n >>> 16 & 255, n >>> 8 & 255, n & 255]));
const zeros = n => new Uint8Array(n);

function coller(...parties) {
  const sortie = new Uint8Array(parties.reduce((n, p) => n + p.length, 0));
  let i = 0;
  for (const p of parties) { sortie.set(p, i); i += p.length; }
  return sortie;
}

// ---------- MOV ----------

const boite = (type, ...contenu) => {
  const corps = coller(...contenu);
  return coller(u32(corps.length + 8), typeof type === 'number' ? u32(type) : texte(type), corps);
};
const pleine = (type, drapeaux, ...contenu) => boite(type, u32(drapeaux), ...contenu);
const pascal = s => coller(Uint8Array.of(s.length), texte(s));
const MATRICE = u32(0x10000, 0, 0, 0, 0x10000, 0, 0, 0, 0x40000000);

function doubles(...v) {
  const d = new DataView(new ArrayBuffer(v.length * 8));
  v.forEach((n, i) => d.setFloat64(i * 8, n));
  return new Uint8Array(d.buffer);
}

function piste({ id, date, duree, dureeMedia, taille = [0, 0], ref, montage, type, nom, entete, description, tables }) {
  return boite('trak',
    pleine('tkhd', 0x0f, u32(date, date, id, 0, duree), zeros(16), MATRICE, u32(taille[0] * 65536, taille[1] * 65536)),
    ref ? boite('tref', boite('cdsc', u32(ref))) : zeros(0),
    montage ? boite('edts', pleine('elst', 0, u32(montage.length), ...montage.map(m => u32(m[0], m[1], 0x10000)))) : zeros(0),
    boite('mdia',
      pleine('mdhd', 0, u32(date, date, ECHELLE, dureeMedia), u16(0x55c4, 0)),
      pleine('hdlr', 0, texte('mhlr'), texte(type), zeros(12), pascal(nom)),
      boite('minf',
        entete,
        pleine('hdlr', 0, texte('dhlr'), texte('alis'), zeros(12), pascal('Core Media Data Handler')),
        boite('dinf', pleine('dref', 0, u32(1), pleine('alis', 1))),
        boite('stbl', pleine('stsd', 0, u32(1), description), ...tables))));
}

const cle = (n, nom, ...suite) => boite(n, boite('keyd', texte('mdta' + nom)), ...suite);
const typeConnu = n => boite('dtyp', u32(0, n));
const mebx = (...cles) => boite('mebx', zeros(6), u16(1), boite('keys', ...cles));
const enteteMeta = () => boite('gmhd', pleine('gmin', 0, u16(0x40, 0x8000, 0x8000, 0x8000, 0, 0)));

function tables(nombre, pas, position, tailles) {
  return [
    pleine('stts', 0, u32(1, nombre, pas)),
    pleine('stsc', 0, u32(1, 1, nombre, 1)),
    typeof tailles === 'number' ? pleine('stsz', 0, u32(tailles, nombre)) : pleine('stsz', 0, u32(0, nombre, ...tailles)),
    pleine('stco', 0, u32(1, position)),
  ];
}

/**
 * images : [{ data: Uint8Array, cle: boolean }] en HEVC (format hvc1), dans l'ordre d'affichage
 * hvcC   : configuration du décodeur
 * couleur: [primaires, transfert, matrice] (codes QuickTime)
 */
export function creerMov({ images, hvcC, largeur, hauteur, ips, imageCle, uuid, date = new Date(), couleur = [1, 1, 1] }) {
  const n = images.length, pas = ECHELLE / ips, duree = n * pas, cleT = imageCle * pas;
  const d = Math.floor(date.getTime() / 1000) + 2082844800; // QuickTime compte depuis 1904
  const fixe = coller(boite(1, Uint8Array.of(255)), boite(2, doubles(1, 0, 0, 0, 1, 0, 0, 0, 1)));

  const ftyp = boite('ftyp', texte('qt  '), u32(0), texte('qt  '));
  const debut = ftyp.length + 8;
  const video = coller(...images.map(i => i.data));
  const mdat = boite('mdat', video, fixe);

  const hvc1 = boite('hvc1',
    zeros(6), u16(1), zeros(16), u16(largeur, hauteur), u32(0x480000, 0x480000, 0), u16(1), zeros(32), u16(24, 0xffff),
    boite('hvcC', hvcC),
    boite('colr', texte('nclc'), u16(...couleur)));

  const cles = images.flatMap((im, i) => im.cle ? [i + 1] : []);

  const pVideo = piste({
    id: 1, date: d, duree, dureeMedia: duree, taille: [largeur, hauteur], type: 'vide', nom: 'Core Media Video',
    entete: pleine('vmhd', 1, zeros(8)), description: hvc1,
    tables: [...tables(n, pas, debut, images.map(i => i.data.length)), pleine('stss', 0, u32(cles.length, ...cles))],
  });
  const pFixe = piste({
    id: 2, date: d, duree: cleT + 1, dureeMedia: 1, ref: 1, montage: [[cleT, -1], [1, 0]],
    type: 'meta', nom: 'Core Media Metadata', entete: enteteMeta(),
    description: mebx(
      cle(1, 'com.apple.quicktime.still-image-time', typeConnu(0x41)),
      cle(2, 'com.apple.quicktime.live-photo-still-image-transform', typeConnu(0x53))),
    tables: tables(1, 1, debut + video.length, fixe.length),
  });

  const meta = boite('meta',
    pleine('hdlr', 0, zeros(4), texte('mdta'), zeros(13)),
    pleine('keys', 0, u32(1), boite('mdta', texte('com.apple.quicktime.content.identifier'))),
    boite('ilst', boite(1, boite('data', u32(1, 0), texte(uuid)))));
  const mvhd = pleine('mvhd', 0, u32(d, d, ECHELLE, duree, 0x10000), u16(0x100), zeros(10), MATRICE, zeros(24), u32(3));

  return coller(ftyp, mdat, boite('moov', mvhd, pVideo, pFixe, meta));
}

// ---------- JPEG ----------

const deux = n => String(n).padStart(2, '0');

/** Remplace l'EXIF du JPEG par un EXIF minimal qui porte l'UUID. */
export function marquerJpeg(jpeg, uuid, date = new Date()) {
  const quand = texte(`${date.getFullYear()}:${deux(date.getMonth() + 1)}:${deux(date.getDate())} ` +
    `${deux(date.getHours())}:${deux(date.getMinutes())}:${deux(date.getSeconds())}\0`);
  const id = texte(uuid + '\0');
  // Champ « Apple iOS », tag 17 : le seul endroit où Photos lit l'identifiant d'une Live Photo
  const note = coller(texte('Apple iOS\0'), u16(1), texte('MM'), u16(1), u16(0x11, 2), u32(id.length, 32), u32(0), id);
  // IFD0 en 8 (1 entrée, 18 octets), IFD Exif en 26 (2 entrées, 30 octets), valeurs à partir de 56
  const oDate = 56, oNote = oDate + quand.length;
  const tiff = coller(
    texte('MM'), u16(42), u32(8),
    u16(1), u16(0x8769, 4), u32(1, 26), u32(0),
    u16(2), u16(0x9003, 2), u32(quand.length, oDate), u16(0x927c, 7), u32(note.length, oNote), u32(0),
    quand, note);
  const exif = coller(texte('Exif\0\0'), tiff);

  const garde = [];
  let p = 2;
  if (jpeg[0] !== 0xff || jpeg[1] !== 0xd8) throw new Error('Image fixe illisible');
  while (jpeg[p + 1] !== 0xda) {
    if (jpeg[p] !== 0xff || p + 4 > jpeg.length) throw new Error('Image fixe illisible');
    const m = jpeg[p + 1], long = jpeg[p + 2] << 8 | jpeg[p + 3];
    // On garde tout (dont le profil couleur, APP2), sauf l'ancien EXIF ou XMP et les commentaires
    if (m !== 0xe1 && m !== 0xfe) garde.push(jpeg.subarray(p, p + 2 + long));
    p += 2 + long;
  }
  return coller(Uint8Array.of(0xff, 0xd8, 0xff, 0xe1), u16(exif.length + 2), exif, ...garde, jpeg.subarray(p));
}

// ---------- ZIP (sans compression) ----------

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ n >>> 1 : n >>> 1;
  return n >>> 0;
});
function crc32(octets) {
  let c = 0xffffffff;
  for (const o of octets) c = CRC[(c ^ o) & 255] ^ c >>> 8;
  return (c ^ 0xffffffff) >>> 0;
}

const PLIST = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
\t<key>PFVideoComplementMetadataVersionKey</key>
\t<string>1</string>
</dict>
</plist>
`;

/** Paquet NOM.pvt (photo + vidéo + plist) dans un ZIP, que Fichiers ouvre comme une seule Live Photo. */
export function creerPvtZip({ nom, jpeg, mov, date = new Date() }) {
  const heure = date.getHours() << 11 | date.getMinutes() << 5 | date.getSeconds() >> 1;
  const jour = date.getFullYear() - 1980 << 9 | date.getMonth() + 1 << 5 | date.getDate();
  const le = (taille, ...v) => Uint8Array.from(v.flatMap(n => Array.from({ length: taille }, (_, i) => n >>> 8 * i & 255)));
  const fichiers = [
    [`${nom}.pvt/`, zeros(0)],
    [`${nom}.pvt/${nom}.JPG`, jpeg],
    [`${nom}.pvt/${nom}.MOV`, mov],
    [`${nom}.pvt/metadata.plist`, texte(PLIST)],
  ];
  const locaux = [], index = [];
  let position = 0;
  for (const [chemin, data] of fichiers) {
    const c = texte(chemin), dossier = chemin.endsWith('/');
    const commun = coller(le(2, 20, 0, 0, heure, jour), le(4, crc32(data), data.length, data.length), le(2, c.length, 0));
    const local = coller(le(4, 0x04034b50), commun, c);
    index.push(le(4, 0x02014b50), le(2, 0x0314), commun, le(2, 0, 0, 0),
      le(4, (dossier ? 0o40755 : 0o100644) * 65536 + (dossier ? 16 : 0), position), c);
    locaux.push(local, data);
    position += local.length + data.length;
  }
  const central = coller(...index);
  return coller(...locaux, central, le(4, 0x06054b50), le(2, 0, 0, fichiers.length, fichiers.length), le(4, central.length, position), le(2, 0));
}
