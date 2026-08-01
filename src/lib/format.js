const DATE_FMT = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
const DATE_COURTE = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: 'short' });
const DATE_HEURE = new Intl.DateTimeFormat('fr-FR', {
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});
const MOIS_AN = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });

const parse = (d) => {
  if (!d) return null;
  const date = d instanceof Date ? d : new Date(d);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const fmtDate = (d) => {
  const date = parse(d);
  return date ? DATE_FMT.format(date) : '—';
};

export const fmtDateCourte = (d) => {
  const date = parse(d);
  return date ? DATE_COURTE.format(date) : '—';
};

export const fmtDateHeure = (d) => {
  const date = parse(d);
  return date ? DATE_HEURE.format(date) : '—';
};

export const fmtMoisAn = (d) => {
  const date = parse(d);
  return date ? MOIS_AN.format(date) : '—';
};

export const fmtTaille = (o) => {
  if (!o) return '0 o';
  const k = 1024;
  const unites = ['o', 'Ko', 'Mo', 'Go'];
  const i = Math.min(Math.floor(Math.log(o) / Math.log(k)), unites.length - 1);
  return `${Math.round((o / k ** i) * 10) / 10} ${unites[i]}`;
};

/** Date du jour au format ISO court (yyyy-mm-dd), en heure locale. */
export const aujourdhui = () => {
  const d = new Date();
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 10);
};

/** Nombre de jours entre deux dates ISO (peut être négatif). */
export const joursEntre = (a, b) => {
  const da = parse(a);
  const db = parse(b);
  if (!da || !db) return null;
  return Math.round((db - da) / 86400000);
};

/** Libellé relatif : « dans 3 j », « il y a 2 j », « aujourd'hui ». */
export const relatif = (d) => {
  const n = joursEntre(aujourdhui(), d);
  if (n === null) return '—';
  if (n === 0) return "aujourd'hui";
  if (n === 1) return 'demain';
  if (n === -1) return 'hier';
  return n > 0 ? `dans ${n} j` : `il y a ${-n} j`;
};

/** Normalisation pour la recherche : minuscules, sans accents. */
export const norm = (s) =>
  (s ?? '')
    .toString()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

export const pluriel = (n, singulier, pluriel_) =>
  `${n} ${n > 1 ? pluriel_ ?? singulier + 's' : singulier}`;
