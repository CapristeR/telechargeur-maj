import { creerMov, marquerJpeg, creerPvtZip } from './live-photo.js';

const IPS = 30;
const GRAND_COTE = 1920;       // plus grand côté de la vidéo
const GRAND_COTE_PHOTO = 2868; // hauteur du plus grand écran d'iPhone
const FIXE_MIN = 0.5;          // marge avant l'image fixe

const $ = id => document.getElementById(id);
const video = $('video'), cadre = $('cadre'), form = $('form');
const nombre = (n, d = 2) => n.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const pair = n => Math.max(2, Math.round(n / 2) * 2);
const borner = (n, a, b) => Math.min(b, Math.max(a, n));

let fichier, urlVideo, urlZip, occupe = false, minuteur;

// ---------- réglages ----------

const reglages = () => {
  const choix = new FormData(form);
  return {
    debut: +$('debut').value,
    // Une vidéo plus courte que la durée demandée est prise en entier
    duree: Math.min(+choix.get('duree'), Math.floor(video.duration * IPS) / IPS),
    format: choix.get('format'),
    cadrage: $('cadrage').value / 100,
    fixe: +$('fixe').value,
  };
};

function ratio(format) {
  if (format === '9:16') return 9 / 16;
  if (format === 'original') return video.videoWidth / video.videoHeight;
  return Math.min(screen.width, screen.height) / Math.max(screen.width, screen.height);
}

function jauge(e) {
  e.style.setProperty('--p', `${(e.value - e.min) / (e.max - e.min || 1) * 100}%`);
}

function actualiser() {
  const r = reglages();
  $('debut').max = Math.max(0, video.duration - r.duree).toFixed(2);
  $('fixe').max = (r.duree - 1 / IPS).toFixed(4);
  const debut = +$('debut').value, fixe = +$('fixe').value;
  $('debutTexte').textContent = `${nombre(debut)} s à ${nombre(debut + r.duree)} s`;
  $('fixeTexte').textContent = `à ${nombre(fixe)} s`;

  const cible = ratio(r.format), source = video.videoWidth / video.videoHeight;
  cadre.style.setProperty('--ratio', cible);
  cadre.classList.toggle('ecran', r.format === 'ecran');
  const enLargeur = source > cible;
  $('champCadrage').hidden = Math.abs(source - cible) < 0.005;
  video.style.objectPosition = enLargeur ? `${r.cadrage * 100}% 50%` : `50% ${r.cadrage * 100}%`;
  cadre.style.touchAction = enLargeur ? 'pan-y' : 'none';
  for (const e of form.querySelectorAll('input[type=range]')) jauge(e);
}

// ---------- aperçu ----------

function lire() {
  video.currentTime = reglages().debut;
  video.play().catch(() => {});
}
function montrer(t) {
  video.pause();
  video.currentTime = t;
  clearTimeout(minuteur);
  minuteur = setTimeout(() => { if (!occupe) lire(); }, 900);
}
function boucle() {
  if (!video.paused && !occupe) {
    const { debut, duree } = reglages();
    if (video.currentTime >= debut + duree || video.currentTime < debut - 0.2) video.currentTime = debut;
  }
  requestAnimationFrame(boucle);
}
requestAnimationFrame(boucle);

const maintenant = new Date();
$('jour').textContent = maintenant.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
$('heure').textContent = maintenant.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
cadre.classList.add('ecran');
cadre.style.setProperty('--ratio', ratio('ecran'));

$('fichier').addEventListener('change', async e => {
  if (!e.target.files[0] || occupe) return;
  fichier = e.target.files[0];
  $('erreur').hidden = $('resultat').hidden = true;
  if (urlVideo) URL.revokeObjectURL(urlVideo);
  urlVideo = URL.createObjectURL(fichier);
  video.src = urlVideo;
  try {
    await new Promise((ok, ko) => { video.onloadeddata = ok; video.onerror = () => ko(); video.load(); });
    if (!(video.duration >= 0.7)) throw 0;
  } catch {
    return erreur('Cette vidéo est illisible ici, ou dure moins de 0,7 seconde.');
  }
  video.hidden = form.hidden = false;
  $('intro').hidden = true;
  cadre.classList.remove('vide');
  $('debut').max = video.duration;
  $('debut').value = 0;
  $('cadrage').value = 50;
  actualiser();
  $('fixe').value = reglages().duree / 2;
  actualiser();
  lire();
  e.target.value = '';
});

form.addEventListener('input', e => {
  if (e.target.name === 'duree') { actualiser(); $('fixe').value = reglages().duree / 2; }
  actualiser();
  $('resultat').hidden = true;
  const r = reglages();
  if (e.target.id === 'debut') montrer(r.debut);
  else if (e.target.id === 'fixe') montrer(r.debut + r.fixe);
  else if (e.target.name === 'duree') lire();
});
form.addEventListener('click', e => {
  const pas = e.target.dataset.pas;
  if (!pas) return;
  $('debut').value = +$('debut').value + +pas;
  $('debut').dispatchEvent(new Event('input', { bubbles: true }));
});

let prise;
cadre.addEventListener('pointerdown', e => {
  if (form.hidden || occupe || $('champCadrage').hidden) return;
  prise = { x: e.clientX, y: e.clientY, v: +$('cadrage').value };
  cadre.setPointerCapture(e.pointerId);
});
cadre.addEventListener('pointermove', e => {
  if (!prise) return;
  const l = cadre.clientWidth, h = cadre.clientHeight, source = video.videoWidth / video.videoHeight;
  const surplusX = h * source - l, surplusY = l / source - h;
  const delta = surplusX > surplusY ? (e.clientX - prise.x) / surplusX : (e.clientY - prise.y) / surplusY;
  $('cadrage').value = borner(prise.v - delta * 100, 0, 100);
  $('cadrage').dispatchEvent(new Event('input', { bubbles: true }));
});
for (const n of ['pointerup', 'pointercancel']) cadre.addEventListener(n, () => { prise = null; });

// ---------- lecture des images ----------

/** Donne, pour chaque instant demandé, une source que l'on peut dessiner sur un canvas. */
async function* imagesAux(instants) {
  let puits, premier = 0;
  try {
    const mb = await import('./lib/mediabunny.min.mjs');
    const entree = new mb.Input({ source: new mb.BlobSource(fichier), formats: mb.ALL_FORMATS });
    const piste = await entree.getPrimaryVideoTrack();
    if (piste && await piste.canDecode()) {
      premier = await piste.getFirstTimestamp();
      puits = new mb.CanvasSink(piste, { poolSize: 1 });
    }
  } catch (e) { console.warn('mediabunny', e); }

  if (puits) {
    for await (const r of puits.canvasesAtTimestamps(instants.map(t => Math.max(t, premier)))) {
      if (!r) throw new Error('image manquante dans la vidéo');
      yield r.canvas;
    }
    return;
  }
  // Repli : on déplace le lecteur image par image
  video.pause();
  for (const t of instants) {
    if (Math.abs(video.currentTime - t) > 1e-4) {
      const pret = new Promise(ok => {
        video.addEventListener('seeked', () => {
          const fin = setTimeout(ok, 80);
          video.requestVideoFrameCallback?.(() => { clearTimeout(fin); ok(); });
        }, { once: true });
      });
      video.currentTime = t;
      await pret;
    }
    yield video;
  }
}

// ---------- encodage ----------

async function configuration(largeur, hauteur, latencyMode) {
  if (!('VideoEncoder' in window)) return null;
  for (const codec of ['hvc1.1.6.L123.B0', 'hvc1.1.6.L120.B0', 'hev1.1.6.L123.B0']) {
    const c = { codec, width: largeur, height: hauteur, bitrate: 12e6, framerate: IPS, latencyMode, hevc: { format: 'hevc' } };
    try { if ((await VideoEncoder.isConfigSupported(c)).supported) return c; } catch { /* codec inconnu */ }
  }
  return null;
}

const COULEURS = [
  { bt709: 1, bt470bg: 5, smpte170m: 6 },
  { bt709: 1, smpte170m: 1, 'iec61966-2-1': 13 },
  { bt709: 1, bt470bg: 6, smpte170m: 6 },
];

async function encoder(r, avance, latencyMode) {
  const sl = video.videoWidth, sh = video.videoHeight, cible = ratio(r.format);
  const cl = Math.min(sl, sh * cible), ch = cl / cible;
  const enLargeur = sl / sh > cible;
  const cx = enLargeur ? (sl - cl) * r.cadrage : (sl - cl) / 2;
  const cy = enLargeur ? (sh - ch) / 2 : (sh - ch) * r.cadrage;
  // L'original n'est jamais agrandi ; les fonds d'écran sont toujours en 1920 de haut
  const grand = r.format === 'original' ? Math.min(GRAND_COTE, Math.max(cl, ch)) : GRAND_COTE;
  const largeur = pair(cible < 1 ? grand * cible : grand), hauteur = pair(cible < 1 ? grand : grand / cible);

  const config = await configuration(largeur, hauteur, latencyMode);
  if (!config) throw new Error('ce navigateur ne sait pas créer de vidéo HEVC. Ouvre la page dans Safari sur un iPhone à jour');

  const total = Math.round(r.duree * IPS);
  const imageCle = borner(Math.round(r.fixe * IPS), Math.ceil(FIXE_MIN * IPS), total - 1);
  const toile = (l, h) => {
    const c = document.createElement('canvas');
    c.width = l; c.height = h;
    const x = c.getContext('2d', { alpha: false });
    x.imageSmoothingQuality = 'high';
    return [c, x];
  };
  const [canvas, ctx] = toile(largeur, hauteur);

  const images = [];
  let hvcC, couleur, panne;
  const enc = new VideoEncoder({
    output(bloc, meta) {
      const data = new Uint8Array(bloc.byteLength);
      bloc.copyTo(data);
      images.push({ data, cle: bloc.type === 'key', t: bloc.timestamp });
      const d = meta?.decoderConfig;
      if (d?.description) {
        const s = d.description;
        hvcC = ArrayBuffer.isView(s) ? new Uint8Array(s.buffer, s.byteOffset, s.byteLength).slice() : new Uint8Array(s).slice();
        const e = d.colorSpace ?? {};
        couleur = [e.primaries, e.transfer, e.matrix].map((v, i) => COULEURS[i][v] ?? 1);
      }
    },
    error(e) { panne = e; },
  });

  let photo;
  try {
    enc.configure(config);
    // On vise le milieu de chaque image pour ne pas tomber sur la précédente à cause d'un arrondi
    const instants = Array.from({ length: total }, (_, i) => Math.min(r.debut + (i + 0.5) / IPS, video.duration - 0.001));
    let i = 0;
    for await (const source of imagesAux(instants)) {
      if (panne) throw panne;
      ctx.drawImage(source, cx, cy, cl, ch, 0, 0, largeur, hauteur);
      if (i === imageCle) {
        const f = Math.max(1, Math.min(GRAND_COTE_PHOTO, Math.max(cl, ch)) / Math.max(largeur, hauteur));
        const [grande, gx] = toile(pair(largeur * f), pair(hauteur * f));
        gx.drawImage(source, cx, cy, cl, ch, 0, 0, grande.width, grande.height);
        photo = await new Promise(ok => grande.toBlob(ok, 'image/jpeg', 0.95));
      }
      const image = new VideoFrame(canvas, { timestamp: Math.round(i * 1e6 / IPS), duration: Math.round(1e6 / IPS) });
      enc.encode(image, { keyFrame: i % IPS === 0 });
      image.close();
      i++;
      avance(i / total);
      while (enc.encodeQueueSize > 4 && !panne) await new Promise(ok => setTimeout(ok, 5));
    }
    await enc.flush();
    if (panne) throw panne;
  } finally {
    if (enc.state !== 'closed') enc.close();
  }
  if (!hvcC || !photo) throw new Error('l’encodeur n’a pas donné de vidéo complète');
  const enOrdre = images.length === total && images.every((im, k) => !k || im.t > images[k - 1].t);
  return { images, hvcC, couleur, largeur, hauteur, imageCle, photo, enOrdre };
}

form.addEventListener('submit', async e => {
  e.preventDefault();
  if (occupe) return;
  occupe = true;
  clearTimeout(minuteur);
  video.pause();
  form.inert = true;
  $('creer').hidden = true;
  $('erreur').hidden = $('resultat').hidden = true;
  $('travail').hidden = false;
  $('travail').scrollIntoView({ block: 'center' });
  const avance = v => {
    $('progres').value = v;
    $('etape').textContent = `Création de la Live Photo : ${Math.round(v * 100)} %`;
  };
  avance(0);
  try {
    const r = reglages();
    // iOS veut toutes les images dans l'ordre : second essai en temps réel si l'encodeur les réordonne
    let v = await encoder(r, avance, 'quality');
    if (!v.enOrdre) v = await encoder(r, avance, 'realtime');
    if (!v.enOrdre) throw new Error('l’encodeur a sauté ou déplacé des images');

    const date = new Date(), uuid = crypto.randomUUID().toUpperCase();
    const nom = `IMG_${String(Math.floor(Math.random() * 1e4)).padStart(4, '0')}`;
    const mov = creerMov({ ...v, ips: IPS, uuid, date });
    const jpeg = marquerJpeg(new Uint8Array(await v.photo.arrayBuffer()), uuid, date);
    const zip = new File([creerPvtZip({ nom, jpeg, mov, date })], `${nom}.pvt.zip`, { type: 'application/zip' });

    if (urlZip) URL.revokeObjectURL(urlZip);
    urlZip = URL.createObjectURL(zip);
    $('telecharger').href = urlZip;
    $('telecharger').download = zip.name;
    $('partager').hidden = !navigator.canShare?.({ files: [zip] });
    $('partager').onclick = () => navigator.share({ files: [zip] }).catch(() => {});
    $('resume').textContent = `${nombre(v.images.length / IPS, 1)} s, ${v.largeur} × ${v.hauteur}, ${nombre(zip.size / 1e6, 1)} Mo`;
    $('resultat').hidden = false;
    $('resultat').focus({ preventScroll: true });
    $('resultat').scrollIntoView({ block: 'start' });
  } catch (err) {
    console.error(err);
    erreur(`La création a échoué : ${err?.message || err}.`);
  } finally {
    occupe = false;
    form.inert = false;
    $('creer').hidden = false;
    $('travail').hidden = true;
    lire();
  }
});

function erreur(message) {
  $('erreur').textContent = message;
  $('erreur').hidden = false;
  $('erreur').scrollIntoView({ block: 'center' });
}
