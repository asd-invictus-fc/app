const sl = String.fromCharCode(47);
const lt = String.fromCharCode(60);
const hostScript = "script.google" + ".com";
const API_URL = "https:" + sl + sl + hostScript + sl + "macros" + sl + "s" + sl + "AKfycbwM-xYOK3Dd8qm7GRziP5lGgC8LOm1QuXZiqxJoW5AeEunMqy1em6tu0V3DPsb-89Az" + sl + "exec";
const CLIENT_VERSION = "2.8";

let appData = null;
let publicData = null;
let categoriaAttiva = "Pulcini";
let annataFiltroCat = "";
let deferredPrompt = null;

function controllaVersioneApp(serverVersion) {
  if (serverVersion && serverVersion !== CLIENT_VERSION) {
    const banner = document.getElementById('updateBanner');
    if (banner) banner.classList.remove('hidden');
  }
}

function aggiornaBarraIdentita() {
  const nome = (appData && appData.utente && appData.utente.nome) ? appData.utente.nome : '';
  const headerEl = document.getElementById('headerUserName');
  const homeEl = document.getElementById('homeUserBadge');
  const verEl = document.getElementById('footerAppVersion');

  if (verEl) verEl.textContent = 'Versione ' + CLIENT_VERSION;

  if (headerEl) {
    if (nome) {
      headerEl.textContent = '👤 ' + nome;
      headerEl.classList.remove('hidden');
    } else {
      headerEl.textContent = '';
      headerEl.classList.add('hidden');
    }
  }

  if (homeEl) {
    if (nome) {
      homeEl.textContent = '👤 Connesso come: ' + nome;
      homeEl.classList.remove('hidden');
    } else {
      homeEl.textContent = '';
      homeEl.classList.add('hidden');
    }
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
  localStorage.removeItem('invictus_public_cache');
  localStorage.removeItem('invictus_cache');
  window.location.href = window.location.pathname + '?v=' + new Date().getTime();
}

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
  if (window.location.hash && window.location.hash !== '#home') {
    history.replaceState(null, '', window.location.pathname);
  }
  window.addEventListener('hashchange', function() {
    const h = window.location.hash.replace('#', '');
    if (!h || h === 'home') {
      vaiAHome(true);
    } else {
      apriSezione(h, true);
    }
  });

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
    const cachedUser = localStorage.getItem('invictus_cache');
  if (cachedUser) {
    try { appData = JSON.parse(cachedUser); } catch (e) {}
  }
  aggiornaBarraIdentita();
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
      if (!document.getElementById('viewCalendari').classList.contains('hidden')) renderCalendari();
    }
  } catch (e) {}
}

function nascondiTutteLeViste() {
  new Array('viewHome', 'viewOrganigramma', 'viewCategorie', 'viewComunicazioni', 'viewCalendari', 'viewLogin', 'viewApp', 'viewLiberatorie').forEach(id => {
    document.getElementById(id).classList.add('hidden');
  });
}

function vaiAHome(daCronologia) {
  if (!daCronologia && window.location.hash && window.location.hash !== '#home') {
    history.back();
    return;
  }
  nascondiTutteLeViste();
  document.body.classList.add('home-mode');
  document.getElementById('topHeader').classList.add('hidden');
  document.getElementById('viewHome').classList.remove('hidden');
}

function apriSezione(sezione, daCronologia) {
  if (!daCronologia && window.location.hash !== '#' + sezione) {
    window.location.hash = sezione;
    return;
  }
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
  } else if (sezione === 'calendari') {
    document.getElementById('viewCalendari').classList.remove('hidden');
    renderCalendari();
  } else if (sezione === 'anagrafica') {
    apriAreaRiservata('anagrafica');
  } else if (sezione === 'liberatorie') {
    apriAreaRiservata('liberatorie');
  }
}

function renderCalendari() {
  const container = document.getElementById('listaCalendari');
  const esito = document.getElementById('esitoCalendario');
  if (esito) esito.innerHTML = "";

  if (!publicData || !publicData.calendari) {
    container.innerHTML = '<p style="text-align:center; color:var(--muted);">Caricamento categorie in corso...</p>';
    return;
  }
  if (publicData.calendari.length === 0) {
    container.innerHTML = '<p style="text-align:center; color:var(--muted);">Nessun campionato configurato al momento.</p>';
    return;
  }

  container.innerHTML = '<div class="menu-grid" style="margin:0 auto;">' +
    publicData.calendari.map((c, idx) =>
      '<button type="button" class="menu-btn" style="padding:14px 10px; min-height:92px;" onclick="apriCalendarioCategoria(' + idx + ')">' +
        '<span class="menu-icon" style="font-size:1.45rem;">📅</span>' +
        '<span class="menu-label" style="font-size:0.9rem;">' + c.categoria + '</span>' +
        '<span class="menu-sub">' + (c.files && c.files.length > 0 ? 'Visualizza Calendario' : 'In attesa') + '</span>' +
      '</button>'
    ).join('') +
  '</div>';
}

function apriCalendarioCategoria(idx) {
  const esito = document.getElementById('esitoCalendario');
  if (!publicData || !publicData.calendari || !publicData.calendari.at(idx)) return;
  const item = publicData.calendari.at(idx);

  if (!item.files || item.files.length === 0) {
    esito.innerHTML = '<div class="card" style="background:#fef3c7; border:1px solid #fde68a; border-left:5px solid #d97706; text-align:center;">' +
      '<strong style="color:#92400e; font-size:0.95rem;">⚠️ ' + item.categoria + '</strong>' +
      '<p style="margin:6px 0 0 0; color:#92400e; font-size:0.88rem;">Campionato con Calendario ancora non disponibile.</p>' +
    '</div>';
    esito.scrollIntoView({ behavior: 'smooth' });
    return;
  }

  if (item.files.length === 1) {
    const f = item.files.at(0);
    window.open(f.url, '_blank');
    esito.innerHTML = '<div class="card" style="border-left:5px solid #16a34a;">' +
      '<strong style="font-size:0.95rem;">📅 ' + item.categoria + '</strong>' +
      '<p style="font-size:0.82rem; color:var(--muted); margin:4px 0 10px 0;">Se il calendario non si è aperto automaticamente, toccalo qui sotto:</p>' +
      '<a href="' + f.url + '" target="_blank" class="doc-link">📄 Apri ' + f.nome + ' (PDF)</a>' +
    '</div>';
  } else {
    esito.innerHTML = '<div class="card" style="border-left:5px solid #16a34a;">' +
      '<strong style="font-size:0.95rem;">📅 Calendari disponibili — ' + item.categoria + '</strong>' +
      '<div style="margin-top:8px; display:flex; flex-direction:column; gap:6px;">' +
        item.files.map(f => '<a href="' + f.url + '" target="_blank" class="doc-link">📄 ' + f.nome + '</a>').join('') +
      '</div>' +
    '</div>';
  }
  esito.scrollIntoView({ behavior: 'smooth' });
}

function renderOrganigramma() {
  const q = (document.getElementById('searchOrgInput').value || '').toLowerCase();
  document.getElementById('clearSearchOrg').classList.toggle('hidden', !q);
  const container = document.getElementById('listaOrganigramma');
  if (!publicData || !publicData.staff) {
    container.innerHTML = '<p style="text-align:center; color:var(--muted);">Caricamento organigramma in corso...</p>';
    return;
  }
  const filtrati = publicData.staff.filter(s => {
    const qual = s.qualifica || '';
    return s.nome.toLowerCase().includes(q) || qual.toLowerCase().includes(q);
  });
  if (filtrati.length === 0) {
    container.innerHTML = '<p style="text-align:center; color:var(--muted);">Nessun membro trovato.</p>';
    return;
  }
  container.innerHTML = filtrati.map(s => {
    const iniziali = s.nome.split(' ').slice(0, 2).map(p => p.at(0)).join('');
    const avatarHtml = s.urlFoto ? '<img src="' + s.urlFoto + '" class="athlete-photo" alt="">' : '<div class="athlete-avatar">' + iniziali + '</div>';
    const contattiHtml = formattaContattoCompleto(s.telefono, s.telefono, s.email);
    const qualifica = s.qualifica || '';
    return '<div class="card">' +
      '<div class="card-header">' +
        '' + avatarHtml +
          '<div>' +
            '<h3 class="card-title">' + s.nome + '</h3>' +
            (s.email ? '<div style="font-size:0.8rem; color:var(--muted);">' + s.email + '</div>' : '') +
          '</div>' +
        '</div>' +
        (qualifica ? '<span class="badge b-year">' + qualifica + '</span>' : '') +
      '</div>' +
      ((s.telefono || s.email) ? '<div style="margin-top:10px; padding-top:8px; border-top:1px solid #f3f4f6;">' + contattiHtml + '</div>' : '') +
    '</div>';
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
  let html = '<button type="button" class="sub-tab ' + (annataFiltroCat === '' ? 'active' : '') + '" onclick="filtraAnnataCat(\'\')">Tutte</button>';
  annate.forEach(y => {
    html += '<button type="button" class="sub-tab ' + (annataFiltroCat === y ? 'active' : '') + '" onclick="filtraAnnataCat(\'' + y + '\')">Annata ' + y + '</button>';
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
    container.innerHTML = '<p style="text-align:center; color:var(--muted);">Caricamento atleti in corso...</p>';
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
    container.innerHTML = '<p style="text-align:center; color:var(--muted);">Nessun atleta trovato.</p>';
    return;
  }
  container.innerHTML = filtrati.map(a => {
    const iniziali = a.nome.split(' ').slice(0, 2).map(p => p.at(0)).join('');
    const avatarHtml = a.urlFoto ? '<img src="' + a.urlFoto + '" class="athlete-photo" alt="">' : '<div class="athlete-avatar">' + iniziali + '</div>';
    return '<div class="card">' +
      '<div class="card-header">' +
        '' + avatarHtml +
          '<div>' +
            '<h3 class="card-title">' + a.nome + '</h3>' +
            '<div style="font-size:0.78rem; color:var(--muted);">Categoria ' + categoriaAttiva + '</div>' +
          '</div>' +
        '</div>' +
        '<span class="badge b-year">' + a.annata + '</span>' +
      '</div>' +
    '</div>';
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
    esito.innerHTML = '<div class="error">Compila tutti i campi obbligatori (*).</div>';
    return;
  }

  let allegatoBase64 = "";
  let nomeFile = "";
  let mimeType = "";

  if (fileInput.files && fileInput.files.at(0)) {
    const file = fileInput.files.at(0);
    if (file.size > 5 * 1024 * 1024) {
      esito.innerHTML = '<div class="error">Il file supera il limite massimo di 5 MB.</div>';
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
      esito.innerHTML = '<div class="error">' + res.message + '</div>';
      return;
    }
    esito.innerHTML = '<div class="info-msg">✅ ' + res.message + '</div>';
    document.getElementById('comMittente').value = "";
    document.getElementById('comEmail').value = "";
    document.getElementById('comMessaggio').value = "";
    fileInput.value = "";
  } catch (e) {
    btn.disabled = false;
    btn.textContent = "Invia";
    esito.innerHTML = '<div class="error">Errore di connessione. Riprova.</div>';
  }
}
let destinazioneDopoLogin = "anagrafica";

function apriAreaRiservata(dest) {
  destinazioneDopoLogin = dest || "anagrafica";
  const savedEmail = localStorage.getItem('invictus_email');
  const savedToken = localStorage.getItem('invictus_token');
  const cachedData = localStorage.getItem('invictus_cache');

  if (savedEmail && savedToken) {
    document.getElementById('emailInput').value = savedEmail;
    if (cachedData) {
      try {
        appData = JSON.parse(cachedData);
        apriVistaAutenticata();
        accediConToken(savedEmail, savedToken, true);
        return;
      } catch (e) {
        localStorage.removeItem('invictus_cache');
      }
    }
    document.getElementById('viewLogin').classList.remove('hidden');
    accediConToken(savedEmail, savedToken, false);
  } else {
    tornaAEmail();
    document.getElementById('viewLogin').classList.remove('hidden');
  }
}

function apriVistaAutenticata() {
  document.getElementById('viewLogin').classList.add('hidden');
  document.getElementById('btnLogout').classList.remove('hidden');
    aggiornaBarraIdentita();
  if (destinazioneDopoLogin === "liberatorie") {
    document.getElementById('viewApp').classList.add('hidden');
    document.getElementById('viewLiberatorie').classList.remove('hidden');
    renderLiberatorie();
  } else {
    document.getElementById('viewLiberatorie').classList.add('hidden');
    inizializzaApp();
  }
}

function tornaAEmail() {
  document.getElementById('loginError').textContent = "";
  document.getElementById('otpInput').value = "";
  document.getElementById('stepOTP').classList.add('hidden');
  const regBox = document.getElementById('stepRegistrazione');
  if (regBox) regBox.classList.add('hidden');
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
  btn.textContent = "Verifica email...";
  try {
    const res = await chiamaServer({ azione: "richiediOTP", email: email });
    btn.disabled = false;
    btn.textContent = "Invia Codice";
    if (!res.success) {
      errDiv.textContent = res.message;
      if (res.nonRegistrato) {
        const regBox = document.getElementById('stepRegistrazione');
        if (regBox) regBox.classList.remove('hidden');
      }
      return;
    }
    document.getElementById('otpInfoMsg').textContent = res.message;
    document.getElementById('stepEmail').classList.add('hidden');
    const regBox = document.getElementById('stepRegistrazione');
    if (regBox) regBox.classList.add('hidden');
    document.getElementById('stepOTP').classList.remove('hidden');
    document.getElementById('otpInput').focus();
  } catch (err) {
    btn.disabled = false;
    btn.textContent = "Invia Codice";
    errDiv.textContent = "Errore di connessione al server. Riprova.";
  }
}

async function inviaRichiestaReg() {
  const email = document.getElementById('emailInput').value.trim();
  const ruolo = document.getElementById('regRuolo').value;
  const nome = document.getElementById('regNome').value.trim();
  const telefono = document.getElementById('regTel').value.trim();
  const dettaglio = document.getElementById('regDettaglio').value.trim();
  const errDiv = document.getElementById('loginError');
  const btn = document.getElementById('btnInviaReg');

  if (!nome || !telefono) {
    errDiv.textContent = "Inserisci Nome, Cognome e Numero di Cellulare.";
    return;
  }
  btn.disabled = true;
  btn.textContent = "Invio richiesta...";
  try {
    const res = await chiamaServer({
      azione: "richiediRegistrazione",
      email: email,
      ruolo: ruolo,
      nome: nome,
      telefono: telefono,
      dettaglio: dettaglio
    });
    btn.disabled = false;
    btn.textContent = "Invia Richiesta di Abilitazione";
    if (!res.success) {
      errDiv.textContent = res.message;
      return;
    }
    errDiv.innerHTML = '<div class="info-msg">✅ ' + res.message + '</div>';
    document.getElementById('stepRegistrazione').classList.add('hidden');
  } catch (e) {
    btn.disabled = false;
    btn.textContent = "Invia Richiesta di Abilitazione";
    errDiv.textContent = "Errore di connessione. Riprova.";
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
    apriVistaAutenticata();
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
    } else if (!document.getElementById('viewLiberatorie').classList.contains('hidden')) {
      renderLiberatorie();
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
    aggiornaBarraIdentita();
  document.getElementById('viewApp').classList.add('hidden');
  document.getElementById('viewLiberatorie').classList.add('hidden');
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
  if (appData.utente.ruolo !== 'GENITORE' && appData.utente.ruolo !== 'ATLETA') {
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
  if ((appData.utente.ruolo !== 'GENITORE' && appData.utente.ruolo !== 'ATLETA') || appData.atleti.length > 1) {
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
  if (haNome) rigaTesto += '<strong>' + nome + '</strong>';
  if (tel) rigaTesto += (rigaTesto ? ' • ' : '') + tel;
  if (haMail) rigaTesto += (rigaTesto ? '<br>' : '') + '<span style="font-size:0.8rem; color:var(--muted);">' + email + '</span>';

  let pulsanti = '';
  if (haTel) {
    const numPulito = tel.replace(/\D/g, '');
    const waNum = numPulito.startsWith('39') ? numPulito : '39' + numPulito;
    pulsanti += '<a href="tel:' + numPulito + '" class="act-btn act-call">📞 Chiama</a>';
    pulsanti += '<a href="whatsapp://send?phone=' + waNum + '" class="act-btn act-wa">💬 WhatsApp</a>';
  }
  if (haMail) {
    pulsanti += '<a href="mailto:' + email + '" class="act-btn" style="background:#fef3c7; color:#92400e; border:1px solid #fde68a;">✉️ Email</a>';
  }

  return '<div>' + rigaTesto + '</div>' +
    (pulsanti ? '<div class="quick-actions">' + pulsanti + '</div>' : '');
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
    container.innerHTML = '<p style="text-align:center; color:var(--muted);">Nessun tesserato trovato.</p>';
    return;
  }
  container.innerHTML = filtrati.map(a => {
    let certClass = 'b-ok', certText = 'Cert. OK (' + a.scadenzaCertificato + ')';
    if (a.giorniScadenza <= 0) { certClass = 'b-exp'; certText = 'Cert. SCADUTO (' + a.scadenzaCertificato + ')'; }
    else if (a.giorniScadenza <= 30) { certClass = 'b-warn'; certText = 'Scade tra ' + a.giorniScadenza + ' gg (' + a.scadenzaCertificato + ')'; }
    const certBadge = a.urlCertificato ? '<a href="' + a.urlCertificato + '" target="_blank" class="badge ' + certClass + '">📄 ' + certText + '</a>' : '<span class="badge ' + certClass + '">' + certText + '</span>';
    
    let docHtml = a.documento || '-';
    if (a.documentiIdentita && a.documentiIdentita.length > 0) {
      docHtml = a.documentiIdentita.map(d => '<a href="' + d.url + '" target="_blank" class="doc-link">🪪 ' + d.nome + '</a>').join(' ');
    } else if (a.urlDocumento) {
      docHtml = '<a href="' + a.urlDocumento + '" target="_blank" class="doc-link">🪪 ' + (a.documento || 'Apri Documento') + '</a>';
    }

    const iniziali = a.nome.split(' ').slice(0, 2).map(p => p.at(0)).join('');
    const avatarHtml = a.urlFoto ? '<img src="' + a.urlFoto + '" class="athlete-photo" alt="">' : '<div class="athlete-avatar">' + iniziali + '</div>';
    let muteHtml = '';
    if (a.magliaNeroArancio) muteHtml += '<span class="muta-tag m-na">Invictus Nero/Arancio: #' + a.magliaNeroArancio + '</span>';
    if (a.magliaAmaranto) muteHtml += '<span class="muta-tag m-am">Invictus Amaranto: #' + a.magliaAmaranto + '</span>';
    if (a.magliaSanMarco) muteHtml += '<span class="muta-tag m-sm">San Marco Bianco/Azzurro: #' + a.magliaSanMarco + '</span>';
    const bloccoIdentita = '' + avatarHtml + '<div><h3 class="card-title">' + a.nome + '</h3><div style="font-size:0.78rem; color:var(--muted);">Nato il ' + a.dataNascita + ' • CF: ' + a.codiceFiscale + '</div></div></div>';
    const bloccoBadge = '<div class="badges">' + (a.altraSede ? '<span class="badge b-sede">Altra Sede</span>' : '') + '<span class="badge b-year">' + a.annata + '</span>' + certBadge + '</div>';
    return '<div class="card">' +
      '<div class="card-header">' + bloccoIdentita + bloccoBadge + '</div>' +
      (muteHtml ? '<div class="mute-box">' + muteHtml + '</div>' : '') +
      '<div class="grid-info">' +
        '<div><span class="info-label">Tesseramento FIGC:</span><br><strong>' + a.statoTesseramento + '</strong> (Matr. ' + (a.matricola || '-') + ' / Tess. ' + (a.tessera || '-') + ')</div>' +
        '<div><span class="info-label">Documento Identità:</span><br>' + docHtml + '</div>' +
        '<div><span class="info-label">Residenza:</span><br>' + (a.indirizzo || '-') + '</div>' +
        '<div><span class="info-label">Contatti Atleta:</span>' + formattaContattoCompleto('', a.telefono, a.email) + '</div>' +
        '<div><span class="info-label">Genitore/Tutore 1:</span>' + formattaContattoCompleto(a.genitore1, a.telGen1, a.mailGen1) + '</div>' +
        '<div><span class="info-label">Genitore/Tutore 2:</span>' + formattaContattoCompleto(a.genitore2, a.telGen2, a.mailGen2) + '</div>' +
      '</div>' +
    '</div>';
  }).join('');
}

function renderStaff() {
  const q = (document.getElementById('searchStaffInput').value || '').toLowerCase();
  document.getElementById('clearSearchStaff').classList.toggle('hidden', !q);
  const container = document.getElementById('listaStaff');
  const filtrati = (appData.staff || new Array()).filter(s => {
    const qual = s.qualifica || '';
    const sq = s.squadra || '';
    return s.nome.toLowerCase().includes(q) || qual.toLowerCase().includes(q) || sq.toLowerCase().includes(q);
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
      lt + 'div class="card-header">' + bloccoIdentita + (qualifica ? lt + '<span class="badge b-year">' + qualifica + lt + '/span>' : '') + lt + '/div>' +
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
let moduloAperto = null;
let filtroLibNome = "";
let filtroLibAnno = "";
let filtroLibStato = "";

function renderLiberatorie() {
  const container = document.getElementById('contenutoLiberatorie');
  if (!appData || !appData.atleti) {
    container.innerHTML = lt + 'p style="text-align:center; color:var(--muted);">Caricamento dati in corso...' + lt + '/p>';
    return;
  }

  const ruolo = appData.utente.ruolo;
  const libs = appData.liberatorie || new Array();

  if (ruolo === 'ATLETA' && appData.utente.maggiorenne) {
    container.innerHTML = lt + 'div class="card" style="text-align:center; padding:25px;">' +
      lt + 'h3 style="margin-top:0;">Atleta Maggiorenne' + lt + '/h3>' +
      lt + 'p style="color:var(--muted);">Essendo maggiorenne, non è richiesta la compilazione delle liberatorie per minorenni.' + lt + '/p>' +
    lt + '/div>';
    return;
  }

  const minorenni = appData.atleti.filter(a => !a.maggiorenne);
  if (minorenni.length === 0) {
    container.innerHTML = lt + 'p style="text-align:center; color:var(--muted);">Nessun atleta minorenne associato a questo profilo.' + lt + '/p>';
    return;
  }

  const urlPdfTrasporto = "Modulo_Trasporto.pdf";
  const urlPdfFotoVideo = "Modulo_Foto_Video.pdf";

  let html = lt + 'div class="user-bar">' +
    lt + 'div>Utente: ' + lt + 'strong>' + appData.utente.nome + lt + '/strong>' + lt + '/div>' +
    lt + 'span class="role-badge">' + ruolo + lt + '/span>' +
  lt + '/div>';

  html += lt + 'div class="card" style="background:#fff7ed; border:1px solid #fed7aa; border-left:5px solid var(--primary);">' +
    lt + 'div style="font-weight:700; font-size:0.92rem; margin-bottom:4px;">🖨️ Preferisci compilare i moduli su carta?' + lt + '/div>' +
    lt + 'p style="font-size:0.82rem; color:var(--muted); margin:0 0 10px 0;">Scarica i moduli in bianco, stampali, firmali e inviali scansionati in PDF alla segreteria tramite la sezione Comunicazioni.' + lt + '/p>' +
    lt + 'div style="display:flex; gap:8px; flex-wrap:wrap;">' +
      lt + 'button type="button" class="doc-link" style="background:#fff; cursor:pointer;" onclick="scaricaModuloPDF(\'' + urlPdfTrasporto + '\', \'Modulo_Trasporto_Invictus.pdf\')">📥 Scarica Modulo Trasporto (PDF)' + lt + '/button>' +
      lt + 'button type="button" class="doc-link" style="background:#fff; cursor:pointer;" onclick="scaricaModuloPDF(\'' + urlPdfFotoVideo + '\', \'Modulo_Foto_Video_Invictus.pdf\')">📥 Scarica Modulo Foto/Video (PDF)' + lt + '/button>' +
      lt + 'button type="button" class="btn-nav" onclick="apriSezione(\'comunicazioni\')">✉️ Invia PDF in Segreteria' + lt + '/button>' +
    lt + '/div>' +
  lt + '/div>';

  if (ruolo === 'ATLETA') {
    html += lt + 'div class="info-msg" style="background:#fef3c7; color:#92400e;">ℹ️ Puoi visualizzare lo stato dei tuoi moduli. La compilazione e la firma sono riservate ai genitori/tutori.' + lt + '/div>';
  }

  if (minorenni.length > 1 || ruolo === 'AMMINISTRATORE' || ruolo === 'DIRIGENTE' || ruolo === 'ALLENATORE') {
    const annateDisp = Array.from(new Set(minorenni.map(a => a.annata).filter(Boolean))).sort();
    let optAnnate = lt + 'option value="">Tutte le annate' + lt + '/option>';
    annateDisp.forEach(y => {
      optAnnate += lt + 'option value="' + y + '" ' + (filtroLibAnno === y ? 'selected' : '') + '>Annata ' + y + lt + '/option>';
    });

    html += lt + 'div class="filters">' +
      lt + 'div class="search-wrap">' +
        lt + 'input type="text" id="searchLibInput" placeholder="Cerca cognome o nome atleta..." value="' + filtroLibNome + '" oninput="aggiornaFiltriLib()">' +
        (filtroLibNome ? lt + 'button type="button" class="clear-btn" onclick="resetRicercaLib()">✕' + lt + '/button>' : '') +
      lt + '/div>' +
      lt + 'select id="yearLibFilter" onchange="aggiornaFiltriLib()">' + optAnnate + lt + '/select>' +
      lt + 'select id="statoLibFilter" onchange="aggiornaFiltriLib()">' +
        lt + 'option value="" ' + (filtroLibStato === '' ? 'selected' : '') + '>Tutti gli stati' + lt + '/option>' +
        lt + 'option value="MANCANTE" ' + (filtroLibStato === 'MANCANTE' ? 'selected' : '') + '>❌ Da compilare' + lt + '/option>' +
        lt + 'option value="IN_ATTESA" ' + (filtroLibStato === 'IN_ATTESA' ? 'selected' : '') + '>⏳ In attesa 2ª firma' + lt + '/option>' +
        lt + 'option value="COMPLETATO" ' + (filtroLibStato === 'COMPLETATO' ? 'selected' : '') + '>✅ Completate' + lt + '/option>' +
      lt + '/select>' +
    lt + '/div>';
  }

  const filtrati = minorenni.filter(a => {
    const matchNome = !filtroLibNome || a.nome.toLowerCase().includes(filtroLibNome.toLowerCase());
    const matchAnno = !filtroLibAnno || String(a.annata) === filtroLibAnno;
    if (!matchNome || !matchAnno) return false;

    if (!filtroLibStato) return true;
    const libTr = libs.find(l => l.nomeAtleta.toUpperCase() === a.nome.toUpperCase() && l.tipoModulo === 'TRASPORTO');
    const libFv = libs.find(l => l.nomeAtleta.toUpperCase() === a.nome.toUpperCase() && l.tipoModulo === 'FOTO_VIDEO');
    const stTr = libTr ? libTr.stato : 'MANCANTE';
    const stFv = libFv ? libFv.stato : 'MANCANTE';

    if (filtroLibStato === 'COMPLETATO') return stTr === 'COMPLETATO' && stFv === 'COMPLETATO';
    if (filtroLibStato === 'IN_ATTESA') return stTr === 'IN_ATTESA_2_FIRMA' || stFv === 'IN_ATTESA_2_FIRMA';
    if (filtroLibStato === 'MANCANTE') return stTr === 'MANCANTE' || stFv === 'MANCANTE';
    return true;
  });

  if (filtrati.length === 0) {
    html += lt + 'p style="text-align:center; color:var(--muted);">Nessun atleta trovato con i filtri selezionati.' + lt + '/p>';
  } else {
    html += filtrati.map(a => {
      const libTr = libs.find(l => l.nomeAtleta.toUpperCase() === a.nome.toUpperCase() && l.tipoModulo === 'TRASPORTO');
      const libFv = libs.find(l => l.nomeAtleta.toUpperCase() === a.nome.toUpperCase() && l.tipoModulo === 'FOTO_VIDEO');

      return lt + 'div class="card">' +
        lt + 'div class="card-header">' +
          lt + 'div>' +
            lt + 'h3 class="card-title">' + a.nome + lt + '/h3>' +
            lt + 'div style="font-size:0.78rem; color:var(--muted);">Annata ' + a.annata + ' • Nato il ' + a.dataNascita + lt + '/div>' +
          lt + '/div>' +
          lt + 'span class="badge b-year">' + a.annata + lt + '/span>' +
        lt + '/div>' +
        lt + 'div style="margin-top:12px; display:grid; gap:10px;">' +
          creaRigaModulo(a, 'TRASPORTO', '🚌 Autorizzazione Trasporto', libTr, ruolo) +
          creaRigaModulo(a, 'FOTO_VIDEO', '📸 Liberatoria Foto e Video', libFv, ruolo) +
        lt + '/div>' +
      lt + '/div>';
    }).join('');
  }

  html += lt + 'div id="boxCompilazioneModulo">' + lt + '/div>';
  container.innerHTML = html;
}

async function scaricaModuloPDF(urlFile, nomeSalvataggio) {
  const boxEsito = document.getElementById('esitoDownloadModuli');
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  if (isIOS) {
    window.open(urlFile, '_blank');
    if (boxEsito) {
      boxEsito.innerHTML = '<div class="info-msg" style="margin:0;">📄 Modulo aperto in Safari: tocca <strong>Condividi</strong> (quadrato con freccia in alto) → <strong>"Salva su File"</strong> o <strong>"Stampa"</strong>.</div>';
    }
    return;
  }

  if (boxEsito) {
    boxEsito.innerHTML = '<div class="info-msg" style="margin:0;">⏳ Download in corso di <strong>' + nomeSalvataggio + '</strong>...</div>';
  }
  try {
    const resp = await fetch(urlFile);
    const blob = await resp.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = nomeSalvataggio;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => window.URL.revokeObjectURL(blobUrl), 5000);

    if (boxEsito) {
      boxEsito.innerHTML = '<div class="info-msg" style="margin:0;">✅ File <strong>' + nomeSalvataggio + '</strong> scaricato! Controlla la cartella <strong>Download</strong> del tuo dispositivo.</div>';
    }
  } catch (e) {
    window.open(urlFile, '_blank');
    if (boxEsito) {
      boxEsito.innerHTML = '<div class="info-msg" style="margin:0;">📄 Modulo aperto: usa il menu del browser per salvarlo o stamparlo.</div>';
    }
  }
}

function aggiornaFiltriLib() {
  const inp = document.getElementById('searchLibInput');
  const selY = document.getElementById('yearLibFilter');
  const selS = document.getElementById('statoLibFilter');
  filtroLibNome = inp ? inp.value : '';
  filtroLibAnno = selY ? selY.value : '';
  filtroLibStato = selS ? selS.value : '';
  renderLiberatorie();
  const nuovoInp = document.getElementById('searchLibInput');
  if (nuovoInp) {
    nuovoInp.focus();
    nuovoInp.setSelectionRange(nuovoInp.value.length, nuovoInp.value.length);
  }
}

function resetRicercaLib() {
  filtroLibNome = '';
  renderLiberatorie();
}

function creaRigaModulo(atleta, tipo, titolo, record, ruolo) {
  const stato = record ? record.stato : 'MANCANTE';
  let badgeHtml = lt + 'span class="badge b-exp">❌ Da compilare' + lt + '/span>';
  if (stato === 'IN_ATTESA_2_FIRMA') badgeHtml = lt + 'span class="badge b-warn">⏳ In attesa 2ª firma genitore' + lt + '/span>';
  else if (stato === 'COMPLETATO') badgeHtml = lt + 'span class="badge b-ok">✅ Completata e Firmata' + lt + '/span>';

  let azioniHtml = '';
  if (record && record.urlPdf) {
    azioniHtml += lt + 'a href="' + record.urlPdf + '" target="_blank" class="doc-link">📄 Apri / Scarica PDF Firmato' + lt + '/a>';
  }
  if (ruolo === 'GENITORE' && stato !== 'COMPLETATO') {
    const labelBtn = stato === 'IN_ATTESA_2_FIRMA' ? '✍️ Completa / 2ª Firma OTP' : '✍️ Compila e Firma OTP';
    azioniHtml += lt + 'button type="button" class="btn" style="padding:7px 12px; font-size:0.8rem; width:auto; margin-top:4px;" onclick="apriFormModulo(\'' + atleta.nome.replace(/'/g, "\\'") + '\', \'' + tipo + '\')">' + labelBtn + lt + '/button>';
  }
  if (ruolo === 'AMMINISTRATORE') {
    if (stato !== 'COMPLETATO') {
      azioniHtml += lt + 'button type="button" class="btn-nav" style="margin-left:6px; margin-top:4px;" onclick="registraCartaceoAdmin(\'' + atleta.nome.replace(/'/g, "\\'") + '\', \'' + tipo + '\')">✅ Registra Cartaceo' + lt + '/button>';
    }
    if (record) {
      azioniHtml += lt + 'button type="button" class="btn-del" style="margin-left:6px; margin-top:4px;" onclick="annullaLiberatoriaAdmin(\'' + atleta.nome.replace(/'/g, "\\'") + '\', \'' + tipo + '\')">Annulla / Riapri' + lt + '/button>';
    }
  }

  return lt + 'div style="background:#f9fafb; border:1px solid #e5e7eb; border-radius:8px; padding:10px;">' +
    lt + 'div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px;">' +
      lt + 'strong style="font-size:0.9rem;">' + titolo + lt + '/strong>' +
      badgeHtml +
    lt + '/div>' +
    (azioniHtml ? lt + 'div style="margin-top:8px;">' + azioniHtml + lt + '/div>' : '') +
  lt + '/div>';
}

async function registraCartaceoAdmin(nomeAtleta, tipoModulo) {
  if (!confirm("Confermi di aver ricevuto e archiviato nella cartella Drive dell'atleta la liberatoria cartacea firmata?")) return;
  const email = localStorage.getItem('invictus_email');
  const token = localStorage.getItem('invictus_token');
  const res = await chiamaServer({
    azione: "registraLiberatoriaCartacea",
    email: email,
    token: token,
    nomeAtleta: nomeAtleta,
    tipoModulo: tipoModulo
  });
  alert(res.message || "Operazione completata.");
  if (res.success) {
    await accediConToken(email, token, true);
    renderLiberatorie();
  }
}

function apriFormModulo(nomeAtleta, tipoModulo) {
  const atleta = appData.atleti.find(a => a.nome === nomeAtleta);
  if (!atleta) return;
  const libs = appData.liberatorie || new Array();
  const esistente = libs.find(l => l.nomeAtleta === nomeAtleta && l.tipoModulo === tipoModulo);
  let datiPrec = {};
  if (esistente && esistente.datiJson) {
    try { datiPrec = JSON.parse(esistente.datiJson); } catch (e) {}
  }

  const partiNomeAtleta = atleta.nome.split(' ');
  const cognomeMin = datiPrec.cognomeMinore || partiNomeAtleta.at(0) || '';
  const nomeMin = datiPrec.nomeMinore || partiNomeAtleta.slice(1).join(' ') || '';
  const partiGen1 = (atleta.genitore1 || '').split(' ');
  const cognomeG1 = datiPrec.cognomeGen1 || partiGen1.at(0) || '';
  const nomeG1 = datiPrec.nomeGen1 || partiGen1.slice(1).join(' ') || '';
  const partiGen2 = (atleta.genitore2 || '').split(' ');
  const cognomeG2 = datiPrec.cognomeGen2 || partiGen2.at(0) || '';
  const nomeG2 = datiPrec.nomeGen2 || partiGen2.slice(1).join(' ') || '';

  const titolo = tipoModulo === 'TRASPORTO' ? '🚌 Autorizzazione al Trasporto' : '📸 Liberatoria Foto e Video';
  const box = document.getElementById('boxCompilazioneModulo');

  let extraGen1 = '';
  let campiSpecifici = '';
  if (tipoModulo === 'TRASPORTO') {
    extraGen1 = '<div style="display:grid; grid-template-columns:1fr 1fr 1fr; gap:8px;">' +
      '<input type="text" id="fProvNascG1" class="input" placeholder="Prov. nasc. (FM)" value="' + (datiPrec.provNascitaGen1 || '') + '">' +
      '<input type="text" id="fProvResG1" class="input" placeholder="Prov. res. (FM)" value="' + (datiPrec.provResGen1 || '') + '">' +
      '<input type="text" id="fCivicoG1" class="input" placeholder="N. civico" value="' + (datiPrec.civicoGen1 || '') + '">' +
    '</div>';
    campiSpecifici = '<div style="margin:10px 0; padding:10px; background:#fff7ed; border-radius:8px; border:1px solid #fed7aa;">' +
      '<strong style="font-size:0.85rem; display:block; margin-bottom:6px;">Modalità di trasporto autorizzate:</strong>' +
      '<label style="display:block; margin-bottom:5px; font-size:0.85rem;"><input type="checkbox" id="fChkPulmino" ' + (datiPrec.chkPulmino !== false ? 'checked' : '') + '> Pulmino/mezzo della Società</label>' +
      '<label style="display:block; margin-bottom:5px; font-size:0.85rem;"><input type="checkbox" id="fChkAutoStaff" ' + (datiPrec.chkAutoStaff !== false ? 'checked' : '') + '> Auto private di dirigenti o allenatori</label>' +
      '<label style="display:block; font-size:0.85rem;"><input type="checkbox" id="fChkAutoGen" ' + (datiPrec.chkAutoGenitori ? 'checked' : '') + '> Auto private di genitori di altri atleti</label>' +
    '</div>';
  } else {
    campiSpecifici = '<p style="font-size:0.8rem; color:var(--muted); margin:8px 0;">Se il minore ha già compiuto <strong>14 anni</strong>, inserire il suo nome e cognome per conferma consenso:</p>' +
      '<input type="text" id="fFirmaMin14" class="input" placeholder="Nome e Cognome minore (solo se ≥ 14 anni)" value="' + (datiPrec.firmaMinore14 || '') + '">';
  }

  const chkGenUnico = atleta.genitore2 ? (
    '<div style="margin:10px 0; padding:10px; background:#f3f4f6; border-radius:8px;">' +
      '<label style="font-size:0.83rem; font-weight:600; display:flex; align-items:flex-start; gap:8px;">' +
        '<input type="checkbox" id="fSoloUnGenitore" style="margin-top:3px;" ' + (datiPrec.soloUnGenitore ? 'checked' : '') + '>' +
        '<span>Dichiaro di firmare come genitore unico / affidatario esclusivo (non è richiesta la 2ª firma).</span>' +
      '</label>' +
    '</div>'
  ) : '';

  box.innerHTML = '<div class="card" style="border-left:5px solid #16a34a; margin-top:16px;">' +
    '<h3 style="margin-top:0;">' + titolo + ' — ' + atleta.nome + '</h3>' +
    '<p style="font-size:0.82rem; color:var(--muted);">Verifica i dati precompilati, integra quelli mancanti e firma con il tuo account verificato OTP (' + appData.utente.email + ').</p>' +
    '<div class="info-label">1. Dati Atleta Minorenne</div>' +
    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">' +
      '<input type="text" id="fNomeMin" class="input" placeholder="Nome Minore" value="' + nomeMin + '">' +
      '<input type="text" id="fCognomeMin" class="input" placeholder="Cognome Minore" value="' + cognomeMin + '">' +
    '</div>' +
    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">' +
      '<input type="text" id="fLuogoNascMin" class="input" placeholder="Luogo nascita Minore" value="' + (datiPrec.luogoNascitaMinore || atleta.luogoNascita || '') + '">' +
      '<input type="text" id="fDataNascMin" class="input" placeholder="Data nascita (GG/MM/AAAA)" value="' + (datiPrec.dataNascitaMinore || atleta.dataNascita || '') + '">' +
    '</div>' +
    '<input type="text" id="fComuneResMin" class="input" placeholder="Comune e Via residenza Minore" value="' + (datiPrec.comuneResMinore || atleta.indirizzo || '') + '">' +
    '<div class="info-label" style="margin-top:12px;">2. Dati 1° Genitore / Tutore</div>' +
    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">' +
      '<input type="text" id="fNomeG1" class="input" placeholder="Nome 1° Genitore" value="' + nomeG1 + '">' +
      '<input type="text" id="fCognomeG1" class="input" placeholder="Cognome 1° Genitore" value="' + cognomeG1 + '">' +
    '</div>' +
    '<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">' +
      '<input type="text" id="fLuogoNascG1" class="input" placeholder="Luogo nascita *" value="' + (datiPrec.luogoNascitaGen1 || '') + '">' +
      '<input type="text" id="fDataNascG1" class="input" placeholder="Data nascita (GG/MM/AAAA) *" value="' + (datiPrec.dataNascitaGen1 || '') + '">' +
    '</div>' +
    '<input type="text" id="fResG1" class="input" placeholder="Comune e Via residenza *" value="' + (datiPrec.comuneResGen1 || atleta.indirizzo || '') + '">' +
    extraGen1 +
    (atleta.genitore2 ? (
      '<div class="info-label" style="margin-top:12px;">3. Dati 2° Genitore / Tutore (' + atleta.genitore2 + ')</div>' +
      '<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">' +
        '<input type="text" id="fNomeG2" class="input" placeholder="Nome 2° Genitore" value="' + nomeG2 + '">' +
        '<input type="text" id="fCognomeG2" class="input" placeholder="Cognome 2° Genitore" value="' + cognomeG2 + '">' +
      '</div>' +
      '<div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">' +
        '<input type="text" id="fLuogoNascG2" class="input" placeholder="Luogo nascita 2° Genitore" value="' + (datiPrec.luogoNascitaGen2 || '') + '">' +
        '<input type="text" id="fDataNascG2" class="input" placeholder="Data nascita (GG/MM/AAAA)" value="' + (datiPrec.dataNascitaGen2 || '') + '">' +
      '</div>'
    ) : '') +
    campiSpecifici +
    chkGenUnico +
    '<div style="margin-top:12px; display:flex; gap:8px;">' +
      '<button type="button" id="btnFirmaLib" class="btn" style="background:#16a34a;" onclick="inviaFirmaLiberatoria(\'' + atleta.nome.replace(/'/g, "\\'") + '\', \'' + tipoModulo + '\')">✍️ Conferma e Firma con OTP</button>' +
      '<button type="button" class="btn-secondary" style="width:auto; margin-top:6px;" onclick="document.getElementById(\'boxCompilazioneModulo\').innerHTML=\'\'">Annulla</button>' +
    '</div>' +
    '<div id="esitoFirmaLib" style="margin-top:10px;"></div>' +
  '</div>';
  box.scrollIntoView({ behavior: 'smooth' });
}

async function inviaFirmaLiberatoria(nomeAtleta, tipoModulo) {
  const atleta = appData.atleti.find(a => a.nome === nomeAtleta);
  const btn = document.getElementById('btnFirmaLib');
  const esito = document.getElementById('esitoFirmaLib');
  const form = {
    soloUnGenitore: document.getElementById('fSoloUnGenitore') ? document.getElementById('fSoloUnGenitore').checked : false,
    nomeMinore: document.getElementById('fNomeMin').value.trim(),
    cognomeMinore: document.getElementById('fCognomeMin').value.trim(),
    luogoNascitaMinore: document.getElementById('fLuogoNascMin').value.trim(),
    dataNascitaMinore: document.getElementById('fDataNascMin').value.trim(),
    comuneResMinore: document.getElementById('fComuneResMin').value.trim(),
    viaMinore: document.getElementById('fComuneResMin').value.trim(),
    telMinore: atleta ? atleta.telefono : '',
    nomeGen1: document.getElementById('fNomeG1').value.trim(),
    cognomeGen1: document.getElementById('fCognomeG1').value.trim(),
    luogoNascitaGen1: document.getElementById('fLuogoNascG1').value.trim(),
    dataNascitaGen1: document.getElementById('fDataNascG1').value.trim(),
    comuneResGen1: document.getElementById('fResG1').value.trim(),
    viaGen1: document.getElementById('fResG1').value.trim(),
    telGen1: atleta ? atleta.telGen1 : '',
    mailGen1: atleta ? atleta.mailGen1 : '',
    nomeGen2: document.getElementById('fNomeG2') ? document.getElementById('fNomeG2').value.trim() : '',
    cognomeGen2: document.getElementById('fCognomeG2') ? document.getElementById('fCognomeG2').value.trim() : '',
    luogoNascitaGen2: document.getElementById('fLuogoNascG2') ? document.getElementById('fLuogoNascG2').value.trim() : '',
    dataNascitaGen2: document.getElementById('fDataNascG2') ? document.getElementById('fDataNascG2').value.trim() : '',
    telGen2: atleta ? atleta.telGen2 : '',
    mailGen2: atleta ? atleta.mailGen2 : ''
  };
  if (tipoModulo === 'TRASPORTO') {
    form.chkPulmino = document.getElementById('fChkPulmino').checked;
    form.chkAutoStaff = document.getElementById('fChkAutoStaff').checked;
    form.chkAutoGenitori = document.getElementById('fChkAutoGen').checked;
    form.provNascitaGen1 = document.getElementById('fProvNascG1').value.trim();
    form.provResGen1 = document.getElementById('fProvResG1').value.trim();
    form.civicoGen1 = document.getElementById('fCivicoG1').value.trim();
  } else {
    form.firmaMinore14 = document.getElementById('fFirmaMin14').value.trim();
  }
  btn.disabled = true;
  btn.textContent = "Generazione PDF firmato...";
  esito.innerHTML = "";
  const email = localStorage.getItem('invictus_email');
  const token = localStorage.getItem('invictus_token');
  try {
    const res = await chiamaServer({ azione: "firmaLiberatoriaOTP", email: email, token: token, nomeAtleta: nomeAtleta, tipoModulo: tipoModulo, form: form });
    btn.disabled = false;
    btn.textContent = "✍️ Conferma e Firma con OTP";
    if (!res.success) { esito.innerHTML = '<div class="error">' + res.message + '</div>'; return; }
    esito.innerHTML = '<div class="info-msg">✅ ' + res.message + '</div>';
    await accediConToken(email, token, true);
    renderLiberatorie();
  } catch (e) {
    btn.disabled = false;
    btn.textContent = "✍️ Conferma e Firma con OTP";
    esito.innerHTML = '<div class="error">Errore di connessione. Riprova.</div>';
  }
}

async function annullaLiberatoriaAdmin(nomeAtleta, tipoModulo) {
  if (!confirm("Vuoi annullare questa liberatoria per permettere una nuova compilazione?")) return;
  const email = localStorage.getItem('invictus_email');
  const token = localStorage.getItem('invictus_token');
  const res = await chiamaServer({ azione: "resetLiberatoria", email: email, token: token, nomeAtleta: nomeAtleta, tipoModulo: tipoModulo });
  if (!res.success) return alert(res.message || "Errore durante l'annullamento.");
  await accediConToken(email, token, true);
  renderLiberatorie();
}
