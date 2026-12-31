const sl = String.fromCharCode(47);
const lt = String.fromCharCode(60);
const hostScript = "script.google" + ".com";
const API_URL = "https:" + sl + sl + hostScript + sl + "macros" + sl + "s" + sl + "AKfycbwM-xYOK3Dd8qm7GRziP5lGgC8LOm1QuXZiqxJoW5AeEunMqy1em6tu0V3DPsb-89Az" + sl + "exec";
const CLIENT_VERSION = "2.1";

function controllaVersioneApp(serverVersion) {
  if (serverVersion && serverVersion !== CLIENT_VERSION) {
    const banner = document.getElementById('updateBanner');
    if (banner) banner.classList.remove('hidden');
  }
}

async function eseguiUpgradeApp() {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (let r of regs) await r.unregister();
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      for (let k of keys) await caches.delete(k);
    }
  } catch (e) {}
  // Svuota solo la cache dati ma mantiene email e token di accesso!
  localStorage.removeItem('invictus_public_cache');
  localStorage.removeItem('invictus_cache');
  window.location.href = window.location.pathname + '?v=' + new Date().getTime();
}

let appData = null;
let publicData = null;
let categoriaAttiva = "Pulcini";
let annataFiltroCat = "";
let deferredPrompt = null;

function calcolaMappaCategorie() {
  const oggi = new Date();
  const annoInizioStagione = oggi.getMonth() >= 6 ? oggi.getFullYear() : oggi.getFullYear() - 1;
  return {
    "Allievi": new Array(String(annoInizioStagione - 16), String(annoInizioStagione - 15)),
    "Giovanissimi": new Array(String(annoInizioStagione - 14), String(annoInizioStagione - 13)),
    "Esordienti": new Array(String(annoInizioStagione - 12), String(annoInizioStagione - 11)),
    "Pulcini": new Array(String(annoInizioStagione - 10), String(annoInizioStagione - 9), String(annoInizioStagione - 8))
  };
}

const MAPPA_CATEGORIE = calcolaMappaCategorie();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js');
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
});

function gestisciInstallazione() {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(() => { deferredPrompt = null; });
    return;
  }
  const guide = document.getElementById('iosInstallGuide');
  if (guide) guide.classList.toggle('hidden');
}

window.onload = function() {
  new Array('Pulcini', 'Esordienti', 'Giovanissimi', 'Allievi').forEach(cat => {
    const el = document.getElementById('lbl' + cat);
    if (el) el.textContent = '(' + MAPPA_CATEGORIE[cat].map(a => a.slice(-2)).join('-') + ')';
  });

  if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true) {
    const ib = document.getElementById('installBar');
    if (ib) ib.classList.add('hidden');
  }

  const cachedPub = localStorage.getItem('invictus_public_cache');
  if (cachedPub) {
    try { publicData = JSON.parse(cachedPub); } catch (e) {}
  }
  caricaDatiPubblici();
};

async function chiamaServer(payload) {
  const response = await fetch(API_URL, { method: "POST", body: JSON.stringify(payload) });
  return await response.json();
}

async function caricaDatiPubblici() {
  try {
    const res = await chiamaServer({ azione: "datiPubblici" });
    if (res.success) {
      controllaVersioneApp(res.appVersion);
      publicData = res;
      localStorage.setItem('invictus_public_cache', JSON.stringify(res));
      if (!document.getElementById('viewOrganigramma').classList.contains('hidden')) renderOrganigramma();
      if (!document.getElementById('viewCategorie').classList.contains('hidden')) renderCategorie();
    }
  } catch (e) {}
}

function nascondiTutteLeViste() {
  new Array('viewHome', 'viewOrganigramma', 'viewCategorie', 'viewComunicazioni', 'viewCostruzione', 'viewLogin', 'viewApp').forEach(id => {
    document.getElementById(id).classList.add('hidden');
  });
}

function vaiAHome() {
  nascondiTutteLeViste();
  document.body.classList.add('home-mode');
  document.getElementById('topHeader').classList.add('hidden');
  document.getElementById('viewHome').classList.remove('hidden');
}

function apriSezione(sezione) {
  nascondiTutteLeViste();
  document.body.classList.remove('home-mode');
  document.getElementById('topHeader').classList.remove('hidden');
  document.getElementById('btnLogout').classList.add('hidden');

  if (sezione === 'organigramma') {
    document.getElementById('viewOrganigramma').classList.remove('hidden');
    renderOrganigramma();
  } else if (sezione === 'categorie') {
    document.getElementById('viewCategorie').classList.remove('hidden');
    selezionaCategoria(categoriaAttiva);
  } else if (sezione === 'comunicazioni') {
    document.getElementById('viewComunicazioni').classList.remove('hidden');
  } else if (sezione === 'costruzione1' || sezione === 'costruzione2') {
    document.getElementById('viewCostruzione').classList.remove('hidden');
  } else if (sezione === 'anagrafica') {
    apriAnagrafica();
  }
}

function renderOrganigramma() {
  const q = (document.getElementById('searchOrgInput').value || '').toLowerCase();
  document.getElementById('clearSearchOrg').classList.toggle('hidden', !q);
  const container = document.getElementById('listaOrganigramma');
  if (!publicData || !publicData.staff) {
    container.innerHTML = lt + 'p style="text-align:center; color:var(--muted);">Caricamento organigramma in corso...' + lt + '/p>';
    return;
  }
  const filtrati = publicData.staff.filter(s => {
    const qual = s.qualifica || '';
    return s.nome.toLowerCase().includes(q) || qual.toLowerCase().includes(q);
  });
  if (filtrati.length === 0) {
    container.innerHTML = lt + 'p style="text-align:center; color:var(--muted);">Nessun membro trovato.' + lt + '/p>';
    return;
  }
  container.innerHTML = filtrati.map(s => {
    const iniziali = s.nome.split(' ').slice(0, 2).map(p => p.at(0)).join('');
    const avatarHtml = s.urlFoto ? lt + 'img src="' + s.urlFoto + '" class="athlete-photo" alt="">' : lt + 'div class="athlete-avatar">' + iniziali + lt + '/div>';
    const contattiHtml = formattaContattoCompleto(s.telefono, s.telefono, s.email);
    const qualifica = s.qualifica || '';
    return lt + 'div class="card">' +
      lt + 'div class="card-header">' +
        lt + 'div class="athlete-identity">' + avatarHtml +
          lt + 'div>' +
            lt + 'h3 class="card-title">' + s.nome + lt + '/h3>' +
            (s.email ? lt + '<div style="font-size:0.8rem; color:var(--muted);">' + s.email + lt + '/div>' : '') +
          lt + '/div>' +
        lt + '/div>' +
        (qualifica ? lt + '<span class="badge b-year">' + qualifica + lt + '/span>' : '') +
      lt + '/div>' +
      ((s.telefono || s.email) ? lt + '<div style="margin-top:10px; padding-top:8px; border-top:1px solid #f3f4f6;">' + contattiHtml + lt + '/div>' : '') +
    lt + '/div>';
  }).join('');
}

function selezionaCategoria(cat) {
  categoriaAttiva = cat;
  annataFiltroCat = "";
  new Array('Pulcini', 'Esordienti', 'Giovanissimi', 'Allievi').forEach(c => {
    document.getElementById('cat' + c).classList.toggle('active', c === cat);
  });
  aggiornaSubTabsAnnate();
  renderCategorie();
}

function aggiornaSubTabsAnnate() {
  const container = document.getElementById('catAnnateTabs');
  if (!container) return;
  const annate = MAPPA_CATEGORIE[categoriaAttiva] || new Array();
  let html = lt + 'button type="button" class="sub-tab ' + (annataFiltroCat === '' ? 'active' : '') + '" onclick="filtraAnnataCat(\'\')">Tutte' + lt + '/button>';
  annate.forEach(y => {
    html += lt + 'button type="button" class="sub-tab ' + (annataFiltroCat === y ? 'active' : '') + '" onclick="filtraAnnataCat(\'' + y + '\')">Annata ' + y + lt + '/button>';
  });
  container.innerHTML = html;
}

function filtraAnnataCat(annata) {
  annataFiltroCat = annata;
  aggiornaSubTabsAnnate();
  renderCategorie();
}

function renderCategorie() {
  const q = (document.getElementById('searchCatInput').value || '').toLowerCase();
  document.getElementById('clearSearchCat').classList.toggle('hidden', !q);
  const container = document.getElementById('listaCategorie');
  if (!publicData || !publicData.atleti) {
    container.innerHTML = lt + 'p style="text-align:center; color:var(--muted);">Caricamento atleti in corso...' + lt + '/p>';
    return;
  }
  const annateAmmesse = MAPPA_CATEGORIE[categoriaAttiva] || new Array();
  const filtrati = publicData.atleti.filter(a => {
    const annataStr = String(a.annata);
    const matchCat = annateAmmesse.includes(annataStr);
    const matchSub = !annataFiltroCat || annataStr === annataFiltroCat;
    return matchCat && matchSub && a.nome.toLowerCase().includes(q);
  });
  if (filtrati.length === 0) {
    container.innerHTML = lt + 'p style="text-align:center; color:var(--muted);">Nessun atleta trovato.' + lt + '/p>';
    return;
  }
  container.innerHTML = filtrati.map(a => {
    const iniziali = a.nome.split(' ').slice(0, 2).map(p => p.at(0)).join('');
    const avatarHtml = a.urlFoto ? lt + 'img src="' + a.urlFoto + '" class="athlete-photo" alt="">' : lt + 'div class="athlete-avatar">' + iniziali + lt + '/div>';
    return lt + 'div class="card">' +
      lt + 'div class="card-header">' +
        lt + 'div class="athlete-identity">' + avatarHtml +
          lt + 'div>' +
            lt + 'h3 class="card-title">' + a.nome + lt + '/h3>' +
            lt + '<div style="font-size:0.78rem; color:var(--muted);">Categoria ' + categoriaAttiva + lt + '/div>' +
          lt + '/div>' +
        lt + '/div>' +
        lt + '<span class="badge b-year">' + a.annata + lt + '/span>' +
      lt + '/div>' +
    lt + '/div>';
  }).join('');
}
function leggiFileBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result.split(',').at(1));
    reader.onerror = err => reject(err);
    reader.readAsDataURL(file);
  });
}

async function inviaComunicazione() {
  const mittente = document.getElementById('comMittente').value.trim();
  const emailMittente = document.getElementById('comEmail').value.trim();
  const oggetto = document.getElementById('comOggetto').value;
  const messaggio = document.getElementById('comMessaggio').value.trim();
  const fileInput = document.getElementById('comFile');
  const esito = document.getElementById('comEsito');
  const btn = document.getElementById('btnInviaCom');

  esito.innerHTML = "";
  if (!mittente || !emailMittente || !messaggio) {
    esito.innerHTML = lt + 'div class="error">Compila tutti i campi obbligatori (*).' + lt + '/div>';
    return;
  }

  let allegatoBase64 = "";
  let nomeFile = "";
  let mimeType = "";

  if (fileInput.files && fileInput.files.at(0)) {
    const file = fileInput.files.at(0);
    if (file.size > 5 * 1024 * 1024) {
      esito.innerHTML = lt + 'div class="error">Il file supera il limite massimo di 5 MB.' + lt + '/div>';
      return;
    }
    allegatoBase64 = await leggiFileBase64(file);
    nomeFile = file.name;
    mimeType = file.type;
  }

  btn.disabled = true;
  btn.textContent = "Invio in corso...";
  try {
    const res = await chiamaServer({
      azione: "inviaComunicazione",
      mittente: mittente,
      emailMittente: emailMittente,
      oggetto: oggetto,
      messaggio: messaggio,
      allegatoBase64: allegatoBase64,
      nomeFile: nomeFile,
      mimeType: mimeType
    });
    btn.disabled = false;
    btn.textContent = "Invia";
    if (!res.success) {
      esito.innerHTML = lt + 'div class="error">' + res.message + lt + '/div>';
      return;
    }
    esito.innerHTML = lt + 'div class="info-msg">✅ ' + res.message + lt + '/div>';
    document.getElementById('comMittente').value = "";
    document.getElementById('comEmail').value = "";
    document.getElementById('comMessaggio').value = "";
    fileInput.value = "";
  } catch (e) {
    btn.disabled = false;
    btn.textContent = "Invia";
    esito.innerHTML = lt + 'div class="error">Errore di connessione. Riprova.' + lt + '/div>';
  }
}

function apriAnagrafica() {
  const savedEmail = localStorage.getItem('invictus_email');
  const savedToken = localStorage.getItem('invictus_token');
  const cachedData = localStorage.getItem('invictus_cache');

  if (savedEmail && savedToken) {
    document.getElementById('emailInput').value = savedEmail;
    if (cachedData) {
      try {
        appData = JSON.parse(cachedData);
        inizializzaApp();
        accediConToken(savedEmail, savedToken, true);
        return;
      } catch (e) {
        localStorage.removeItem('invictus_cache');
      }
    }
    document.getElementById('viewLogin').classList.remove('hidden');
    accediConToken(savedEmail, savedToken, false);
  } else {
    document.getElementById('viewLogin').classList.remove('hidden');
  }
}

function tornaAEmail() {
  document.getElementById('loginError').textContent = "";
  document.getElementById('otpInput').value = "";
  document.getElementById('stepOTP').classList.add('hidden');
  document.getElementById('stepEmail').classList.remove('hidden');
}

async function inviaCodiceOTP() {
  const email = document.getElementById('emailInput').value.trim();
  const errDiv = document.getElementById('loginError');
  const btn = document.getElementById('btnRichiediOTP');
  errDiv.textContent = "";
  if (!email) {
    errDiv.textContent = "Inserisci il tuo indirizzo email.";
    return;
  }
  btn.disabled = true;
  btn.textContent = "Invio codice in corso...";
  try {
    const res = await chiamaServer({ azione: "richiediOTP", email: email });
    btn.disabled = false;
    btn.textContent = "Invia Codice";
    if (!res.success) {
      errDiv.textContent = res.message;
      return;
    }
    document.getElementById('otpInfoMsg').textContent = res.message;
    document.getElementById('stepEmail').classList.add('hidden');
    document.getElementById('stepOTP').classList.remove('hidden');
    document.getElementById('otpInput').focus();
  } catch (err) {
    btn.disabled = false;
    btn.textContent = "Invia Codice";
    errDiv.textContent = "Errore di connessione al server. Riprova.";
  }
}

async function confermaCodiceOTP() {
  const email = document.getElementById('emailInput').value.trim();
  const codice = document.getElementById('otpInput').value.trim();
  const errDiv = document.getElementById('loginError');
  const btn = document.getElementById('btnVerificaOTP');
  errDiv.textContent = "";
  if (!codice || codice.length < 6) {
    errDiv.textContent = "Inserisci il codice completo a 6 cifre.";
    return;
  }
  btn.disabled = true;
  btn.textContent = "Verifica codice...";
  try {
    const res = await chiamaServer({ azione: "verificaOTP", email: email, codice: codice });
    btn.disabled = false;
    btn.textContent = "Verifica";
    if (!res.success) {
      errDiv.textContent = res.message;
      return;
    }
    localStorage.setItem('invictus_email', email);
    localStorage.setItem('invictus_token', res.token);
    localStorage.setItem('invictus_cache', JSON.stringify(res));
    appData = res;
    inizializzaApp();
  } catch (err) {
    btn.disabled = false;
    btn.textContent = "Verifica";
    errDiv.textContent = "Errore di connessione durante la verifica.";
  }
}

async function accediConToken(email, token, silent) {
  const errDiv = document.getElementById('loginError');
  const syncInd = document.getElementById('syncIndicator');
  if (silent) syncInd.classList.remove('hidden');
  try {
    const res = await chiamaServer({ azione: "loginToken", email: email, token: token });
    syncInd.classList.add('hidden');
    if (!res.success) {
      logout();
      errDiv.textContent = res.message || "Sessione scaduta. Effettua nuovamente l'accesso.";
      return;
    }
    controllaVersioneApp(res.appVersion);
    localStorage.setItem('invictus_cache', JSON.stringify(res));
    appData = res;
    if (!document.getElementById('viewApp').classList.contains('hidden')) {
      inizializzaApp();
    }
  } catch (err) {
    syncInd.classList.add('hidden');
  }
}

function logout() {
  localStorage.removeItem('invictus_email');
  localStorage.removeItem('invictus_token');
  localStorage.removeItem('invictus_cache');
  appData = null;
  document.getElementById('viewApp').classList.add('hidden');
  document.getElementById('btnLogout').classList.add('hidden');
  document.getElementById('syncIndicator').classList.add('hidden');
  tornaAEmail();
  document.getElementById('viewLogin').classList.remove('hidden');
}
function inizializzaApp() {
  const currentYearFilter = document.getElementById('yearFilter').value;
  document.getElementById('viewLogin').classList.add('hidden');
  document.getElementById('viewApp').classList.remove('hidden');
  document.getElementById('btnLogout').classList.remove('hidden');
  document.getElementById('userName').textContent = appData.utente.nome;
  document.getElementById('userRole').textContent = appData.utente.ruolo;
  document.getElementById('countAtleti').textContent = appData.atleti.length;
  document.getElementById('countBacheca').textContent = appData.bacheca.length;
  if (appData.utente.ruolo === 'GENITORE' && appData.atleti.length <= 1) {
    document.getElementById('filterBar').classList.add('hidden');
  } else {
    document.getElementById('filterBar').classList.remove('hidden');
  }
  document.getElementById('adminBachecaBox').classList.toggle('hidden', appData.utente.ruolo !== 'AMMINISTRATORE');
  if (appData.utente.ruolo !== 'GENITORE') {
    document.getElementById('tabStaff').classList.remove('hidden');
    document.getElementById('countStaff').textContent = (appData.staff || new Array()).length;
    renderStaff();
  } else {
    document.getElementById('tabStaff').classList.add('hidden');
  }
  const years = Array.from(new Set(appData.atleti.map(a => a.annata).filter(Boolean))).sort();
  const sel = document.getElementById('yearFilter');
  sel.innerHTML = '<option value="">Tutte le annate</option>';
  years.forEach(y => { sel.innerHTML += '<option value="' + y + '">Annata ' + y + '</option>'; });
  if (currentYearFilter) sel.value = currentYearFilter;
  renderAtleti();
  renderBacheca();
}

function cambiaTab(tab) {
  document.getElementById('tabAtleti').classList.toggle('active', tab === 'atleti');
  document.getElementById('tabStaff').classList.toggle('active', tab === 'staff');
  document.getElementById('tabBacheca').classList.toggle('active', tab === 'bacheca');
  document.getElementById('secAtleti').classList.toggle('hidden', tab !== 'atleti');
  document.getElementById('secStaff').classList.toggle('hidden', tab !== 'staff');
  document.getElementById('secBacheca').classList.toggle('hidden', tab !== 'bacheca');
  if (appData.utente.ruolo !== 'GENITORE' || appData.atleti.length > 1) {
    document.getElementById('filterBar').classList.toggle('hidden', tab !== 'atleti');
  }
  document.getElementById('staffFilterBar').classList.toggle('hidden', tab !== 'staff');
}

function formattaContattoCompleto(nome, tel, email) {
  const haNome = nome && nome !== tel && nome !== email;
  const haTel = tel && tel.replace(/\D/g, '').length >= 8;
  const haMail = email && email.includes('@');

  if (!haNome && !tel && !haMail) return '-';

  let rigaTesto = '';
  if (haNome) rigaTesto += lt + 'strong>' + nome + lt + '/strong>';
  if (tel) rigaTesto += (rigaTesto ? ' • ' : '') + tel;
  if (haMail) rigaTesto += (rigaTesto ? lt + 'br>' : '') + lt + 'span style="font-size:0.8rem; color:var(--muted);">' + email + lt + '/span>';

  let pulsanti = '';
  if (haTel) {
    const numPulito = tel.replace(/\D/g, '');
    const waNum = numPulito.startsWith('39') ? numPulito : '39' + numPulito;
    pulsanti += lt + 'a href="tel:' + numPulito + '" class="act-btn act-call">📞 Chiama' + lt + '/a>';
    pulsanti += lt + 'a href="whatsapp://send?phone=' + waNum + '" class="act-btn act-wa">💬 WhatsApp' + lt + '/a>';
  }
  if (haMail) {
    pulsanti += lt + 'a href="mailto:' + email + '" class="act-btn" style="background:#fef3c7; color:#92400e; border:1px solid #fde68a;">✉️ Email' + lt + '/a>';
  }

  return lt + 'div>' + rigaTesto + lt + '/div>' +
    (pulsanti ? lt + 'div class="quick-actions">' + pulsanti + lt + '/div>' : '');
}

function svuotaRicerca(inputId, btnId, callback) {
  const inp = document.getElementById(inputId);
  inp.value = '';
  document.getElementById(btnId).classList.add('hidden');
  callback();
  inp.focus();
}

function renderAtleti() {
  const q = document.getElementById('searchInput').value.toLowerCase();
  document.getElementById('clearSearchAtleti').classList.toggle('hidden', !q);
  const y = document.getElementById('yearFilter').value;
  const c = document.getElementById('certFilter').value;
  const container = document.getElementById('listaAtleti');
  const filtrati = appData.atleti.filter(a => {
    const matchText = a.nome.toLowerCase().includes(q) || (a.matricola && a.matricola.includes(q));
    const matchYear = !y || a.annata === y;
    const matchCert = !c || a.giorniScadenza <= 30;
    return matchText && matchYear && matchCert;
  });
  document.getElementById('countAtleti').textContent = filtrati.length;
  if (filtrati.length === 0) {
    container.innerHTML = lt + 'p style="text-align:center; color:var(--muted);">Nessun tesserato trovato.' + lt + '/p>';
    return;
  }
  container.innerHTML = filtrati.map(a => {
    let certClass = 'b-ok', certText = 'Cert. OK (' + a.scadenzaCertificato + ')';
    if (a.giorniScadenza <= 0) { certClass = 'b-exp'; certText = 'Cert. SCADUTO (' + a.scadenzaCertificato + ')'; }
    else if (a.giorniScadenza <= 30) { certClass = 'b-warn'; certText = 'Scade tra ' + a.giorniScadenza + ' gg (' + a.scadenzaCertificato + ')'; }
    const certBadge = a.urlCertificato ? lt + 'a href="' + a.urlCertificato + '" target="_blank" class="badge ' + certClass + '">📄 ' + certText + lt + '/a>' : lt + 'span class="badge ' + certClass + '">' + certText + lt + '/span>';
    const docHtml = a.urlDocumento ? lt + 'a href="' + a.urlDocumento + '" target="_blank" class="doc-link">🪪 ' + (a.documento || 'Apri Documento') + lt + '/a>' : (a.documento || '-');
    const iniziali = a.nome.split(' ').slice(0, 2).map(p => p.at(0)).join('');
    const avatarHtml = a.urlFoto ? lt + 'img src="' + a.urlFoto + '" class="athlete-photo" alt="">' : lt + 'div class="athlete-avatar">' + iniziali + lt + '/div>';
    let muteHtml = '';
    if (a.magliaNeroArancio) muteHtml += lt + 'span class="muta-tag m-na">Invictus Nero/Arancio: #' + a.magliaNeroArancio + lt + '/span>';
    if (a.magliaAmaranto) muteHtml += lt + 'span class="muta-tag m-am">Invictus Amaranto: #' + a.magliaAmaranto + lt + '/span>';
    if (a.magliaSanMarco) muteHtml += lt + 'span class="muta-tag m-sm">San Marco Bianco/Azzurro: #' + a.magliaSanMarco + lt + '/span>';
    const bloccoIdentita = lt + 'div class="athlete-identity">' + avatarHtml + lt + 'div>' + lt + 'h3 class="card-title">' + a.nome + lt + '/h3>' + lt + 'div style="font-size:0.78rem; color:var(--muted);">Nato il ' + a.dataNascita + ' • CF: ' + a.codiceFiscale + lt + '/div>' + lt + '/div>' + lt + '/div>';
    const bloccoBadge = lt + 'div class="badges">' + (a.altraSede ? lt + 'span class="badge b-sede">Altra Sede' + lt + '/span>' : '') + lt + 'span class="badge b-year">' + a.annata + lt + '/span>' + certBadge + lt + '/div>';
    return lt + 'div class="card">' +
      lt + 'div class="card-header">' + bloccoIdentita + bloccoBadge + lt + '/div>' +
      (muteHtml ? lt + 'div class="mute-box">' + muteHtml + lt + '/div>' : '') +
      lt + 'div class="grid-info">' +
        lt + 'div>' + lt + 'span class="info-label">Tesseramento FIGC:' + lt + '/span>' + lt + 'br>' + lt + 'strong>' + a.statoTesseramento + lt + '/strong> (Matr. ' + (a.matricola || '-') + ' / Tess. ' + (a.tessera || '-') + ')' + lt + '/div>' +
        lt + 'div>' + lt + 'span class="info-label">Documento Identità:' + lt + '/span>' + lt + 'br>' + docHtml + lt + '/div>' +
        lt + 'div>' + lt + 'span class="info-label">Residenza:' + lt + '/span>' + lt + 'br>' + (a.indirizzo || '-') + lt + '/div>' +
        lt + 'div>' + lt + 'span class="info-label">Contatti Atleta:' + lt + '/span>' + formattaContattoCompleto('', a.telefono, a.email) + lt + '/div>' +
        lt + 'div>' + lt + 'span class="info-label">Genitore/Tutore 1:' + lt + '/span>' + formattaContattoCompleto(a.genitore1, a.telGen1, a.mailGen1) + lt + '/div>' +
        lt + 'div>' + lt + 'span class="info-label">Genitore/Tutore 2:' + lt + '/span>' + formattaContattoCompleto(a.genitore2, a.telGen2, a.mailGen2) + lt + '/div>' +
      lt + '/div>' +
    lt + '/div>';
  }).join('');
}

function renderStaff() {
  const q = (document.getElementById('searchStaffInput').value || '').toLowerCase();
  document.getElementById('clearSearchStaff').classList.toggle('hidden', !q);
  const container = document.getElementById('listaStaff');
  const filtrati = (appData.staff || new Array()).filter(s => {
    const qual = s.qualifica || '';
    const sq = s.squadra || '';
    return s.nome.toLowerCase().includes(q) ||
           qual.toLowerCase().includes(q) ||
           sq.toLowerCase().includes(q);
  });
  document.getElementById('countStaff').textContent = filtrati.length;
  if (filtrati.length === 0) {
    container.innerHTML = lt + 'p style="text-align:center; color:var(--muted);">Nessun membro dello staff trovato.' + lt + '/p>';
    return;
  }
  container.innerHTML = filtrati.map(s => {
    const iniziali = s.nome.split(' ').slice(0, 2).map(p => p.at(0)).join('');
    const avatarHtml = s.urlFoto ? lt + 'img src="' + s.urlFoto + '" class="athlete-photo" alt="">' : lt + 'div class="athlete-avatar">' + iniziali + lt + '/div>';
    const docsHtml = (s.documenti && s.documenti.length > 0) ? s.documenti.map(d => lt + 'a href="' + d.url + '" target="_blank" class="doc-link">📄 ' + d.nome + lt + '/a>').join('') : (s.documento || '-');
    const qualifica = s.qualifica || '';
    const isAllenatore = qualifica.toUpperCase().includes('ALLENATORE') || (s.ruolo && s.ruolo.toUpperCase() === 'ALLENATORE');
    const sottotitolo = (isAllenatore && s.squadra) ? 'Squadra: ' + s.squadra : '';
    const bloccoIdentita = lt + 'div class="athlete-identity">' + avatarHtml + lt + 'div>' + lt + 'h3 class="card-title">' + s.nome + lt + '/h3>' + (sottotitolo ? lt + '<div style="font-size:0.78rem; color:var(--muted);">' + sottotitolo + lt + '/div>' : '') + lt + '/div>' + lt + '/div>';
        return lt + 'div class="card">' +
      lt + 'div class="card-header">' + bloccoIdentita + (qualifica ? lt + 'span class="badge b-year">' + qualifica + lt + '/span>' : '') + lt + '/div>' +
      lt + 'div class="grid-info">' +
        lt + 'div>' + lt + 'span class="info-label">Contatti:' + lt + '/span>' + formattaContattoCompleto('', s.telefono, s.email) + lt + '/div>' +
        lt + 'div>' + lt + 'span class="info-label">Codice Fiscale:' + lt + '/span>' + lt + 'br>' + (s.codiceFiscale || '-') + lt + '/div>' +
        lt + 'div>' + lt + 'span class="info-label">Documenti Allegati:' + lt + '/span>' + lt + 'br>' + docsHtml + lt + '/div>' +
      lt + '/div>' +
    lt + '/div>';
  }).join('');
}

function renderBacheca() {
  const container = document.getElementById('listaBacheca');
  if (appData.bacheca.length === 0) {
    container.innerHTML = lt + 'p style="text-align:center; color:var(--muted);">Nessuna comunicazione presente.' + lt + '/p>';
    return;
  }
  const isAdmin = appData.utente.ruolo === 'AMMINISTRATORE';
  container.innerHTML = appData.bacheca.map(n =>
    lt + 'div class="notice">' +
      lt + 'div class="notice-meta">' +
        lt + 'span>' + lt + 'strong>Destinatari:' + lt + '/strong> ' + n.destinatari + ' • ' + n.data + lt + '/span>' +
        (isAdmin ? lt + 'button class="btn-del" onclick="rimuoviAvviso(\'' + n.id + '\')">Elimina' + lt + '/button>' : '') +
      lt + '/div>' +
      lt + 'h3>' + n.titolo + lt + '/h3>' +
      lt + 'p>' + n.messaggio + lt + '/p>' +
    lt + '/div>'
  ).join('');
}

async function inviaAvviso() {
  const titolo = document.getElementById('avvisoTitolo').value.trim();
  const testo = document.getElementById('avvisoTesto').value.trim();
  const dest = document.getElementById('avvisoDest').value.trim() || "TUTTI";
  if (!titolo || !testo) return alert("Inserisci titolo e messaggio.");
  const btn = document.getElementById('btnPubblica');
  btn.disabled = true;
  btn.textContent = "Pubblicazione...";
  const email = localStorage.getItem('invictus_email');
  const token = localStorage.getItem('invictus_token');
  const res = await chiamaServer({ azione: "pubblica", email: email, token: token, titolo: titolo, messaggio: testo, destinatari: dest });
  btn.disabled = false;
  btn.textContent = "Pubblica";
  if (!res.success) return alert(res.message || "Errore durante la pubblicazione.");
  document.getElementById('avvisoTitolo').value = "";
  document.getElementById('avvisoTesto').value = "";
  document.getElementById('avvisoDest').value = "";
  accediConToken(email, token, true);
}

async function rimuoviAvviso(id) {
  if (!confirm("Vuoi eliminare definitivamente questo avviso dalla bacheca?")) return;
  const email = localStorage.getItem('invictus_email');
  const token = localStorage.getItem('invictus_token');
  const res = await chiamaServer({ azione: "elimina", email: email, token: token, id: id });
  if (!res.success) return alert(res.message || "Errore durante l'eliminazione.");
  accediConToken(email, token, true);
}
