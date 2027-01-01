const NOME_FILE_EXCEL = "Database_App_Invictus.xlsx";
const ID_CARTELLA_MADRE_DOCUMENTI = "1gMKzdUfxzqyqw4I7Hsr99rN0OHoSZ4s_";
const EMAIL_MITTENTE = "info@invictusgrottazzolina.it";
const NOME_MITTENTE = "Segreteria A.S.D. Invictus FC";
const _sl = String.fromCharCode(47);
const _gh = "asd-invictus-fc.github" + ".io";
const URL_LOGO_SOCIETA = "https:" + _sl + _sl + _gh + _sl + "app" + _sl + "logo_invictus.png";
const VERSIONE_APP = "2.3";

function doPost(e) {
  try {
    const dati = JSON.parse(e.postData.contents);
    let risultato = {};
    
    if (dati.azione === "datiPubblici") {
      risultato = getDatiPubblici();
    } else if (dati.azione === "inviaComunicazione") {
      risultato = inviaComunicazioneSocieta(dati.mittente, dati.emailMittente, dati.oggetto, dati.messaggio, dati.allegatoBase64, dati.nomeFile, dati.mimeType);
    } else if (dati.azione === "richiediOTP") {
      risultato = richiediOTP(dati.email);
    } else if (dati.azione === "verificaOTP") {
      risultato = verificaOTP(dati.email, dati.codice);
    } else if (dati.azione === "loginToken") {
      risultato = loginConToken(dati.email, dati.token);
    } else if (dati.azione === "pubblica") {
      risultato = pubblicaAvviso(dati.email, dati.token, dati.titolo, dati.messaggio, dati.destinatari);
    } else if (dati.azione === "elimina") {
      risultato = eliminaAvviso(dati.email, dati.token, dati.id);
    } else if (dati.azione === "aggiornaDrive") {
      risultato = sincronizzaCacheDrive();
    } else if (dati.azione === "registraLiberatoriaCartacea") {
      risultato = registraLiberatoriaManualeAdmin(dati.email, dati.token, dati.nomeAtleta, dati.tipoModulo);
    }
    
    return ContentService.createTextOutput(JSON.stringify(risultato))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, message: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Invictus FC - Gestionale Settore Giovanile')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function normalizzaNome(testo) {
  return String(testo || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // Rimuove accenti (es. è -> e)
    .replace(/['’`\-_.,()]/g, " ")   // Sostituisce trattini, apostrofi e simboli con spazi
    .replace(/\b\d+\b/g, " ")        // Rimuove eventuali numeri isolati (es. annate)
    .trim()
    .toUpperCase()
    .split(/\s+/)
    .filter(Boolean)
    .sort()                          // Ordina alfabeticamente (Nome Cognome == Cognome Nome)
    .join(" ");
}

function leggiDatiDaExcel() {
  const files = DriveApp.getFilesByName(NOME_FILE_EXCEL);
  if (!files.hasNext()) throw new Error("File " + NOME_FILE_EXCEL + " non trovato su Drive.");
  
  const excelFile = files.next();
  const blob = excelFile.getBlob();
  
  const tempFile = Drive.Files.create(
    { name: "TEMP_INVICTUS_DB", mimeType: MimeType.GOOGLE_SHEETS },
    blob
  );
  
  const ssTemp = SpreadsheetApp.openById(tempFile.id);
  const datiTesserati = ssTemp.getSheetByName("ANAGRAFICA TESSERATI").getDataRange().getDisplayValues();
  const datiStaff = ssTemp.getSheetByName("ANAGRAFICA STAFF").getDataRange().getDisplayValues();
  
  Drive.Files.remove(tempFile.id);
  
  return { tesserati: datiTesserati, staff: datiStaff };
}

function sincronizzaCacheDrive() {
  const mappaCartelle = {};
  function esploraCartelle(cartella, livello) {
    if (livello > 5) return;
    const subFolders = cartella.getFolders();
    while (subFolders.hasNext()) {
      const f = subFolders.next();
      const nomeCartellaNorm = normalizzaNome(f.getName());
      mappaCartelle[nomeCartellaNorm] = f;
      esploraCartelle(f, livello + 1);
    }
  }
  if (ID_CARTELLA_MADRE_DOCUMENTI) {
    esploraCartelle(DriveApp.getFolderById(ID_CARTELLA_MADRE_DOCUMENTI), 1);
  }

  const sl = String.fromCharCode(47);
  const hostImg = "lh3.googleusercontent" + ".com";
  const righeCache = [["NOME_NORM", "URL_FOTO", "URL_CERTIFICATO", "URL_DOCUMENTO", "DOCS_STAFF_JSON", "DOCS_ID_JSON"]];

  for (const nomeNorm in mappaCartelle) {
    const cartella = mappaCartelle[nomeNorm];
    let urlFoto = "";
    let urlCertificato = "";
    const docsIdentita = [];
    const docsStaff = [];

    const files = cartella.getFiles();
    while (files.hasNext()) {
      const f = files.next();
      const fName = f.getName().toUpperCase();
      const mime = f.getMimeType();
      const isFoto = mime.startsWith("image/") || /\.(JPG|JPEG|PNG|WEBP|HEIC)$/i.test(fName);
      
      if (isFoto) {
        urlFoto = "https:" + sl + sl + hostImg + sl + "d" + sl + f.getId() + "=s200";
      } else {
        const nomePulitoFile = f.getName().replace(/\.pdf$/i, '');
        docsStaff.push({ nome: nomePulitoFile, url: f.getUrl() });
        if (fName.includes("IDENTIT") || fName.includes("DOCUMENTO") || fName.includes("CARTA") || fName.includes("PASSAP")) {
          docsIdentita.push({ nome: nomePulitoFile, url: f.getUrl() });
        } else if (fName.includes("CERTIFICATO") || fName.includes("MEDICO") || mime === "application/pdf") {
          if (!urlCertificato) urlCertificato = f.getUrl();
        }
      }
    }
    const urlDocPrincipale = docsIdentita.length > 0 ? docsIdentita[0].url : "";
    righeCache.push([nomeNorm, urlFoto, urlCertificato, urlDocPrincipale, JSON.stringify(docsStaff), JSON.stringify(docsIdentita)]);
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheetCache = ss.getSheetByName("Cache_Drive");
  if (!sheetCache) sheetCache = ss.insertSheet("Cache_Drive");
  sheetCache.clear();
  if (righeCache.length > 0) {
    sheetCache.getRange(1, 1, righeCache.length, 6).setValues(righeCache);
  }
  return { success: true, totaleCartelle: righeCache.length - 1 };
}

function leggiMappaDriveVeloce() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetCache = ss.getSheetByName("Cache_Drive");
  const mappa = {};
  if (!sheetCache || sheetCache.getLastRow() < 2) return mappa;
  
  const rows = sheetCache.getDataRange().getDisplayValues();
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r[0]) continue;
    let docs = [];
    let docsId = [];
    try { docs = r[4] ? JSON.parse(r[4]) : []; } catch (e) {}
    try { docsId = r[5] ? JSON.parse(r[5]) : []; } catch (e) {}
    mappa[r[0]] = {
      urlFoto: r[1] || "",
      urlCertificato: r[2] || "",
      urlDocumento: r[3] || "",
      docsStaff: docs,
      docsIdentita: docsId
    };
  }
  return mappa;
}

function leggiMappaDriveVeloce() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheetCache = ss.getSheetByName("Cache_Drive");
  const mappa = {};
  if (!sheetCache || sheetCache.getLastRow() < 2) return mappa;
  
  const rows = sheetCache.getDataRange().getDisplayValues();
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r[0]) continue;
    let docs = [];
    try { docs = r[4] ? JSON.parse(r[4]) : []; } catch (e) {}
    mappa[r[0]] = {
      urlFoto: r[1] || "",
      urlCertificato: r[2] || "",
      urlDocumento: r[3] || "",
      docsStaff: docs
    };
  }
  return mappa;
}

function calcolaEtaDaStringa(dataStr) {
  if (!dataStr) return 0;
  const s = String(dataStr).trim();
  let giorno, mese, anno;
  if (s.includes("/")) {
    const p = s.split("/");
    giorno = parseInt(p[0], 10);
    mese = parseInt(p[1], 10) - 1;
    anno = parseInt(p[2], 10);
  } else if (s.includes("-")) {
    const p = s.split("-");
    anno = parseInt(p[0], 10);
    mese = parseInt(p[1], 10) - 1;
    giorno = parseInt(p[2], 10);
  } else {
    return 0;
  }
  if (!anno) return 0;
  const oggi = new Date();
  let eta = oggi.getFullYear() - anno;
  if (oggi.getMonth() < mese || (oggi.getMonth() === mese && oggi.getDate() < giorno)) {
    eta--;
  }
  return eta;
}

function trovaUtenteInDatabase(email, db) {
  for (let i = 1; i < db.staff.length; i++) {
    const r = db.staff[i];
    if (!r[0]) continue;
    const mailStaff = (r[6] || "").trim().toLowerCase();
    if (mailStaff && mailStaff === email) {
      return {
        nome: r[0].trim(),
        email: email,
        ruolo: (r[13] || "DIRIGENTE").trim().toUpperCase(),
        squadra: (r[14] || "").trim().toUpperCase()
      };
    }
  }
  // Prima verifica se è un Genitore/Tutore (priorità sulla firma)
  for (let i = 1; i < db.tesserati.length; i++) {
    const r = db.tesserati[i];
    if (!r[0]) continue;
    const mailGen1 = (r[20] || "").trim().toLowerCase();
    const mailGen2 = (r[23] || "").trim().toLowerCase();
    if (email === mailGen1 || email === mailGen2) {
      const nomeGen = email === mailGen1 ? (r[18] || "Genitore") : (r[21] || "Genitore");
      return {
        nome: nomeGen.trim(),
        email: email,
        ruolo: "GENITORE",
        squadra: ""
      };
    }
  }
  // Altrimenti verifica se è l'email personale dell'Atleta
  for (let i = 1; i < db.tesserati.length; i++) {
    const r = db.tesserati[i];
    if (!r[0]) continue;
    const mailAtleta = (r[6] || "").trim().toLowerCase();
    if (email === mailAtleta) {
      const eta = calcolaEtaDaStringa(r[1]);
      return {
        nome: r[0].replace(/^-+|-+$/g, '').trim(),
        email: email,
        ruolo: "ATLETA",
        maggiorenne: eta >= 18,
        squadra: ""
      };
    }
  }
  return null;
}

function richiediOTP(emailInput) {
  const email = (emailInput || "").trim().toLowerCase();
  if (!email || !email.includes("@")) return { success: false, message: "Inserisci un indirizzo email valido." };
  
  const db = leggiDatiDaExcel();
  const utente = trovaUtenteInDatabase(email, db);
  if (!utente) {
    return {
      success: false,
      nonRegistrato: true,
      message: "Indirizzo email non ancora abilitato nel sistema. Puoi inviare subito una richiesta di registrazione alla segreteria."
    };
  }
  
  const codice = String(Math.floor(100000 + Math.random() * 900000));
  const props = PropertiesService.getScriptProperties();
  const scadenza = new Date().getTime() + (10 * 60 * 1000);
  props.setProperty("OTP_" + email, JSON.stringify({ codice: codice, scadenza: scadenza }));
  
  const oggetto = "Codice di accesso: " + codice + " - Portale A.S.D. Invictus FC";
  const corpoTesto = "Ciao " + utente.nome + ", il tuo codice di accesso è: " + codice + " (valido 10 minuti).";
  const corpoHtml = '<div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden; background: #ffffff;">' +
    '<div style="background: #141414; padding: 20px; text-align: center; border-bottom: 4px solid #ff6600;">' +
    '<img src="' + URL_LOGO_SOCIETA + '" alt="A.S.D. Invictus FC" style="width: 75px; height: 75px; object-fit: contain; margin-bottom: 8px;">' +
    '<h2 style="color: #ffffff; margin: 0; font-size: 18px;">A.S.D. <span style="color: #ff6600;">INVICTUS FC</span></h2></div>' +
    '<div style="padding: 25px; color: #1f2937; line-height: 1.5;"><p style="margin-top: 0;">Ciao <strong>' + utente.nome + '</strong>,</p>' +
    '<p>ecco il tuo codice di verifica per accedere all\'Area Riservata:</p>' +
    '<div style="background: #fff7ed; border: 2px dashed #ff6600; border-radius: 10px; padding: 16px; text-align: center; margin: 20px 0;">' +
    '<span style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #141414;">' + codice + '</span></div>' +
    '<p style="font-size: 13px; color: #6b7280;">Il codice è valido per <strong>10 minuti</strong>.</p></div></div>';
    
  GmailApp.sendEmail(email, oggetto, corpoTesto, { from: EMAIL_MITTENTE, name: NOME_MITTENTE, htmlBody: corpoHtml });
  return { success: true, message: "Codice inviato a " + email };
}

function verificaOTP(emailInput, codiceInput) {
  const email = (emailInput || "").trim().toLowerCase();
  const codice = (codiceInput || "").trim();
  if (!email || !codice) return { success: false, message: "Inserisci il codice a 6 cifre ricevuto via email." };
  
  const props = PropertiesService.getScriptProperties();
  const raw = props.getProperty("OTP_" + email);
  if (!raw) return { success: false, message: "Codice scaduto o non richiesto. Richiedi un nuovo codice." };
  
  const otpData = JSON.parse(raw);
  if (new Date().getTime() > otpData.scadenza) {
    props.deleteProperty("OTP_" + email);
    return { success: false, message: "Codice scaduto (oltre 10 minuti). Richiedine uno nuovo." };
  }
  if (otpData.codice !== codice) {
    return { success: false, message: "Codice errato. Controlla l'email e riprova." };
  }
  
  props.deleteProperty("OTP_" + email);
  
  // Genera token valido 180 giorni e mantiene attivi fino a 5 dispositivi (PC + Smartphone)
  const nuovoToken = Utilities.getUuid() + "-" + new Date().getTime();
  const scadenzaToken = new Date().getTime() + (180 * 24 * 60 * 60 * 1000);
  
  let listaToken = [];
  const rawTokens = props.getProperty("TOKENS_" + email);
  if (rawTokens) {
    try { listaToken = JSON.parse(rawTokens); } catch (e) { listaToken = []; }
  }
  
  const ora = new Date().getTime();
  listaToken = listaToken.filter(t => t.scadenza > ora);
  listaToken.push({ token: nuovoToken, scadenza: scadenzaToken });
  if (listaToken.length > 5) listaToken = listaToken.slice(-5);
  
  props.setProperty("TOKENS_" + email, JSON.stringify(listaToken));
  
  return caricaDatiUtenteAutorizzato(email, nuovoToken);
}

function validaToken(email, token) {
  if (!email || !token) return false;
  const props = PropertiesService.getScriptProperties();
  const ora = new Date().getTime();

  // Controlla la nuova lista multi-dispositivo
  const rawTokens = props.getProperty("TOKENS_" + email);
  if (rawTokens) {
    try {
      const listaToken = JSON.parse(rawTokens);
      if (listaToken.some(t => t.token === token && ora < t.scadenza)) {
        return true;
      }
    } catch (e) {}
  }

  // Retrocompatibilità con il vecchio token singolo
  const rawSingle = props.getProperty("TOKEN_" + email);
  if (rawSingle) {
    try {
      const tData = JSON.parse(rawSingle);
      if (tData.token === token && ora < tData.scadenza) return true;
    } catch (e) {}
  }
  
  return false;
}

function loginConToken(emailInput, tokenInput) {
  const email = (emailInput || "").trim().toLowerCase();
  if (!validaToken(email, tokenInput)) {
    return { success: false, sessioneScaduta: true, message: "Sessione scaduta. Effettua nuovamente l'accesso con codice OTP." };
  }
  return caricaDatiUtenteAutorizzato(email, tokenInput);
}

function caricaDatiUtenteAutorizzato(email, token) {
  const db = leggiDatiDaExcel();
  const utente = trovaUtenteInDatabase(email, db);
  if (!utente) {
    return { success: false, sessioneScaduta: true, message: "Utente non più abilitato." };
  }

  const mappaDrive = leggiMappaDriveVeloce();
  const listaAtleti = [];
  for (let i = 1; i < db.tesserati.length; i++) {
    const r = db.tesserati[i];
    if (!r[0]) continue;
    
    const nomeGrezzo = r[0].trim();
    const altraSede = nomeGrezzo.startsWith("-") && nomeGrezzo.endsWith("-");
    const nomePulito = nomeGrezzo.replace(/^-+|-+$/g, '').trim();
    const annata = (r[25] || "").trim();
    const eta = calcolaEtaDaStringa(r[1]);
    
    let visibile = false;
    if (utente.ruolo === "AMMINISTRATORE" || utente.ruolo === "DIRIGENTE") {
      visibile = true;
    } else if (utente.ruolo === "ALLENATORE") {
      if (utente.squadra === "TUTTE" || utente.squadra.includes(annata)) visibile = true;
    } else if (utente.ruolo === "GENITORE" || utente.ruolo === "ATLETA") {
      const mA = (r[6] || "").trim().toLowerCase();
      const m1 = (r[20] || "").trim().toLowerCase();
      const m2 = (r[23] || "").trim().toLowerCase();
      if (email === mA || email === m1 || email === m2) visibile = true;
    }
    
    if (visibile) {
      const infoDrive = mappaDrive[normalizzaNome(nomePulito)] || { urlFoto: "", urlCertificato: "", urlDocumento: "", docsIdentita: [] };
      listaAtleti.push({
        nome: nomePulito,
        altraSede: altraSede,
        maggiorenne: eta >= 18,
        dataNascita: r[1],
        luogoNascita: r[2],
        indirizzo: r[3] + (r[4] ? " - " + r[4] : ""),
        telefono: r[5],
        email: r[6],
        codiceFiscale: r[7],
        documento: r[8],
        statoTesseramento: r[9],
        matricola: r[10],
        tessera: r[11],
        tipoCertificato: r[12],
        scadenzaCertificato: r[13],
        giorniScadenza: parseInt(r[14]) || 0,
        genitore1: r[18],
        telGen1: r[19],
        mailGen1: r[20],
        genitore2: r[21],
        telGen2: r[22],
        mailGen2: r[23],
        annata: annata,
        magliaNeroArancio: r[27],
        magliaAmaranto: r[28],
        magliaSanMarco: r[29],
        urlFoto: infoDrive.urlFoto,
        urlCertificato: infoDrive.urlCertificato,
        urlDocumento: infoDrive.urlDocumento,
        documentiIdentita: infoDrive.docsIdentita || []
      });
    }
  }

  const listaStaff = [];
  if (utente.ruolo !== "GENITORE" && utente.ruolo !== "ATLETA") {
    for (let i = 1; i < db.staff.length; i++) {
      const r = db.staff[i];
      if (!r[0]) continue;
      const nomeStaff = r[0].trim();
      const infoDrive = mappaDrive[normalizzaNome(nomeStaff)] || { urlFoto: "", docsStaff: [] };
      listaStaff.push({
        nome: nomeStaff,
        dataNascita: r[1],
        luogoNascita: r[2],
        indirizzo: r[3] + (r[4] ? " - " + r[4] : ""),
        telefono: r[5],
        email: r[6],
        codiceFiscale: r[7],
        documento: r[8],
        qualifica: (r[12] || "").trim(),
        ruolo: (r[13] || "STAFF").trim().toUpperCase(),
        squadra: (r[14] || "").trim().toUpperCase(),
        urlFoto: infoDrive.urlFoto,
        documenti: infoDrive.docsStaff
      });
    }
  }
  
  const bacheca = leggiBachecaUtente(utente, listaAtleti);
  const liberatorie = leggiStatoLiberatorie(utente, listaAtleti);
  return {
    success: true,
    appVersion: VERSIONE_APP,
    token: token,
    utente: utente,
    atleti: listaAtleti,
    staff: listaStaff,
    bacheca: bacheca,
    liberatorie: liberatorie
  };
}

  const listaStaff = [];
  if (utente.ruolo !== "GENITORE") {
    for (let i = 1; i < db.staff.length; i++) {
      const r = db.staff[i];
      if (!r[0]) continue;
      const nomeStaff = r[0].trim();
      const infoDrive = mappaDrive[normalizzaNome(nomeStaff)] || { urlFoto: "", docsStaff: [] };
            listaStaff.push({
        nome: nomeStaff,
        dataNascita: r[1],
        luogoNascita: r[2],
        indirizzo: r[3] + (r[4] ? " - " + r[4] : ""),
        telefono: r[5],
        email: r[6],
        codiceFiscale: r[7],
        documento: r[8],
        qualifica: (r[12] || "").trim(),
        ruolo: (r[13] || "STAFF").trim().toUpperCase(),
        squadra: (r[14] || "").trim().toUpperCase(),
        urlFoto: infoDrive.urlFoto,
        documenti: infoDrive.docsStaff
      });
    }
  }

function leggiBachecaUtente(utente, listaAtleti) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("Bacheca");
  const rows = sheet.getDataRange().getDisplayValues();
  const avvisi = [];
  const annateAtleti = listaAtleti.map(a => a.annata);
  for (let i = rows.length - 1; i >= 1; i--) {
    const r = rows[i];
    if (!r[2]) continue;
    const dest = (r[4] || "TUTTI").trim().toUpperCase();
    let mostra = false;
    if (utente.ruolo === "AMMINISTRATORE" || utente.ruolo === "DIRIGENTE" || dest === "TUTTI") mostra = true;
    else if (dest === utente.email.toUpperCase()) mostra = true;
    else if (utente.ruolo === "ALLENATORE" && (utente.squadra === "TUTTE" || utente.squadra.includes(dest))) mostra = true;
    else if (utente.ruolo === "GENITORE" && annateAtleti.includes(dest)) mostra = true;
    if (mostra) {
      avvisi.push({ id: String(r[0]), data: r[1], titolo: r[2], messaggio: r[3], destinatari: r[4], autore: r[5] });
    }
  }
  return avvisi;
}

function pubblicaAvviso(emailInput, tokenInput, titolo, messaggio, destinatari) {
  const email = (emailInput || "").trim().toLowerCase();
  if (!validaToken(email, tokenInput)) return { success: false, message: "Sessione non valida." };
  const db = leggiDatiDaExcel();
  const utente = trovaUtenteInDatabase(email, db);
  if (!utente || utente.ruolo !== "AMMINISTRATORE") {
    return { success: false, message: "Permesso negato: solo gli amministratori possono pubblicare avvisi." };
  }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("Bacheca");
  const id = String(new Date().getTime());
  const oggi = Utilities.formatDate(new Date(), "Europe/Rome", "yyyy-MM-dd HH:mm");
  sheet.appendRow([id, oggi, titolo, messaggio, destinatari.toUpperCase(), utente.nome]);
  return { success: true };
}

function eliminaAvviso(emailInput, tokenInput, idAvviso) {
  const email = (emailInput || "").trim().toLowerCase();
  if (!validaToken(email, tokenInput)) return { success: false, message: "Sessione non valida." };
  const db = leggiDatiDaExcel();
  const utente = trovaUtenteInDatabase(email, db);
  if (!utente || utente.ruolo !== "AMMINISTRATORE") {
    return { success: false, message: "Permesso negato: solo gli amministratori possono eliminare avvisi." };
  }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("Bacheca");
  const rows = sheet.getDataRange().getDisplayValues();
  for (let i = rows.length - 1; i >= 1; i--) {
    if (String(rows[i][0]) === String(idAvviso)) {
      sheet.deleteRow(i + 1);
      return { success: true };
    }
  }
  return { success: false };
}

function controllaScadenzeCertificati() {
  const db = leggiDatiDaExcel();
  const rows = db.tesserati;
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const logSheet = ss.getSheetByName("Log_Notifiche");
  const logData = logSheet.getDataRange().getDisplayValues();
  const oggi = new Date();
  oggi.setHours(0, 0, 0, 0);
  const oggiStr = Utilities.formatDate(oggi, "Europe/Rome", "yyyy-MM-dd");
  
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r[0] || !r[13]) continue;
    const nome = r[0].replace(/^-+|-+$/g, '').trim();
    const scadStr = r[13].trim();
    const parti = scadStr.split("-");
    if (parti.length !== 3) continue;
    const dataScad = new Date(parti[0], parti[1] - 1, parti[2]);
    const diffGiorni = Math.round((dataScad - oggi) / (1000 * 60 * 60 * 24));
    let tipoAvviso = "";
    if (diffGiorni === 30) tipoAvviso = "30_GIORNI";
    else if (diffGiorni === 15) tipoAvviso = "15_GIORNI";
    else if (diffGiorni <= 0) tipoAvviso = "SCADUTO";
    else continue;
    
    const emails = [r[6], r[20], r[23]].map(e => (e || "").trim()).filter((e, idx, arr) => e.includes("@") && arr.indexOf(e) === idx);
    if (emails.length === 0) continue;
    if (logData.some(l => l[1] === nome && l[2] === scadStr && l[3] === tipoAvviso)) continue;
    
    const isScaduto = diffGiorni <= 0;
    const coloreBanner = isScaduto ? "#dc2626" : "#d97706";
    const statoTesto = isScaduto ? `SCADUTO il ${scadStr}` : `In scadenza tra ${diffGiorni} giorni (${scadStr})`;
    
    const oggetto = isScaduto
      ? `URGENTE: Certificato medico SCADUTO - ${nome} (A.S.D. Invictus FC)`
      : `Promemoria scadenza certificato medico (${diffGiorni} gg) - ${nome}`;
      
    const corpoTesto = `Gentile Genitore / Atleta, il certificato medico sportivo (${r[12]}) di ${nome} è ${statoTesto}. Ti preghiamo di provvedere al rinnovo e consegnare copia in segreteria.`;
    
    const corpoHtml = `
      <div style="font-family: Arial, sans-serif; max-width: 540px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden; background: #ffffff;">
        <div style="background: #141414; padding: 20px; text-align: center; border-bottom: 4px solid #ff6600;">
          <img src="${URL_LOGO_SOCIETA}" alt="A.S.D. Invictus FC" style="width: 75px; height: 75px; object-fit: contain; margin-bottom: 8px;">
          <h2 style="color: #ffffff; margin: 0; font-size: 18px; letter-spacing: 0.5px;">A.S.D. <span style="color: #ff6600;">INVICTUS FC</span></h2>
        </div>
        <div style="padding: 25px; color: #1f2937; line-height: 1.5;">
          <p style="margin-top: 0;">Gentile Genitore / Atleta,</p>
          <p>ti informiamo che il certificato medico sportivo (<strong>${r[12] || "Agonistico / Non Agonistico"}</strong>) relativo all'atleta <strong>${nome}</strong> risulta:</p>
          <div style="background: #fef2f2; border-left: 5px solid ${coloreBanner}; padding: 14px; border-radius: 6px; margin: 18px 0; font-weight: bold; color: ${coloreBanner};">
            ${statoTesto}
          </div>
          <p>Ti preghiamo di provvedere al rinnovo e consegnare copia presso la segreteria per consentire il regolare svolgimento degli allenamenti e delle gare ufficiali.</p>
          <p style="margin-bottom: 0;">Sportivi saluti,<br><strong>Segreteria A.S.D. Invictus FC</strong></p>
        </div>
        <div style="background: #f3f4f6; padding: 12px; text-align: center; font-size: 12px; color: #6b7280;">
          Segreteria A.S.D. Invictus FC • Grottazzolina (FM)
        </div>
      </div>
    `;
    
    GmailApp.sendEmail(emails.join(","), oggetto, corpoTesto, {
      from: EMAIL_MITTENTE,
      name: NOME_MITTENTE,
      htmlBody: corpoHtml
    });
    logSheet.appendRow([oggiStr, nome, scadStr, tipoAvviso, emails.join(", ")]);
  }
}
function testPermessi() {
  Logger.log(GmailApp.getAliases());
}

function getDatiPubblici() {
  const db = leggiDatiDaExcel();
  const mappaDrive = leggiMappaDriveVeloce();
  
  const atletiPubblici = [];
  for (let i = 1; i < db.tesserati.length; i++) {
    const r = db.tesserati[i];
    if (!r[0]) continue;
    const nomePulito = r[0].trim().replace(/^-+|-+$/g, '').trim();
    const annata = (r[25] || "").trim();
    const infoDrive = mappaDrive[normalizzaNome(nomePulito)] || { urlFoto: "" };
    atletiPubblici.push({
      nome: nomePulito,
      annata: annata,
      urlFoto: infoDrive.urlFoto
    });
  }

  const staffPubblico = [];
  for (let i = 1; i < db.staff.length; i++) {
    const r = db.staff[i];
    if (!r[0]) continue;
    const nomeStaff = r[0].trim();
    const infoDrive = mappaDrive[normalizzaNome(nomeStaff)] || { urlFoto: "" };
    staffPubblico.push({
      nome: nomeStaff,
      qualifica: (r[12] || "").trim(),
      telefono: r[5] || "",
      email: r[6] || "",
      urlFoto: infoDrive.urlFoto
    });
  }

    return { success: true, appVersion: VERSIONE_APP, atleti: atletiPubblici, staff: staffPubblico };
}

function inviaComunicazioneSocieta(mittente, emailMittente, oggetto, messaggio, allegatoBase64, nomeFile, mimeType) {
  if (!mittente || !emailMittente || !messaggio) {
    return { success: false, message: "Compila nome, email e messaggio." };
  }
  const opzioni = {
    from: EMAIL_MITTENTE,
    name: NOME_MITTENTE,
    replyTo: emailMittente
  };
  if (allegatoBase64 && nomeFile) {
    const bytes = Utilities.base64Decode(allegatoBase64);
    const blob = Utilities.newBlob(bytes, mimeType || "application/octet-stream", nomeFile);
    opzioni.attachments = [blob];
  }
  const testoCompleto = "Nuova comunicazione inviata dall'App Invictus FC:\n\n" +
    "Mittente: " + mittente + "\n" +
    "Email di risposta: " + emailMittente + "\n" +
    "Oggetto: " + (oggetto || "Comunicazione generale") + "\n\n" +
    "Messaggio:\n" + messaggio;

  GmailApp.sendEmail(EMAIL_MITTENTE, "[APP] " + (oggetto || "Comunicazione") + " - " + mittente, testoCompleto, opzioni);
  return { success: true, message: "Comunicazione inviata con successo alla segreteria!" };
}
function preparaModelliLiberatorie() {
  // 1. Prepara Modello Trasporto
  const filesTr = DriveApp.getFilesByName("Modello_Liberatoria_Trasporto");
  if (filesTr.hasNext()) {
    const fileTr = filesTr.next();
    if (fileTr.getMimeType() === MimeType.GOOGLE_DOCS) {
      const docTr = DocumentApp.openById(fileTr.getId());
      const bodyTr = docTr.getBody();
      bodyTr.replaceText("Il/La sottoscritto/a\\s+_+", "Il/La sottoscritto/a {{NOME_GEN1}}");
      bodyTr.replaceText("Nato/a\\s+a\\s+_+\\s+\\(Prov\\.\\s*_+\\)\\s+il\\s+_+\\s*/\\s*_+\\s*/\\s*_+", "Nato/a a {{LUOGO_NASCITA_GEN1}} (Prov. {{PROV_NASCITA_GEN1}}) il {{DATA_NASCITA_GEN1}}");
      bodyTr.replaceText("residente in\\s+_+\\s+\\(Prov\\.\\s*_+\\)\\s+Via/Piazza\\s+_+\\s+n\\.\\s*_+", "residente in {{COMUNE_RES_GEN1}} (Prov. {{PROV_RES_GEN1}}) Via/Piazza {{VIA_GEN1}} n. {{CIVICO_GEN1}}");
      bodyTr.replaceText("Nome e Cognome del minore:\\s*_+", "Nome e Cognome del minore: {{NOME_COMPLETO_MINORE}}");
      bodyTr.replaceText("nato/a a\\s+_+\\s+\\(Prov\\.\\s*_+\\)\\s+il\\s+_+\\s*/\\s*_+\\s*/\\s*_+", "nato/a a {{LUOGO_NASCITA_MINORE}} (Prov. {{PROV_NASCITA_MINORE}}) il {{DATA_NASCITA_MINORE}}");
      bodyTr.replaceText("2026/2027", "{{STAGIONE_SPORTIVA}}");
      bodyTr.replaceText("☐\\s+Tramite pulmino", "{{CHK_PULMINO}} Tramite pulmino");
      bodyTr.replaceText("☐\\s+Tramite automobili private guidate da dirigenti", "{{CHK_AUTO_STAFF}} Tramite automobili private guidate da dirigenti");
      bodyTr.replaceText("☐\\s+Tramite automobili private guidate da genitori", "{{CHK_AUTO_GENITORI}} Tramite automobili private guidate da genitori");
      bodyTr.replaceText("Luogo e Data:\\s*_+", "Luogo e Data: {{LUOGO_DATA_FIRMA}}");
      bodyTr.replaceText("_+\\s{10,}_+", "{{FIRMA_OTP_GEN1}}                    {{FIRMA_OTP_GEN2}}");
      docTr.saveAndClose();
      Logger.log("ID_DOC_TRASPORTO = " + fileTr.getId());
    }
  }

  // 2. Prepara Modello Foto e Video
  const filesFv = DriveApp.getFilesByName("Modello_Liberatoria_Foto_Video");
  if (filesFv.hasNext()) {
    const fileFv = filesFv.next();
    if (fileFv.getMimeType() === MimeType.GOOGLE_DOCS) {
      const docFv = DocumentApp.openById(fileFv.getId());
      const bodyFv = docFv.getBody();
      // Minore
      bodyFv.replaceText("Nome\\s+_+", "Nome {{NOME_MINORE}}");
      bodyFv.replaceText("Cognome\\s+_+", "Cognome {{COGNOME_MINORE}}");
      bodyFv.replaceText("nato/a a\\s+_+", "nato/a a {{LUOGO_NASCITA_MINORE}}");
      bodyFv.replaceText("il\\s+_+", "il {{DATA_NASCITA_MINORE}}");
      bodyFv.replaceText("Residente a\\s+_+", "Residente a {{COMUNE_RES_MINORE}}");
      bodyFv.replaceText("in via\\s+_+", "in via {{VIA_MINORE}}");
      bodyFv.replaceText("Telefono \\(eventuale\\)\\s*_+", "Telefono (eventuale) {{TEL_MINORE}}");
      // Firme
      bodyFv.replaceText("Luogo e data\\s+_+", "Luogo e data {{LUOGO_DATA_FIRMA}}");
      bodyFv.replaceText("Firma\\s+X\\s+_+\\s+Firma\\s+X\\s+_+", "Firma X {{FIRMA_OTP_GEN1}}    Firma X {{FIRMA_OTP_GEN2}}");
      bodyFv.replaceText("Firma del minore di 14 anni compiuti:\\s*_+", "Firma del minore di 14 anni compiuti: {{FIRMA_MINORE_14}}");
      docFv.saveAndClose();
      Logger.log("ID_DOC_FOTO_VIDEO = " + fileFv.getId());
    }
  }
}
function inviaRichiestaRegistrazione(dati) {
  const email = (dati.email || "").trim().toLowerCase();
  const nome = (dati.nome || "").trim();
  const ruolo = (dati.ruolo || "GENITORE").trim().toUpperCase();
  const telefono = (dati.telefono || "").trim();
  const dettaglio = (dati.dettaglio || "").trim();

  if (!email || !email.includes("@") || !nome) {
    return { success: false, message: "Inserisci almeno Nome, Cognome ed Email." };
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName("Richieste_Accesso");
  if (!sheet) {
    sheet = ss.insertSheet("Richieste_Accesso");
    sheet.appendRow(["DATA", "RUOLO_RICHIESTO", "NOME_COGNOME", "EMAIL", "TELEFONO", "DETTAGLIO_FIGLIO_SQUADRA", "STATO"]);
  }
  const oggi = Utilities.formatDate(new Date(), "Europe/Rome", "yyyy-MM-dd HH:mm");
  sheet.appendRow([oggi, ruolo, nome, email, telefono, dettaglio, "DA_ABILITARE"]);

  const oggetto = "[APP] Nuova richiesta abilitazione: " + nome + " (" + ruolo + ")";
  const corpo = "È arrivata una nuova richiesta di registrazione dall'App Invictus FC:\n\n" +
    "Ruolo richiesto: " + ruolo + "\n" +
    "Nome e Cognome: " + nome + "\n" +
    "Email da inserire in anagrafica: " + email + "\n" +
    "Telefono: " + (telefono || "-") + "\n" +
    "Riferimento (Atleta / Annata / Qualifica): " + (dettaglio || "-") + "\n\n" +
    "Inserisci questa email nel foglio Database_App_Invictus per abilitare immediatamente l'accesso con codice OTP.";

  GmailApp.sendEmail(EMAIL_MITTENTE, oggetto, corpo, {
    from: EMAIL_MITTENTE,
    name: NOME_MITTENTE,
    replyTo: email
  });

  return {
    success: true,
    message: "Richiesta inviata alla segreteria! Riceverai conferma appena la tua email sarà inserita in anagrafica."
  };
}
function leggiStatoLiberatorie(utente, listaAtleti) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName("Stato_Liberatorie");
  if (!sheet) {
    sheet = ss.insertSheet("Stato_Liberatorie");
    sheet.appendRow(["NOME_ATLETA", "TIPO_MODULO", "STATO", "FIRMA_GEN1", "DATA_GEN1", "FIRMA_GEN2", "DATA_GEN2", "URL_PDF", "DATI_JSON"]);
    return [];
  }
  const rows = sheet.getDataRange().getDisplayValues();
  const nomiVisibili = listaAtleti.map(a => normalizzaNome(a.nome));
  const risultato = [];

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (!r[0]) continue;
    if (nomiVisibili.includes(normalizzaNome(r[0]))) {
      risultato.push({
        nomeAtleta: r[0],
        tipoModulo: r[1],
        stato: r[2],
        firmaGen1: r[3],
        dataGen1: r[4],
        firmaGen2: r[5],
        dataGen2: r[6],
        urlPdf: r[7],
        datiJson: r[8] || "{}"
      });
    }
  }
  return risultato;
}

function firmaLiberatoriaConOTP(dati) {
  const email = (dati.email || "").trim().toLowerCase();
  const token = (dati.token || "").trim();
  if (!validaToken(email, token)) {
    return { success: false, message: "Sessione non valida. Effettua nuovamente l'accesso." };
  }

  const db = leggiDatiDaExcel();
  const utente = trovaUtenteInDatabase(email, db);
  if (!utente || utente.ruolo !== "GENITORE") {
    return { success: false, message: "Solo un genitore o tutore può firmare le liberatorie per minorenni." };
  }

  const nomeAtletaTarget = (dati.nomeAtleta || "").trim();
  const tipoModulo = (dati.tipoModulo || "").trim(); // "TRASPORTO" oppure "FOTO_VIDEO"
  const form = dati.form || {};

  // Trova la riga dell'atleta nell'Excel
  let rowAtleta = null;
  for (let i = 1; i < db.tesserati.length; i++) {
    const r = db.tesserati[i];
    if (!r[0]) continue;
    const nomePulito = r[0].trim().replace(/^-+|-+$/g, '').trim();
    if (normalizzaNome(nomePulito) === normalizzaNome(nomeAtletaTarget)) {
      rowAtleta = r;
      break;
    }
  }
  if (!rowAtleta) return { success: false, message: "Atleta non trovato in anagrafica." };

  const mailGen1 = (rowAtleta[20] || "").trim().toLowerCase();
  const mailGen2 = (rowAtleta[23] || "").trim().toLowerCase();
  if (email !== mailGen1 && email !== mailGen2) {
    return { success: false, message: "Non risulti registrato come genitore/tutore per questo atleta." };
  }

  const haSecondoGenitore = Boolean(mailGen1 && mailGen2 && mailGen1 !== mailGen2);
  const oraStr = Utilities.formatDate(new Date(), "Europe/Rome", "dd/MM/yyyy HH:mm");
  const timbroFirma = utente.nome + " (" + email + ") - OTP Verificato il " + oraStr;

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName("Stato_Liberatorie");
  if (!sheet) {
    sheet = ss.insertSheet("Stato_Liberatorie");
    sheet.appendRow(["NOME_ATLETA", "TIPO_MODULO", "STATO", "FIRMA_GEN1", "DATA_GEN1", "FIRMA_GEN2", "DATA_GEN2", "URL_PDF", "DATI_JSON"]);
  }

  const rows = sheet.getDataRange().getDisplayValues();
  let rigaEsistente = -1;
  for (let i = 1; i < rows.length; i++) {
    if (normalizzaNome(rows[i][0]) === normalizzaNome(nomeAtletaTarget) && rows[i][1] === tipoModulo) {
      rigaEsistente = i + 1;
      break;
    }
  }

  let firma1 = rigaEsistente > 0 ? rows[rigaEsistente - 1][3] : "";
  let data1 = rigaEsistente > 0 ? rows[rigaEsistente - 1][4] : "";
  let firma2 = rigaEsistente > 0 ? rows[rigaEsistente - 1][5] : "";
  let data2 = rigaEsistente > 0 ? rows[rigaEsistente - 1][6] : "";
  let formPrecedente = {};
  if (rigaEsistente > 0 && rows[rigaEsistente - 1][8]) {
    try { formPrecedente = JSON.parse(rows[rigaEsistente - 1][8]); } catch (e) {}
  }

  const datiUniti = Object.assign({}, formPrecedente, form);

  if (email === mailGen1 || !haSecondoGenitore) {
    if (firma1 && email === mailGen2) {
      firma2 = timbroFirma;
      data2 = oraStr;
    } else {
      firma1 = timbroFirma;
      data1 = oraStr;
    }
  } else if (email === mailGen2) {
    if (!firma1) {
      firma1 = timbroFirma;
      data1 = oraStr;
    } else {
      firma2 = timbroFirma;
      data2 = oraStr;
    }
  }

  const completato = !haSecondoGenitore || (Boolean(firma1) && Boolean(firma2));
  const nuovoStato = completato ? "COMPLETATO" : "IN_ATTESA_2_FIRMA";
  let urlPdfFinale = "";

  if (completato) {
    urlPdfFinale = generaPdfLiberatoria(nomeAtletaTarget, tipoModulo, datiUniti, firma1, firma2, oraStr);
  } else {
    // Avvisa via email l'altro genitore che manca la sua firma
    const emailAltroGen = (email === mailGen1) ? mailGen2 : mailGen1;
    const nomeModuloLeggibile = tipoModulo === "TRASPORTO" ? "Autorizzazione al Trasporto" : "Liberatoria Foto e Video";
    const oggetto = "Richiesta 2ª firma genitoriale: " + nomeModuloLeggibile + " - " + nomeAtletaTarget;
    const corpo = "Gentile Genitore,\n\n" +
      utente.nome + " ha appena compilato e firmato digitalmente il modulo '" + nomeModuloLeggibile + "' per l'atleta " + nomeAtletaTarget + ".\n\n" +
      "Per completare la procedura è necessaria anche la tua controfirma: accedi all'App A.S.D. Invictus FC con la tua email (" + emailAltroGen + "), entra nella sezione 'Liberatorie' e conferma con il tuo codice OTP.\n\n" +
      "Cordiali saluti,\nSegreteria A.S.D. Invictus FC";
    GmailApp.sendEmail(emailAltroGen, oggetto, corpo, { from: EMAIL_MITTENTE, name: NOME_MITTENTE });
  }

  const rigaDati = [nomeAtletaTarget, tipoModulo, nuovoStato, firma1, data1, firma2, data2, urlPdfFinale, JSON.stringify(datiUniti)];
  if (rigaEsistente > 0) {
    sheet.getRange(rigaEsistente, 1, 1, 9).setValues([rigaDati]);
  } else {
    sheet.appendRow(rigaDati);
  }

  return {
    success: true,
    stato: nuovoStato,
    urlPdf: urlPdfFinale,
    message: completato
      ? "Modulo firmato e archiviato in PDF con successo!"
      : "1ª firma registrata! Abbiamo inviato un'email all'altro genitore per completare la 2ª firma."
  };
}

function generaPdfLiberatoria(nomeAtleta, tipoModulo, d, firma1, firma2, oraStr) {
  const templateId = tipoModulo === "TRASPORTO" ? ID_DOC_TRASPORTO : ID_DOC_FOTO_VIDEO;
  const nomeFileFinale = (tipoModulo === "TRASPORTO" ? "Liberatoria_Trasporto_" : "Liberatoria_Foto_Video_") + nomeAtleta.replace(/\s+/g, "_");

  const copiaDoc = DriveApp.getFileById(templateId).makeCopy("TEMP_" + nomeFileFinale);
  const doc = DocumentApp.openById(copiaDoc.getId());
  const body = doc.getBody();

  const mappaCampi = {
    "{{NOME_GEN1}}": d.nomeGen1 || "",
    "{{COGNOME_GEN1}}": d.cognomeGen1 || "",
    "{{LUOGO_NASCITA_GEN1}}": d.luogoNascitaGen1 || "",
    "{{PROV_NASCITA_GEN1}}": d.provNascitaGen1 || "",
    "{{DATA_NASCITA_GEN1}}": d.dataNascitaGen1 || "",
    "{{COMUNE_RES_GEN1}}": d.comuneResGen1 || "",
    "{{RESIDENZA_GEN1}}": d.comuneResGen1 || "",
    "{{PROV_RES_GEN1}}": d.provResGen1 || "",
    "{{VIA_GEN1}}": d.viaGen1 || "",
    "{{CIVICO_GEN1}}": d.civicoGen1 || "",
    "{{TEL_GEN1}}": d.telGen1 || "",
    "{{MAIL_GEN1}}": d.mailGen1 || "",
    "{{NOME_GEN2}}": d.nomeGen2 || "",
    "{{COGNOME_GEN2}}": d.cognomeGen2 || "",
    "{{LUOGO_NASCITA_GEN2}}": d.luogoNascitaGen2 || "",
    "{{DATA_NASCITA_GEN2}}": d.dataNascitaGen2 || "",
    "{{RESIDENZA_GEN2}}": d.residenzaGen2 || "",
    "{{VIA_GEN2}}": d.viaGen2 || "",
    "{{TEL_GEN2}}": d.telGen2 || "",
    "{{MAIL_GEN2}}": d.mailGen2 || "",
    "{{NOME_MINORE}}": d.nomeMinore || "",
    "{{COGNOME_MINORE}}": d.cognomeMinore || "",
    "{{NOME_COMPLETO_MINORE}}": nomeAtleta,
    "{{LUOGO_NASCITA_MINORE}}": d.luogoNascitaMinore || "",
    "{{PROV_NASCITA_MINORE}}": d.provNascitaMinore || "",
    "{{DATA_NASCITA_MINORE}}": d.dataNascitaMinore || "",
    "{{COMUNE_RES_MINORE}}": d.comuneResMinore || "",
    "{{VIA_MINORE}}": d.viaMinore || "",
    "{{TEL_MINORE}}": d.telMinore || "",
    "{{STAGIONE_SPORTIVA}}": d.stagione || "2026/2027",
    "{{CHK_PULMINO}}": d.chkPulmino ? "☑" : "☐",
    "{{CHK_AUTO_STAFF}}": d.chkAutoStaff ? "☑" : "☐",
    "{{CHK_AUTO_GENITORI}}": d.chkAutoGenitori ? "☑" : "☐",
    "{{LUOGO_DATA_FIRMA}}": "Grottazzolina, " + oraStr.split(" ")[0],
    "{{FIRMA_OTP_GEN1}}": firma1 || "",
    "{{FIRMA_OTP_GEN2}}": firma2 || "",
    "{{FIRMA_MINORE_14}}": d.firmaMinore14 || ""
  };

  for (const key in mappaCampi) {
    body.replaceText(key.replace(/[{}]/g, "\\$&"), mappaCampi[key]);
  }
  doc.saveAndClose();

  const pdfBlob = copiaDoc.getAs(MimeType.PDF).setName(nomeFileFinale + ".pdf");
  Drive.Files.remove(copiaDoc.getId());

  // Cerca la cartella Drive dell'atleta per archiviarvi direttamente il PDF
  let cartellaDestinazione = DriveApp.getFolderById(ID_CARTELLA_MADRE_DOCUMENTI);
  const nomeNorm = normalizzaNome(nomeAtleta);
  function trovaCartellaAtleta(cartella, liv) {
    if (liv > 5) return null;
    const subs = cartella.getFolders();
    while (subs.hasNext()) {
      const f = subs.next();
      if (normalizzaNome(f.getName()) === nomeNorm) return f;
      const trovata = trovaCartellaAtleta(f, liv + 1);
      if (trovata) return trovata;
    }
    return null;
  }
  const cartellaAtleta = trovaCartellaAtleta(cartellaDestinazione, 1);
  if (cartellaAtleta) cartellaDestinazione = cartellaAtleta;

  const filePdf = cartellaDestinazione.createFile(pdfBlob);
  return filePdf.getUrl();
}

function resettaLiberatoriaAdmin(emailInput, tokenInput, nomeAtleta, tipoModulo) {
  const email = (emailInput || "").trim().toLowerCase();
  if (!validaToken(email, tokenInput)) return { success: false, message: "Sessione non valida." };
  const db = leggiDatiDaExcel();
  const utente = trovaUtenteInDatabase(email, db);
  if (!utente || utente.ruolo !== "AMMINISTRATORE") {
    return { success: false, message: "Solo l'amministratore può annullare una liberatoria." };
  }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("Stato_Liberatorie");
  if (!sheet) return { success: false };

  const rows = sheet.getDataRange().getDisplayValues();
  for (let i = rows.length - 1; i >= 1; i--) {
    const riga = rows[i];
    if (normalizzaNome(riga.at(0)) === normalizzaNome(nomeAtleta) && riga.at(1) === tipoModulo) {
      sheet.deleteRow(i + 1);
      return { success: true };
    }
  }
  return { success: false };
}

function registraLiberatoriaManualeAdmin(emailInput, tokenInput, nomeAtleta, tipoModulo) {
  const email = (emailInput || "").trim().toLowerCase();
  if (!validaToken(email, tokenInput)) return { success: false, message: "Sessione non valida." };
  const db = leggiDatiDaExcel();
  const utente = trovaUtenteInDatabase(email, db);
  if (!utente || utente.ruolo !== "AMMINISTRATORE") {
    return { success: false, message: "Permesso negato: solo l'amministratore può registrare consegne manuali." };
  }

  let urlPdfTrovato = "";
  const nomeNorm = normalizzaNome(nomeAtleta);
  const parolaChiave = tipoModulo === "TRASPORTO" ? "TRASPORTO" : "FOTO";
  
  function cercaPdfInCartella(cartella, liv) {
    if (liv > 5 || urlPdfTrovato) return;
    const subs = cartella.getFolders();
    while (subs.hasNext()) {
      const f = subs.next();
      if (normalizzaNome(f.getName()) === nomeNorm) {
        const files = f.getFiles();
        while (files.hasNext()) {
          const file = files.next();
          const fn = file.getName().toUpperCase();
          if (file.getMimeType() === MimeType.PDF && (fn.includes(parolaChiave) || fn.includes("LIBERATORIA"))) {
            urlPdfTrovato = file.getUrl();
            return;
          }
        }
      }
      cercaPdfInCartella(f, liv + 1);
    }
  }
  if (ID_CARTELLA_MADRE_DOCUMENTI) {
    cercaPdfInCartella(DriveApp.getFolderById(ID_CARTELLA_MADRE_DOCUMENTI), 1);
  }

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName("Stato_Liberatorie");
  if (!sheet) {
    sheet = ss.insertSheet("Stato_Liberatorie");
    sheet.appendRow(["NOME_ATLETA", "TIPO_MODULO", "STATO", "FIRMA_GEN1", "DATA_GEN1", "FIRMA_GEN2", "DATA_GEN2", "URL_PDF", "DATI_JSON"]);
  }

  const oraStr = Utilities.formatDate(new Date(), "Europe/Rome", "dd/MM/yyyy HH:mm");
  const notaManuale = "Consegna cartacea registrata da " + utente.nome + " il " + oraStr;
  const rows = sheet.getDataRange().getDisplayValues();
  let rigaEsistente = -1;
  for (let i = 1; i < rows.length; i++) {
    if (normalizzaNome(rows[i][0]) === nomeNorm && rows[i][1] === tipoModulo) {
      rigaEsistente = i + 1;
      break;
    }
  }

  const rigaDati = [nomeAtleta, tipoModulo, "COMPLETATO", notaManuale, oraStr, "Cartaceo", oraStr, urlPdfTrovato, "{}"];
  if (rigaEsistente > 0) {
    sheet.getRange(rigaEsistente, 1, 1, 9).setValues([rigaDati]);
  } else {
    sheet.appendRow(rigaDati);
  }

  return {
    success: true,
    message: urlPdfTrovato
      ? "Consegna cartacea registrata e collegata al PDF su Drive!"
      : "Consegna cartacea registrata! (Carica il PDF nella cartella Drive dell'atleta per renderlo scaricabile)."
  };
}

