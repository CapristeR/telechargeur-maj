const DUREE = 3;
const NOM = 'extrait-3s.mp4'; // le raccourci reconnaît ce nom et saute son menu

const $ = id => document.getElementById(id);
const video = $('video'), cadre = $('cadre'), form = $('form'), film = $('film');
const nombre = (n, d = 2) => n.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
const pair = n => Math.max(2, Math.floor(n / 2) * 2);
const borner = (n, a, b) => Math.min(b, Math.max(a, n));

let fichier, mb, piste, debut = 0, urlVideo, urlClip, occupe = false, minuteur, pps = 60, defilementVoulu = -1;

const duree = () => Math.min(DUREE, video.duration);
const finMax = () => Math.max(0, video.duration - duree());

function instant(s) {
  const c = Math.round(s * 100);
  return `${Math.floor(c / 6000)}:${String(Math.floor(c / 100) % 60).padStart(2, '0')},${String(c % 100).padStart(2, '0')}`;
}

// ---------- cadrage ----------

const format = () => new FormData(form).get('format');
function ratio(f) {
  if (f === '9:16') return 9 / 16;
  if (f === 'original') return video.videoWidth / video.videoHeight;
  return Math.min(screen.width, screen.height) / Math.max(screen.width, screen.height);
}

/** Zone gardée, en pixels de la vidéo : on recadre sans jamais redimensionner. */
function zone() {
  const l = video.videoWidth, h = video.videoHeight, cible = ratio(format());
  if (Math.abs(l / h - cible) < 0.005) return null;
  const width = pair(Math.min(l, h * cible)), height = pair(Math.min(h, l / cible)), c = $('cadrage').value / 100;
  return { left: Math.round((l - width) * c), top: Math.round((h - height) * c), width, height };
}

function jauge(e) {
  e.style.setProperty('--p', `${(e.value - e.min) / (e.max - e.min || 1) * 100}%`);
}

function afficher() {
  const f = format(), z = zone(), c = $('cadrage').value;
  $('debutTexte').textContent = `${instant(debut)} à ${instant(debut + duree())}`;
  cadre.style.setProperty('--ratio', ratio(f));
  cadre.classList.toggle('ecran', f === 'ecran');
  cadre.style.touchAction = z && z.height === pair(video.videoHeight) ? 'pan-y' : z ? 'none' : 'auto';
  $('champCadrage').hidden = !z;
  video.style.objectPosition = `${c}% ${c}%`;
  jauge($('debut'));
  jauge($('cadrage'));
}

// ---------- début de l'extrait ----------

function placer(t, origine) {
  debut = borner(t, 0, finMax());
  if (origine !== 'curseur') $('debut').value = debut;
  if (origine !== 'film') film.scrollLeft = defilementVoulu = debut * pps;
  afficher();
  $('resultat').hidden = true;
  video.pause();
  video.currentTime = debut;
  clearTimeout(minuteur);
  minuteur = setTimeout(lire, 600);
}
function lire() {
  if (occupe) return;
  video.currentTime = debut;
  video.play().catch(() => {});
}
(function boucle() {
  if (!video.paused && !occupe && video.currentTime >= debut + duree() - 0.02) video.currentTime = debut;
  requestAnimationFrame(boucle);
})();
video.addEventListener('ended', () => lire());

$('debut').addEventListener('input', e => placer(+e.target.value, 'curseur'));
film.addEventListener('scroll', () => {
  // Un défilement demandé par le code ne doit pas modifier le début
  if (Math.abs(film.scrollLeft - defilementVoulu) < 1.5) return;
  defilementVoulu = -1;
  placer(film.scrollLeft / pps, 'film');
});
form.addEventListener('click', e => { if (e.target.dataset.pas) placer(debut + +e.target.dataset.pas); });

// ---------- film : une vue par seconde, chargée quand elle devient visible ----------

let puits, file = [], enCours = false;
const oeil = new IntersectionObserver(entrees => {
  for (const { target, isIntersecting } of entrees) {
    if (isIntersecting) file.push(target);
    else file = file.filter(v => v !== target);
  }
  dessiner();
}, { root: film, rootMargin: '0px 120px' });

async function dessiner() {
  if (enCours || !puits) return;
  enCours = true;
  while (file.length && !occupe) {
    const vue = file.shift(), source = puits;
    try {
      const r = await source.getCanvas(+vue.dataset.t);
      if (r && source === puits) { vue.getContext('2d').drawImage(r.canvas, 0, 0); oeil.unobserve(vue); }
    } catch { break; }
  }
  enCours = false;
}

function deroulerFilm() {
  pps = Math.min(60, film.clientWidth * 0.6 / DUREE);
  const bande = film.parentElement;
  bande.style.setProperty('--pps', `${pps}px`);
  bande.style.setProperty('--fenetre', `${duree() * pps}px`);
  $('vues').style.width = `${video.duration * pps}px`;
  oeil.disconnect();
  file = [];
  $('vues').replaceChildren(...Array.from({ length: Math.ceil(video.duration) }, (_, t) => {
    const c = document.createElement('canvas');
    c.width = c.height = 120;
    c.dataset.t = t;
    return c;
  }));
  for (const c of $('vues').children) oeil.observe(c);
}
addEventListener('resize', () => { if (!form.hidden) { deroulerFilm(); placer(debut); } });

// ---------- choix de la vidéo ----------

const maintenant = new Date();
$('jour').textContent = maintenant.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
$('heure').textContent = maintenant.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

$('fichier').addEventListener('change', async e => {
  const choisi = e.target.files[0];
  e.target.value = '';
  if (!choisi || occupe) return;
  fichier = choisi;
  $('erreur').hidden = $('resultat').hidden = true;
  if (urlVideo) URL.revokeObjectURL(urlVideo);
  video.src = urlVideo = URL.createObjectURL(fichier);
  puits = null;
  try {
    await new Promise((ok, ko) => { video.onloadeddata = ok; video.onerror = ko; video.load(); });
    mb = await import('./lib/mediabunny.min.mjs');
    piste = await new mb.Input({ source: new mb.BlobSource(fichier), formats: mb.ALL_FORMATS }).getPrimaryVideoTrack();
    if (!piste || !await piste.canDecode()) throw new Error('codec non pris en charge');
  } catch (err) {
    console.error(err);
    form.hidden = true;
    return erreur('Cette vidéo ne peut pas être lue ici.');
  }
  puits = new mb.CanvasSink(piste, { width: 120, height: 120, fit: 'cover', poolSize: 1 });
  video.hidden = form.hidden = false;
  $('intro').textContent = `Vidéo reçue : ${video.videoWidth} × ${video.videoHeight}`;
  cadre.classList.remove('vide');
  $('debut').max = finMax();
  $('cadrage').value = 50;
  deroulerFilm();
  placer(0);
});

form.addEventListener('input', e => {
  if (e.target.id === 'debut') return;
  $('resultat').hidden = true;
  afficher();
});

let prise;
cadre.addEventListener('pointerdown', e => {
  if (form.hidden || occupe || !zone()) return;
  prise = { x: e.clientX, y: e.clientY, v: +$('cadrage').value };
  cadre.setPointerCapture(e.pointerId);
});
cadre.addEventListener('pointermove', e => {
  if (!prise) return;
  const l = cadre.clientWidth, h = cadre.clientHeight, source = video.videoWidth / video.videoHeight;
  const enLargeur = source > l / h;
  const delta = enLargeur ? (e.clientX - prise.x) / (h * source - l) : (e.clientY - prise.y) / (l / source - h);
  $('cadrage').value = borner(prise.v - delta * 100, 0, 100);
  $('cadrage').dispatchEvent(new Event('input', { bubbles: true }));
});
for (const n of ['pointerup', 'pointercancel']) cadre.addEventListener(n, () => { prise = null; });

// ---------- extrait ----------

async function couper(avance) {
  const crop = zone();
  const width = crop?.width ?? video.videoWidth, height = crop?.height ?? video.videoHeight;
  const quality = mb.QUALITY_VERY_HIGH;
  const codec = await mb.getFirstEncodableVideoCodec(['hevc', 'avc', 'vp9'], { width, height, quality });
  if (!codec) throw new Error('ce navigateur ne sait pas encoder cette vidéo. Ouvre la page dans Safari sur un iPhone à jour');

  const output = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target: new mb.BufferTarget() });
  const conversion = await mb.Conversion.init({
    input: new mb.Input({ source: new mb.BlobSource(fichier), formats: mb.ALL_FORMATS }),
    output,
    trim: { start: debut, end: debut + duree() },
    copy: false, // une copie directe ne commencerait pas exactement à l'image choisie
    // Ni largeur ni fréquence : la vidéo garde celles d'origine
    video: (_, n) => n === 1 ? { codec, quality, allowTransformationMetadata: false, ...(crop && { crop }) } : { discard: true },
    showWarnings: false,
  });
  if (!conversion.isValid || !conversion.utilizedTracks.some(p => p.type === 'video')) throw new Error('cette vidéo ne peut pas être découpée ici');
  conversion.onProgress = avance;
  await conversion.execute();
  const muet = conversion.discardedTracks.some(d => d.track.type === 'audio');
  return { clip: new File([output.target.buffer], NOM, { type: 'video/mp4' }), width, height, muet };
}

form.addEventListener('submit', async e => {
  e.preventDefault();
  if (occupe) return;
  occupe = true;
  clearTimeout(minuteur);
  video.pause();
  form.inert = true;
  $('creer').hidden = $('erreur').hidden = $('resultat').hidden = true;
  $('travail').hidden = false;
  $('travail').scrollIntoView({ block: 'center' });
  const avance = v => {
    $('progres').value = v;
    $('etape').textContent = `Création de l’extrait : ${Math.round(v * 100)} %`;
  };
  avance(0);
  try {
    const { clip, width, height, muet } = await couper(avance);
    if (urlClip) URL.revokeObjectURL(urlClip);
    $('telecharger').href = urlClip = URL.createObjectURL(clip);
    $('telecharger').download = NOM;
    $('partager').hidden = !navigator.canShare?.({ files: [clip] });
    $('partager').onclick = () => navigator.share({ files: [clip] }).catch(() => {});
    $('resume').textContent = `${nombre(duree(), 1)} s, ${width} × ${height}, ${nombre(clip.size / 1e6, 1)} Mo${muet ? ', sans le son' : ''}`;
    $('resultat').hidden = false;
    $('resultat').focus({ preventScroll: true });
    $('resultat').scrollIntoView({ block: 'end' });
  } catch (err) {
    console.error(err);
    erreur(`La création a échoué : ${err?.message || err}.`);
  } finally {
    occupe = false;
    form.inert = false;
    $('creer').hidden = false;
    $('travail').hidden = true;
    lire();
    dessiner();
  }
});

function erreur(message) {
  $('erreur').textContent = message;
  $('erreur').hidden = false;
  $('erreur').scrollIntoView({ block: 'center' });
}
