// Clap 3.29 : les factures des achats de Clap (Coulisses › Aide › « Mes factures »). Le service des licences lit la commande
// sur la boutique et rend ses lignes et ses montants ; Clap y ajoute ce que le client a écrit pour être facturé (son nom ou sa
// société, son adresse, son numéro de TVA) et montre la facture, prête à imprimer ou à enregistrer en PDF.

const h = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const euros = (x) => (Math.round(Number(x || 0) * 100) / 100).toLocaleString('fr-FR', {minimumFractionDigits: 2, maximumFractionDigits: 2}).replace(/ | /g, ' ') + ' €';
/** le moyen de paiement dit simplement (jamais le nom technique de la boutique) */
const moyen = (p) => /shopify_payments|stripe|carte|card/i.test(String(p || '')) ? 'par carte bancaire' : /paypal/i.test(String(p || '')) ? 'par PayPal' : '';
const dateLongue = (d) => { const t = new Date(d); return Number.isNaN(t.getTime()) ? '' : t.toLocaleDateString('fr-FR', {day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris'}); };

/** ce que le client écrit pour être facturé : rangé tel quel, chaque champ raccourci ; le nom est obligatoire */
export function acheteurValide(x) {
	const c = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
	const a = {nom: c(x?.nom, 120), adresse: c(x?.adresse, 160), ville: c(x?.ville, 120), pays: c(x?.pays, 60) || 'France', tva: c(x?.tva, 30).toUpperCase()};
	if (!a.nom) return {erreur: 'Écris ton nom, ou celui de ta société : il va sur la facture.'};
	if (a.tva && !/^[A-Z]{2}[A-Z0-9 ]{2,20}$/.test(a.tva)) return {erreur: 'Ce numéro de TVA ne ressemble pas à un numéro de TVA (ex. FR12 345678901). Laisse la case vide si tu n’en as pas.'};
	return {ok: true, acheteur: a};
}

/** la facture, en page HTML autonome (rien à charger ailleurs) : elle s'imprime ou s'enregistre en PDF depuis le navigateur */
export function pageFacture(vendeur, f, acheteur) {
	const V = vendeur || {}, A = acheteur || {};
	const lignes = (f.lignes || []).map((l) => `<tr><td><b>${h(l.titre)}</b></td><td class="n">${h(l.quantite)}</td><td class="n">${euros(l.ht / (Number(l.quantite) || 1))}</td><td class="n">${euros(l.ht)}</td></tr>`).join('');
	const taux = (f.lignes || []).some((l) => l.tva > 0) ? Math.round((f.total_tva / (f.total_ht || 1)) * 100) : 0;
	return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Facture ${h(f.numero)}</title>
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{background:#e9e7e1;font-family:Inter,'Segoe UI',system-ui,-apple-system,sans-serif;color:#15130a;padding:32px 16px}
.outils{max-width:794px;margin:0 auto 16px;display:flex;gap:10px;justify-content:flex-end}
.outils button{font:600 15px/1 inherit;font-family:inherit;border:0;border-radius:999px;padding:12px 18px;background:#ffcf33;color:#15130a;cursor:pointer}
.page{max-width:794px;min-height:1123px;margin:auto;background:#fff;padding:56px 60px 150px;position:relative;box-shadow:0 10px 40px rgba(0,0,0,.12)}
.bande{position:absolute;left:0;right:0;top:0;height:10px;background:repeating-linear-gradient(-45deg,#ffcf33 0 12px,#15130a 12px 24px)}
.tete{display:flex;justify-content:space-between;align-items:flex-start;gap:20px;margin-top:8px}
.logo{display:flex;align-items:center;gap:12px}
.logo i{width:44px;height:44px;border-radius:10px;background:#15130a;position:relative;overflow:hidden;display:block}
.logo i::before{content:"";position:absolute;left:0;right:0;top:0;height:12px;background:repeating-linear-gradient(-45deg,#ffcf33 0 5px,#15130a 5px 10px)}
.logo i::after{content:"";position:absolute;left:14px;top:20px;border-left:14px solid #ffcf33;border-top:9px solid transparent;border-bottom:9px solid transparent}
.logo b{font-size:30px;font-weight:800;letter-spacing:-.5px}
.titre{text-align:right}.titre h1{font-size:34px;font-weight:800;letter-spacing:2px}
.titre p{color:#6b6657;font-size:13px;margin-top:6px;line-height:1.6}.titre p b{color:#15130a}
.parties{display:flex;gap:24px;margin-top:44px}
.partie{flex:1;background:#faf8f2;border-radius:12px;padding:18px 20px;font-size:13px;line-height:1.7;overflow-wrap:anywhere}
.partie h2{font-size:11px;letter-spacing:1.5px;color:#8f6400;text-transform:uppercase;margin-bottom:6px}.partie b{font-size:15px}
table{width:100%;border-collapse:collapse;margin-top:40px;font-size:14px}
th{text-align:left;font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#6b6657;padding:0 0 10px;border-bottom:2px solid #15130a}
th.n,td.n{text-align:right;white-space:nowrap;padding-left:14px}
td{padding:18px 0;border-bottom:1px solid #e8e4d8;vertical-align:top}
.totaux{margin-left:auto;width:300px;max-width:100%;margin-top:22px;font-size:14px}
.totaux div{display:flex;justify-content:space-between;padding:7px 0}
.totaux .ttc{margin-top:8px;background:#15130a;color:#fff;border-radius:10px;padding:14px 16px;font-size:18px;font-weight:800}
.totaux .ttc span:last-child{color:#ffcf33}
.paye{display:inline-flex;align-items:center;gap:8px;margin-top:30px;border:2px solid #198754;color:#198754;border-radius:999px;padding:6px 14px;font-weight:700;font-size:13px}
.mentions{position:absolute;left:60px;right:60px;bottom:48px;font-size:11px;color:#6b6657;line-height:1.7;border-top:1px solid #e8e4d8;padding-top:16px}
@media (max-width:640px){.page{padding:40px 22px 190px}.parties{flex-direction:column}.tete{flex-direction:column}.titre{text-align:left}.mentions{left:22px;right:22px}}
@media print{body{background:#fff;padding:0}.outils{display:none}.page{box-shadow:none;max-width:none;min-height:auto;height:281mm}@page{size:A4;margin:8mm}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body>
<div class="outils"><button type="button" onclick="window.print()">Imprimer ou enregistrer en PDF</button></div>
<div class="page"><div class="bande"></div>
<div class="tete"><div class="logo"><i></i><b>Clap</b></div>
<div class="titre"><h1>FACTURE</h1><p>N° <b>${h(f.numero)}</b><br>Date : <b>${h(dateLongue(f.date))}</b><br>Commande : <b>${h(f.commande)}</b></p></div></div>
<div class="parties">
<div class="partie"><h2>Vendu par</h2><b>${h(V.nom)}</b><br>${(V.adresse || []).map(h).join('<br>')}<br>SIREN : ${h(V.siren)}<br>N° de TVA : ${h(V.tva)}<br>${h(V.email)}</div>
<div class="partie"><h2>Facturé à</h2><b>${h(A.nom)}</b>${A.adresse ? '<br>' + h(A.adresse) : ''}${A.ville ? '<br>' + h(A.ville) : ''}${A.pays ? '<br>' + h(A.pays) : ''}${A.tva ? '<br>N° de TVA : ' + h(A.tva) : ''}${f.email ? '<br>' + h(f.email) : ''}</div>
</div>
<table><tr><th>Désignation</th><th class="n">Qté</th><th class="n">Prix HT</th><th class="n">Total HT</th></tr>${lignes}</table>
<div class="totaux"><div><span>Total HT</span><span>${euros(f.total_ht)}</span></div><div><span>TVA${taux ? ' ' + taux + ' %' : ''}</span><span>${euros(f.total_tva)}</span></div>
<div class="ttc"><span>Total TTC</span><span>${euros(f.total_ttc)}</span></div></div>
<div class="paye">✓ Payée le ${h(dateLongue(f.date))}${moyen(f.paiement) ? ' ' + moyen(f.paiement) : ''}</div>
<div class="mentions">Facture acquittée. Pas d’escompte pour paiement anticipé. En cas de retard de paiement, pénalités au taux légal et indemnité forfaitaire de 40 € pour frais de recouvrement (articles L441-10 et D441-5 du Code de commerce).<br>${h(V.mentions)}</div>
</div></body></html>`;
}
