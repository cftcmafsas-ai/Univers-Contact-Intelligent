const CLE = "contact_intelligent_v2";
const LANGUES_NOMS = {
  fr: "Français", en: "Anglais", es: "Espagnol", ar: "Arabe", it: "Italien",
  de: "Allemand", pt: "Portugais", ja: "Japonais", zh: "Chinois", ru: "Russe",
  nl: "Néerlandais", ko: "Coréen", hi: "Hindi", tr: "Turc", pl: "Polonais", sv: "Suédois"
};

const DONNEES_DEMO = [
  {
    id: "c1",
    nom: "Elena Morales",
    role: "Production & Création • Madrid / Sud",
    tel: "+34 612 45 89 10",
    mail: "elena@estudio-luz.es",
    langue: "es",
    tags: ["création", "international", "vip"],
    favori: true,
    relanceDate: new Date(Date.now() + 864e5 * 2).toISOString().slice(0, 10),
    relanceNote: "Confirmer le calendrier de livraison et la version audio",
    echanges: [
      {
        id: "e1",
        type: "Appel",
        date: "Aujourd’hui • 14:15",
        texte: "Appel vocal (11 min 20 s) — Revue des séquences et validation des pistes multilingues.",
        traduction: "Voice call (11 min 20 s) — Sequence review and validation of multilingual tracks.",
        pj: "appel_elena_1415.m4a",
        imgData: ""
      },
      {
        id: "e2",
        type: "SMS",
        date: "Hier • 18:40",
        texte: "¡Hola! Ya subí la foto de referencia y el documento revisado.",
        traduction: "Bonjour ! J’ai déjà mis en ligne la photo de référence et le document révisé.",
        pj: "ref_scene_04.pdf",
        imgData: ""
      }
    ]
  },
  {
    id: "c2",
    nom: "Thomas Bernard",
    role: "Partenariats & Logistique • iPhone",
    tel: "+33 6 78 21 44 09",
    mail: "t.bernard@reseau-nord.fr",
    langue: "fr",
    tags: ["partenaire", "suivi"],
    favori: false,
    relanceDate: new Date().toISOString().slice(0, 10),
    relanceNote: "Envoyer le récapitulatif des échanges et caler un point",
    echanges: [
      {
        id: "e4",
        type: "Courriel",
        date: "12 déc. • 16:40",
        texte: "On fait le point cette semaine pour verrouiller les prochaines étapes ?",
        traduction: "",
        pj: "dossier-synthese.xlsx",
        imgData: ""
      }
    ]
  }
];

const $ = id => document.getElementById(id);

function notifier(msg) {
  const t = $("toast");
  if (!t) return;
  t.textContent = msg;
  t.style.display = "block";
  clearTimeout(notifier._timer);
  notifier._timer = setTimeout(() => { t.style.display = "none"; }, 3200);
}

/* Module iCalendar (.ics) complet */
function echapperIcs(texte) {
  return String(texte || "")
    .replace(/\\/g, "\\\\")
    .replace(/\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function genererContenuIcs(elements, prodId = "-//Contact-Intelligent//FR") {
  const dtstamp = new Date().toISOString().replace(/[-:]|\.\d{3}/g, "");
  const vevents = (elements || [])
    .filter(ev => ev && /^\d{4}-\d{2}-\d{2}$/.test(ev.date || ""))
    .map((ev, idx) => {
      const uid = echapperIcs(ev.id || `${ev.date}-${idx}@contact-intelligent`);
      const dateCompacte = ev.date.replace(/-/g, "");
      const heureClean = (ev.heure || "").replace(":", "").trim();
      const dtstart = heureClean
        ? `DTSTART:${dateCompacte}T${heureClean.padEnd(4, "0").slice(0, 4)}00`
        : `DTSTART;VALUE=DATE:${dateCompacte}`;

      const lignes = [
        "BEGIN:VEVENT",
        `UID:${uid}`,
        `DTSTAMP:${dtstamp}`,
        dtstart,
        `SUMMARY:${echapperIcs(ev.titre || "Relance contact")}`
      ];
      if (ev.description) lignes.push(`DESCRIPTION:${echapperIcs(ev.description)}`);
      if (ev.lieu) lignes.push(`LOCATION:${echapperIcs(ev.lieu)}`);
      lignes.push("END:VEVENT");
      return lignes.join("\r\n");
    });

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:${echapperIcs(prodId)}`,
    "CALSCALE:GREGORIAN",
    ...vevents,
    "END:VCALENDAR"
  ].join("\r\n");
}

function telechargerIcs(elements, nomFichier = "relances-contacts.ics") {
  if (!Array.isArray(elements) || !elements.length) return false;
  const contenu = genererContenuIcs(elements);
  const blob = new Blob([contenu], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomFichier;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  return true;
}

const store = {
  lire() {
    try { return JSON.parse(localStorage.getItem(CLE)) ?? []; }
    catch { return []; }
  },
  ecrire(v) {
    try { localStorage.setItem(CLE, JSON.stringify(v)); }
    catch { notifier("Stockage local saturé (pièce jointe trop lourde)"); }
  }
};

let contacts = store.lire();
let selectionId = contacts[0]?.id ?? null;
let filtreRep = "tous";
let filtreFlux = "Tous";
let derniereTraduction = "";

const initiales = nom => (nom || "?").trim().split(/\s+/).slice(0, 2).map(p => p[0]?.toUpperCase() || "").join("");

function detecterLangueSimple(texte) {
  if (/[àâäéèêëîïôöùûüçœ]/i.test(texte)) return "fr";
  if (/[¿¡ñáéíóúü]/i.test(texte)) return "es";
  if (/[\u0600-\u06FF]/.test(texte)) return "ar";
  if (/[\u3040-\u30FF]/.test(texte)) return "ja";
  if (/[\u4E00-\u9FFF]/.test(texte)) return "zh";
  if (/[\u0400-\u04FF]/.test(texte)) return "ru";
  if (/[\uAC00-\uD7AF]/.test(texte)) return "ko";
  return "en";
}

async function traduireTexte(texte, cible, sourceAuto = "auto") {
  const propre = (texte || "").trim();
  if (!propre) return "";
  const src = sourceAuto === "auto" ? detecterLangueSimple(propre) : sourceAuto;
  if (src === cible) return propre;

  try {
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(propre)}&langpair=${src}|${cible}`;
    const res = await fetch(url);
    const data = await res.json();
    const trad = data?.responseData?.translatedText;
    if (trad && !/MYMEMORY WARNING/i.test(trad)) return trad;
  } catch {}

  return `[${(LANGUES_NOMS[cible] || cible).toUpperCase()}] ${propre}`;
}

function decoderQuotedPrintable(str) {
  return str
    .replace(/=\r?\n/g, "")
    .replace(/=([0-9A-Fa-f]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
}

function parserVcf(contenu) {
  const unfoldee = contenu.replace(/\r?\n[ \t]/g, "");
  const cartes = unfoldee.split(/BEGIN:VCARD/i).slice(1);
  const resultats = [];

  cartes.forEach((bloc, idx) => {
    const lignes = bloc.split(/\r?\n/);
    let nom = "", org = "", titre = "", tel = "", mail = "", note = "";

    for (const ligne of lignes) {
      const m = ligne.match(/^([A-Z0-9-]+)((?:;[^:]+)*):(.*)$/i);
      if (!m) continue;
      const prop = m[1].toUpperCase();
      const params = m[2] || "";
      let val = m[3].trim();
      if (/ENCODING=QUOTED-PRINTABLE/i.test(params)) {
        val = decoderQuotedPrintable(val);
        try { val = decodeURIComponent(escape(val)); } catch {}
      }
      val = val.replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\n/gi, " ").trim();

      if (prop === "FN" && val) nom = val;
      else if (prop === "N" && !nom) {
        const parts = val.split(";").filter(Boolean);
        nom = [parts[1], parts[0]].filter(Boolean).join(" ") || parts.join(" ");
      } else if (prop === "ORG" && val) org = val;
      else if (prop === "TITLE" && val) titre = val;
      else if (prop === "TEL" && val && !tel) tel = val;
      else if (prop === "EMAIL" && val && !mail) mail = val;
      else if (prop === "NOTE" && val) note = val;
    }

    if (nom || tel || mail) {
      resultats.push({
        id: "vcf_" + Date.now() + "_" + idx + "_" + Math.random().toString(36).slice(2, 6),
        nom: nom || tel || mail,
        role: [titre, org, "Import vCard"].filter(Boolean).join(" • "),
        tel,
        mail,
        langue: "fr",
        tags: ["import-vcf"],
        favori: false,
        relanceDate: "",
        relanceNote: "",
        echanges: note ? [{
          id: "e_vcf_" + idx,
          type: "Courriel",
          date: "Import vCard",
          texte: "Note importée : " + note,
          traduction: "",
          pj: "",
          imgData: ""
        }] : []
      });
    }
  });
  return resultats;
}

function parserCsv(contenu) {
  const lignes = contenu.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lignes.length < 2) return [];
  const sep = lignes[0].includes(";") ? ";" : ",";
  const splitRow = row => {
    const out = [], re = new RegExp(`(?:^|${sep})(?:"([^"]*(?:""[^"]*)*)"|([^${sep}]*))`, "g");
    let m;
    while ((m = re.exec(row)) !== null) {
      out.push((m[1] !== undefined ? m[1].replace(/""/g, '"') : m[2] || "").trim());
    }
    return out;
  };

  const headers = splitRow(lignes[0]).map(h => h.toLowerCase());
  const idxNom = headers.findIndex(h => /nom|name|prénom|prenom|full/.test(h));
  const idxTel = headers.findIndex(h => /tél|tel|phone|mobile|cell/.test(h));
  const idxMail = headers.findIndex(h => /mail|courriel|e-mail/.test(h));
  const idxRole = headers.findIndex(h => /société|societe|entreprise|org|company|rôle|role|poste/.test(h));

  return lignes.slice(1).map((l, i) => {
    const cols = splitRow(l);
    const nom = (idxNom >= 0 ? cols[idxNom] : cols[0]) || "";
    const tel = idxTel >= 0 ? cols[idxTel] || "" : "";
    const mail = idxMail >= 0 ? cols[idxMail] || "" : "";
    const role = idxRole >= 0 ? cols[idxRole] || "" : "Import CSV";
    if (!nom && !tel && !mail) return null;
    return {
      id: "csv_" + Date.now() + "_" + i,
      nom: nom || tel || mail,
      role,
      tel,
      mail,
      langue: "fr",
      tags: ["import-csv"],
      favori: false,
      relanceDate: "",
      relanceNote: "",
      echanges: []
    };
  }).filter(Boolean);
}

async function importerFichiersContacts(fileList) {
  if (!fileList || !fileList.length) return;
  let ajoutes = 0;

  for (const file of fileList) {
    const texte = await file.text();
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    let extraits = [];

    if (ext === "vcf" || ext === "vcard" || /BEGIN:VCARD/i.test(texte)) {
      extraits = parserVcf(texte);
    } else if (ext === "json") {
      try {
        const parsed = JSON.parse(texte);
        const arr = Array.isArray(parsed) ? parsed : (parsed.contacts || []);
        extraits = arr.map((item, i) => ({
          id: "json_" + Date.now() + "_" + i,
          nom: item.nom || item.name || "Contact",
          role: item.role || item.company || "Import JSON",
          tel: item.tel || item.phone || "",
          mail: item.mail || item.email || "",
          langue: item.langue || "fr",
          tags: Array.isArray(item.tags) ? item.tags : ["import-json"],
          favori: Boolean(item.favori),
          relanceDate: item.relanceDate || "",
          relanceNote: item.relanceNote || "",
          echanges: Array.isArray(item.echanges) ? item.echanges : []
        }));
      } catch { notifier(`Fichier JSON invalide : ${file.name}`); }
    } else {
      extraits = parserCsv(texte);
    }

    if (extraits.length) {
      contacts = [...extraits, ...contacts];
      ajoutes += extraits.length;
    }
  }

  if (ajoutes > 0) {
    selectionId = contacts[0].id;
    sauvegarder();
    notifier(`${ajoutes} contact(s) importé(s) avec succès.`);
  } else {
    notifier("Aucun contact reconnu dans le(s) fichier(s).");
  }
}

function exporterVcf() {
  if (!contacts.length) return notifier("Aucun contact à exporter.");
  const vcards = contacts.map(c => {
    const lines = ["BEGIN:VCARD", "VERSION:3.0", `FN:${c.nom}`, `N:${c.nom};;;;`];
    if (c.role) lines.push(`ORG:${c.role}`);
    if (c.tel) lines.push(`TEL;TYPE=CELL:${c.tel}`);
    if (c.mail) lines.push(`EMAIL;TYPE=INTERNET:${c.mail}`);
    if (c.tags?.length) lines.push(`CATEGORIES:${c.tags.join(",")}`);
    lines.push("END:VCARD");
    return lines.join("\r\n");
  }).join("\r\n");

  const blob = new Blob([vcards], { type: "text/vcard;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "contacts-intelligents.vcf";
  a.click();
  notifier("Export .vcf téléchargé.");
}

function exporterCsv() {
  if (!contacts.length) return notifier("Aucun contact à exporter.");
  const esc = v => `"${String(v || "").replace(/"/g, '""')}"`;
  const rows = [
    ["Nom", "Role", "Telephone", "Courriel", "Langue", "Favori", "Relance", "Tags"].map(esc).join(";"),
    ...contacts.map(c => [
      c.nom, c.role, c.tel, c.mail, c.langue || "fr", c.favori ? "Oui" : "Non", c.relanceDate || "", (c.tags || []).join(", ")
    ].map(esc).join(";"))
  ];
  const blob = new Blob([rows.join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "contacts-intelligents.csv";
  a.click();
  notifier("Export .csv téléchargé.");
}

function exporterRelancesIcs(listeContacts = contacts, nomFichier = "relances-contacts.ics") {
  const elements = listeContacts
    .filter(c => c.relanceDate)
    .map(c => ({
      id: `rel-${c.id}-${c.relanceDate}`,
      titre: `Relance : ${c.nom}`,
      date: c.relanceDate,
      description: [c.relanceNote, c.tel, c.mail].filter(Boolean).join(" • "),
      lieu: c.role || ""
    }));

  if (!telechargerIcs(elements, nomFichier)) {
    notifier("Aucune date de relance définie.");
    return;
  }
  notifier(`${elements.length} relance(s) exportée(s) en .ics.`);
}

function rendreRadar() {
  const avecRelance = contacts.filter(c => c.relanceDate).sort((a, b) => a.relanceDate.localeCompare(b.relanceDate));
  const box = $("radarRelances");
  if (!avecRelance.length) {
    box.innerHTML = `<div style="color:var(--muted)">Aucune relance programmée pour le moment. Choisissez une date sur une fiche contact.</div>`;
    return;
  }
  box.innerHTML = avecRelance.slice(0, 3).map(c => `
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 10px;border-radius:10px;background:rgba(7,18,36,0.8);border:1px solid rgba(63,216,255,0.25)">
      <div style="min-width:0">
        <b style="color:var(--or-clair)">${c.nom}</b> • <span style="color:var(--neon)">${c.relanceDate.split("-").reverse().join("/")}</span>
        <div style="color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${c.relanceNote || "Suivi relationnel"}</div>
      </div>
      <button class="btn-sm" data-open-id="${c.id}">Ouvrir</button>
    </div>
  `).join("");

  box.querySelectorAll("[data-open-id]").forEach(btn => {
    btn.onclick = () => {
      selectionId = btn.dataset.openId;
      rendre();
    };
  });
}

function majKpis() {
  const totalEchanges = contacts.reduce((acc, c) => acc + c.echanges.length, 0);
  const totalFav = contacts.filter(c => c.favori).length;
  $("kpiContacts").textContent = contacts.length;
  $("kpiEchanges").textContent = totalEchanges;
  $("kpiFavoris").textContent = totalFav;
}

function contactsFiltres() {
  const q = $("recherche").value.trim().toLowerCase();
  return contacts.filter(c => {
    if (filtreRep === "favoris" && !c.favori) return false;
    if (filtreRep === "relances" && !c.relanceDate) return false;
    if (filtreRep === "media" && !c.echanges.some(e => e.pj || e.imgData)) return false;
    if (!q) return true;
    const dansFiche = `${c.nom} ${c.role} ${c.tel} ${c.mail} ${(c.tags || []).join(" ")} ${c.relanceNote || ""}`.toLowerCase().includes(q);
    const dansEchanges = c.echanges.some(e => `${e.texte} ${e.traduction || ""} ${e.pj} ${e.type}`.toLowerCase().includes(q));
    return dansFiche || dansEchanges;
  });
}

function rendreListe() {
  const liste = contactsFiltres();
  $("nbResultats").textContent = `${liste.length} résultat${liste.length > 1 ? "s" : ""}`;
  const wrap = $("listeContacts");

  if (!liste.length) {
    wrap.innerHTML = `<div class="vide" style="padding:22px">Aucun contact ne correspond à votre recherche.</div>`;
    return;
  }

  wrap.innerHTML = liste.map(c => {
    const dernier = c.echanges[0];
    const apercu = dernier ? `${dernier.type} : ${dernier.texte}` : (c.relanceDate ? `Relance le ${c.relanceDate}` : "Aucun échange consigné");
    return `
      <button class="contact-item ${c.id === selectionId ? "actif" : ""}" data-id="${c.id}">
        <div class="avatar">${initiales(c.nom)}</div>
        <div style="min-width:0">
          <div class="contact-nom">${c.nom}</div>
          <div class="contact-meta">${c.role || c.tel || c.mail || "Contact"}</div>
          <div class="contact-meta" style="color:var(--neon);opacity:0.88">${apercu}</div>
        </div>
        <span class="etoile" title="${c.favori ? "Favori" : "Standard"}">${c.favori ? "★" : "☆"}</span>
      </button>
    `;
  }).join("");

  wrap.querySelectorAll(".contact-item").forEach(btn => {
    btn.onclick = () => {
      selectionId = btn.dataset.id;
      filtreFlux = "Tous";
      rendre();
    };
  });
}

function syntheseRelationnelle(contact) {
  const nb = contact.echanges.length;
  if (!nb) return "Fiche prête : consignez un SMS, un courriel, un appel/audio, une photo ou un fichier pour bâtir l’historique.";
  const canaux = [...new Set(contact.echanges.map(e => e.type))].join(", ");
  const dernier = contact.echanges[0];
  return `${nb} échange(s) sur ${canaux}. Dernier point (${dernier.type}) : « ${dernier.texte.slice(0, 95)}${dernier.texte.length > 95 ? "…" : ""} ».`;
}

function rendreFiche() {
  const contact = contacts.find(c => c.id === selectionId);
  if (!contact) {
    $("etatVide").style.display = "block";
    $("ficheActive").style.display = "none";
    return;
  }

  $("etatVide").style.display = "none";
  $("ficheActive").style.display = "block";

  const types = ["Tous", "SMS", "Courriel", "Appel", "Fichier / Photo"];
  const echangesVisibles = contact.echanges.filter(e => {
    if (filtreFlux === "Tous") return true;
    if (filtreFlux === "Fichier / Photo") return Boolean(e.pj || e.imgData);
    return e.type === filtreFlux;
  });

  $("ficheActive").innerHTML = `
    <div class="fiche-entete">
      <div class="fiche-identite">
        <div class="avatar avatar-lg">${initiales(contact.nom)}</div>
        <div>
          <h3>${contact.nom}</h3>
          <div style="color:var(--muted);font-size:13px">${contact.role || "Fiche relationnelle"}</div>
          <div class="coords">
            ${contact.tel ? `<span class="puce">📞 ${contact.tel}</span>` : ""}
            ${contact.mail ? `<span class="puce">✉️ ${contact.mail}</span>` : ""}
            <span class="puce or">🌐 ${LANGUES_NOMS[contact.langue] || "Français"}</span>
            ${(contact.tags || []).map(tg => `<span class="puce vert">#${tg}</span>`).join("")}
          </div>
        </div>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button id="toggleFav" class="btn-sm">${contact.favori ? "★ Favori" : "☆ Favori"}</button>
        <button id="btnTraduireFiche" class="btn-sm">🌐 Traduire échanges</button>
        <button id="supprContact" class="btn-sm">Supprimer</button>
      </div>
    </div>

    <div class="panneau-ia-fiche">
      <div class="panneau-ia-top">
        <b>✦ Synthèse intelligente de la relation</b>
        <span style="color:var(--muted);font-size:11.5px">${contact.echanges.length} élément(s) archivé(s)</span>
      </div>
      <div>${syntheseRelationnelle(contact)}</div>
    </div>

    <div class="relance-box">
      <b style="color:var(--ok)">⏰ Relance :</b>
      <input type="date" id="relanceDate" value="${contact.relanceDate || ""}" aria-label="Date de relance">
      <input type="text" id="relanceNote" value="${contact.relanceNote || ""}" placeholder="Sujet de relance ou prochain rendez-vous…">
      <button id="saveRelance" class="btn-sm btn-cyan">Enregistrer</button>
      <button id="icsRelance" class="btn-sm">📅 .ics</button>
    </div>

    <form class="ajout-echange" id="formEchange">
      <select id="typeEchange" aria-label="Type d’échange">
        <option value="SMS">SMS</option>
        <option value="Courriel">Courriel</option>
        <option value="Appel">Appel / Audio</option>
        <option value="Fichier / Photo">Fichier / Photo</option>
      </select>
      <input id="texteEchange" required placeholder="Consigner un message, compte-rendu d’appel, lien ou note…">
      <button type="button" id="btnDictee" title="Dicter avec le micro">🎤</button>
      <button type="submit" class="btn-cyan">+ Consigner</button>
    </form>

    <div class="options-echange">
      <label>📎 Joindre un fichier ou photo :</label>
      <input type="file" id="pjFichier" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.mp3,.m4a,.wav">
      <label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer">
        <input type="checkbox" id="autoTradEchange" style="width:auto">
        Traduire automatiquement vers <b style="color:var(--or-clair)">${LANGUES_NOMS[$("tradLangue").value] || "Anglais"}</b>
      </label>
    </div>

    <div class="flux-tabs" id="fluxTabs">
      ${types.map(t => `<button class="onglet btn-sm ${t === filtreFlux ? "on" : ""}" data-type="${t}">${t}</button>`).join("")}
    </div>

    <div class="chronologie">
      ${echangesVisibles.length ? echangesVisibles.map(e => `
        <article class="echange">
          <div class="echange-top">
            <span class="type-badge ${e.type === "Appel" ? "appel" : ""}">${e.type}</span>
            <span style="color:var(--muted)">${e.date}</span>
          </div>
          <p class="echange-texte">${e.texte}</p>
          ${e.traduction ? `<div class="trad-bloc">🌐 <b>Traduction :</b> ${e.traduction}</div>` : ""}
          ${e.pj ? `<div class="pj">📎 ${e.pj}</div>` : ""}
          ${e.imgData ? `<img class="apercu-img" src="${e.imgData}" alt="${e.pj || "Photo jointe"}">` : ""}
        </article>
      `).join("") : `<div class="vide" style="padding:20px">Aucun échange dans cette catégorie.</div>`}
    </div>
  `;

  $("toggleFav").onclick = () => {
    contact.favori = !contact.favori;
    sauvegarder();
  };

  $("supprContact").onclick = () => {
    contacts = contacts.filter(c => c.id !== contact.id);
    selectionId = contacts[0]?.id ?? null;
    sauvegarder();
    notifier("Contact supprimé.");
  };

  $("saveRelance").onclick = () => {
    contact.relanceDate = $("relanceDate").value;
    contact.relanceNote = $("relanceNote").value.trim();
    sauvegarder();
    notifier("Relance mise à jour.");
  };

  $("icsRelance").onclick = () => {
    contact.relanceDate = $("relanceDate").value || contact.relanceDate;
    contact.relanceNote = $("relanceNote").value.trim() || contact.relanceNote;
    exporterRelancesIcs([contact], `relance-${contact.nom.toLowerCase().replace(/\s+/g, "-")}.ics`);
  };

  $("btnTraduireFiche").onclick = async () => {
    if (!contact.echanges.length) return notifier("Aucun échange à traduire.");
    const cible = $("tradLangue").value;
    notifier("Traduction des échanges en cours…");
    for (const item of contact.echanges) {
      item.traduction = await traduireTexte(item.texte, cible);
    }
    sauvegarder();
    notifier(`Échanges traduits en ${LANGUES_NOMS[cible]}.`);
  };

  $("btnDictee").onclick = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return notifier("Dictée vocale non supportée sur ce navigateur.");
    const rec = new SR();
    rec.lang = "fr-FR";
    rec.onresult = ev => {
      $("texteEchange").value = ev.results[0][0].transcript;
      notifier("Transcription vocale ajoutée.");
    };
    rec.onerror = () => notifier("Micro inaccessible ou refusé.");
    rec.start();
  };

  $("formEchange").onsubmit = async ev => {
    ev.preventDefault();
    const txt = $("texteEchange").value.trim();
    if (!txt) return;
    const typeSel = $("typeEchange").value;
    const cibleTrad = $("tradLangue").value;
    const faireTrad = $("autoTradEchange").checked;
    const fichier = $("pjFichier").files?.[0];

    let imgData = "";
    const pjNom = fichier ? fichier.name : "";
    if (fichier && fichier.type.startsWith("image/") && fichier.size < 900_000) {
      imgData = await new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => resolve("");
        reader.readAsDataURL(fichier);
      });
    }

    const traduction = faireTrad ? await traduireTexte(txt, cibleTrad) : "";

    contact.echanges.unshift({
      id: "e_" + Date.now(),
      type: typeSel,
      date: new Date().toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }),
      texte: txt,
      traduction,
      pj: pjNom,
      imgData
    });
    sauvegarder();
    notifier("Échange consigné dans l’historique.");
  };

  $("fluxTabs").querySelectorAll("button").forEach(b => {
    b.onclick = () => {
      filtreFlux = b.dataset.type;
      rendreFiche();
    };
  });
}

function sauvegarder() {
  store.ecrire(contacts);
  rendre();
}

function rendre() {
  majKpis();
  rendreRadar();
  rendreListe();
  rendreFiche();
}

$("btnTraduire").onclick = async () => {
  const src = $("tradSource").value.trim();
  if (!src) return;
  const cible = $("tradLangue").value;
  const detectee = detecterLangueSimple(src);
  $("langueDetectee").textContent = `Détecté : ${LANGUES_NOMS[detectee] || detectee} ➔ ${LANGUES_NOMS[cible]}`;
  $("tradResultat").textContent = "Traduction en cours…";
  const out = await traduireTexte(src, cible);
  derniereTraduction = out;
  $("tradResultat").textContent = out;
};

$("btnInjecterTrad").onclick = () => {
  if (!derniereTraduction) return notifier("Traduisez d’abord un texte.");
  const contact = contacts.find(c => c.id === selectionId);
  if (!contact) return notifier("Sélectionnez d’abord un contact.");
  contact.echanges.unshift({
    id: "e_tr_" + Date.now(),
    type: "SMS",
    date: new Date().toLocaleString("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }),
    texte: $("tradSource").value.trim() || derniereTraduction,
    traduction: derniereTraduction,
    pj: "",
    imgData: ""
  });
  sauvegarder();
  notifier("Traduction ajoutée à la fiche de " + contact.nom + ".");
};

$("btnCopierTrad").onclick = () => {
  if (!derniereTraduction) return;
  navigator.clipboard?.writeText(derniereTraduction);
  notifier("Traduction copiée.");
};

$("inputFichierContacts").onchange = e => importerFichiersContacts(e.target.files);
const zoneImp = $("zoneImport");
zoneImp.ondragover = e => { e.preventDefault(); zoneImp.classList.add("dragover"); };
zoneImp.ondragleave = () => zoneImp.classList.remove("dragover");
zoneImp.ondrop = e => {
  e.preventDefault();
  zoneImp.classList.remove("dragover");
  importerFichiersContacts(e.dataTransfer.files);
};

$("btnExporterRelancesIcs").onclick = () => exporterRelancesIcs(contacts, "relances-contacts.ics");
$("btnExporterVcf").onclick = exporterVcf;
$("btnExporterCsv").onclick = exporterCsv;
$("recherche").oninput = rendreListe;

document.querySelectorAll("#filtresRep button").forEach(btn => {
  btn.onclick = () => {
    filtreRep = btn.dataset.filtre;
    document.querySelectorAll("#filtresRep button").forEach(b => b.classList.toggle("on", b === btn));
    rendreListe();
  };
});

$("btnNouveau").onclick = () => {
  $("formContact").reset();
  $("modaleContact").showModal();
};
$("annulerModal").onclick = () => $("modaleContact").close();

$("formContact").onsubmit = ev => {
  ev.preventDefault();
  const nouveau = {
    id: "c_" + Date.now(),
    nom: $("cNom").value.trim(),
    role: $("cRole").value.trim(),
    tel: $("cTel").value.trim(),
    mail: $("cMail").value.trim(),
    langue: $("cLang").value,
    tags: $("cTags").value.split(",").map(t => t.trim().toLowerCase()).filter(Boolean),
    favori: $("cFav").checked,
    relanceDate: "",
    relanceNote: "",
    echanges: []
  };
  contacts.unshift(nouveau);
  selectionId = nouveau.id;
  $("modaleContact").close();
  sauvegarder();
  notifier("Contact ajouté.");
};

$("btnDemo").onclick = () => {
  contacts = structuredClone(DONNEES_DEMO);
  selectionId = contacts[0].id;
  sauvegarder();
  notifier("Données de démonstration chargées.");
};

$("btnEffacer").onclick = () => {
  contacts = [];
  selectionId = null;
  sauvegarder();
  notifier("Répertoire réinitialisé.");
};

try {
  rendre();
} catch (err) {
  document.body.innerHTML = `<div style="padding:24px;font-family:sans-serif;color:#fff;background:#1a0b12"><h2>Erreur d'initialisation</h2><pre>${err.message}</pre></div>`;
}
