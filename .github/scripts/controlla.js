// Controllo automatico delle segnalazioni dei punti (nessun intervento a mano).
// valuta() è pura: riceve titolo, testo e l'elenco dei punti, ritorna {esito, motivo, etichetta}.
const LARGHEZZA = 5775, ALTEZZA = 7900, VICINO = 60;
const LINK_OK = /^(www\.)?(youtube\.com|youtu\.be|twitch\.tv|clips\.twitch\.tv|imgur\.com|i\.imgur\.com|streamable\.com|tiktok\.com|vm\.tiktok\.com|instagram\.com|x\.com|twitter\.com|reddit\.com|medal\.tv|xbox\.com|gamerdvr\.com|github\.com|user-images\.githubusercontent\.com)$/i;

const parole = t => new Set((String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').match(/[a-z0-9]{4,}/g)) || []);

function leggi(testo) {
  if (!/SEGNALAZIONE PUNTO|POINT REPORT/i.test(testo)) return null;
  const c = {};
  const nomi = { nome: ['nome', 'name'], tipo: ['tipo', 'type'], posizione: ['posizione', 'position'], note: ['note', 'notes'], prova: ['prova', 'proof'] };
  for (const riga of String(testo).split(/\r?\n/)) {
    const m = riga.match(/^\s*([A-Za-zÀ-ÿ]+)\s*:\s*(.+)/);
    if (!m) continue;
    const k = m[1].toLowerCase();
    for (const [chiave, lista] of Object.entries(nomi)) if (lista.includes(k) && !(chiave in c)) c[chiave] = m[2].trim();
  }
  const pos = (c.posizione || '').match(/(-?\d+)\s*[,;]\s*(-?\d+)/);
  if (!c.nome || !pos) return null;
  c.x = +pos[1]; c.y = +pos[2];
  return c;
}

function linkNonAmmessi(testo) {
  const cattivi = [];
  for (const m of String(testo).matchAll(/https?:\/\/([^\s/<>)"']+)/gi)) if (!LINK_OK.test(m[1])) cattivi.push(m[1]);
  for (const m of String(testo).matchAll(/\b(discord\.gg|discord\.com\/invite|bit\.ly|t\.me)\/\S+/gi)) cattivi.push(m[1]);
  return cattivi;
}

function valuta(testo, punti) {
  const c = leggi(testo);
  if (!c) return { esito: 'chiudi', etichetta: 'non-valida', motivo: 'Questa non è una segnalazione fatta dal pulsante «Segnala un punto» della mappa (mancano nome o posizione). Usa il pulsante sul sito e riprova.' };
  if (c.nome.length > 120 || (c.note || '').length > 1500) return { esito: 'chiudi', etichetta: 'non-valida', motivo: 'Testo troppo lungo: scrivi nome e note in breve.' };
  const cattivi = linkNonAmmessi(testo);
  if (cattivi.length) return { esito: 'chiudi', etichetta: 'spam', motivo: 'Nella segnalazione ci sono link non ammessi (' + cattivi.slice(0, 3).join(', ') + '). Come prova sono ammessi solo video e foto (YouTube, Twitch, Imgur, TikTok…).' };
  if (!(c.x >= 0 && c.x <= LARGHEZZA && c.y >= 0 && c.y <= ALTEZZA)) return { esito: 'chiudi', etichetta: 'non-valida', motivo: 'La posizione è fuori dalla mappa. Sul sito tocca il punto giusto sulla mappa e rifai la segnalazione.' };
  const p = parole(c.nome);
  let migliore = null;
  for (const [nome, px, py] of punti) {
    const d = Math.hypot(px - c.x, py - c.y);
    if (d <= VICINO) {
      const pn = parole(nome);
      const comune = [...p].some(w => pn.has(w));
      if (comune || d <= 12 || !p.size) { if (!migliore || d < migliore.d) migliore = { d, nome }; }
    }
  }
  if (migliore) return { esito: 'chiudi', etichetta: 'gia-presente', motivo: 'Questo punto sulla mappa c\'è già: «' + migliore.nome + '». Grazie lo stesso!' };
  return { esito: 'tieni', etichetta: 'da-verificare', motivo: 'Segnalazione ricevuta: la controlliamo e, se è giusta, la aggiungiamo alla mappa. Grazie!', c };
}

module.exports = { valuta, leggi, VICINO };
