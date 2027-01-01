// Clap : le comportement de la page (repris de la page d'origine).
// Les adresses des vidéos, des affiches et des sons sont lues dans la page (rendues par Shopify),
// et chaque partie se relance quand l'éditeur de thème recharge sa section.
(() => {
	const doc = document.documentElement, calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const echappe = (t) => String(t == null ? '' : t).replace(/[&<>"']/g, (c) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
	const lireJSON = (el, defaut) => { try { return el ? JSON.parse(el.textContent) : defaut; } catch (e) { return defaut; } };

	// minuteries rangées par section, pour les arrêter quand l'éditeur retire ou recharge une section
	const minuteries = [];
	const repete = (racine, f, ms) => { minuteries.push({racine, id: setInterval(f, ms)}); };
	const arrete = (section) => { for (let i = minuteries.length - 1; i >= 0; i--) { const m = minuteries[i]; if (section === document || section.contains(m.racine) || m.racine === section) { clearInterval(m.id); minuteries.splice(i, 1); } } };

	if (!calme) doc.classList.add('js');

	// le simulateur de revenus (montants pour 1 000 vues, en euros, public français)
	const simulateur = (r) => {
		const $ = (id) => r.querySelector('#' + id); if (!$('s_chaines')) return;
		const TAUX = {tiktok: [0.35, 1], youtube: [0.03, 0.09], facebook: [0.02, 0.17], instagram: [0, 0], long: [1, 4]};
		const PALIERS = [1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000, 1000000, 2000000, 5000000, 10000000];
		const fr = (n) => Math.round(n).toLocaleString('fr-FR').replace(/\u202f/g, '\u00a0');
		const calcul = () => {
			const ch = +$('s_chaines').value; $('o_chaines').textContent = ch + (ch >= 10 ? ' et +' : '');
			const nv = +$('s_videos').value, vues = PALIERS[+$('s_vues').value], mois = nv * 30 * vues;
			const nc = +$('s_compil').value, vl = PALIERS[+$('s_vues_long').value], moisLong = nc * vl;
			$('o_videos').textContent = nv; $('o_vues').textContent = fr(vues);
			$('o_compil').textContent = nc; $('o_vues_long').textContent = fr(vl);
			let bas = 0, haut = 0; const par = {};
			for (const k in TAUX) { const on = $('r_' + k).checked; const m = (k === 'long' ? moisLong : mois) * ch; par[k] = on ? [m * TAUX[k][0] / 1000, m * TAUX[k][1] / 1000] : [0, 0]; if (on) { bas += par[k][0]; haut += par[k][1]; } }
			const maxi = Math.max(1, ...Object.values(par).map((x) => x[1]));
			for (const k in TAUX) { const l = $('l_' + k), on = $('r_' + k).checked && TAUX[k][1] > 0;
				l.classList.toggle('off', !on); l.querySelector('i').style.width = (on ? 100 * par[k][1] / maxi : 0).toFixed(1) + '%';
				l.querySelector('b').textContent = on ? `${fr(par[k][0])} – ${fr(par[k][1])} €` : '0 €'; }
			$('total').firstChild.textContent = `${fr(bas)} € à ${fr(haut)} €`;
			$('total_vues').textContent = (ch > 1 ? `pour ${ch} chaînes, chacune avec ` : 'pour ') + `${fr(mois)} vues par réseau et par mois` + ($('r_long').checked ? `, plus ${fr(moisLong)} vues de compilations` : '');
		};
		['s_chaines', 's_videos', 's_vues', 's_compil', 's_vues_long', 'r_tiktok', 'r_youtube', 'r_facebook', 'r_instagram', 'r_long'].forEach((id) => $(id).addEventListener('input', calcul));
		calcul();
	};

	// apparitions au défilement (ce qui est déjà à l'écran apparaît tout de suite)
	const apparitions = (r) => {
		if (calme) return;
		const vu = (el) => el.classList.add('vu');
		const obs = new IntersectionObserver((L) => L.forEach((e) => { if (e.isIntersecting) { vu(e.target); obs.unobserve(e.target); } }), {threshold: 0.15, rootMargin: '0px 0px -6% 0px'});
		r.querySelectorAll('.apparait, .rapport.anime').forEach((el) => obs.observe(el));
		// les chiffres qui comptent (au repos, ils affichent déjà leur valeur)
		const obsC = new IntersectionObserver((L) => L.forEach((e) => { if (!e.isIntersecting) return; obsC.unobserve(e.target);
			const fin = Number(e.target.dataset.compte); if (!fin) return; const t0 = performance.now();
			const pas = (t) => { const k = Math.min(1, (t - t0) / 1100); e.target.textContent = Math.round(fin * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(pas); };
			requestAnimationFrame(pas); }), {threshold: 0.6});
		r.querySelectorAll('[data-compte]').forEach((el) => obsC.observe(el));
	};

	// la boucle du pilote s'allume étape par étape
	const boucle = (r) => {
		if (calme) return;
		const b = r.querySelector('#boucle'); if (!b) return;
		const cases = [...b.children]; let n = 0; if (!cases.length) return;
		repete(b, () => { cases.forEach((c, i) => c.classList.toggle('allume', i === n % cases.length)); n++; }, 1300);
	};

	// la salle de projection et le lecteur plein écran, avec le son
	const galerie = (r) => {
		const gal = r.querySelector('#galerie'); if (!gal) return;
		const VIDEOS = lireJSON(document.getElementById('clap_videos'), []);
		const LIB = lireJSON(document.getElementById('clap_libelles'), {voix: 'Voix', musique: 'Musique', ton: 'Ton', duree: 'Durée', soustitres: 'Sous-titres'});
		const gnum = r.querySelector('#g_num');
		const cartes = [...gal.querySelectorAll('.carte-v')];
		if (!cartes.length || !VIDEOS.length) return;
		let actif = -1;
		const visibles = () => cartes.map((c, k) => k).filter((k) => !cartes[k].hidden);
		const voisine = (i, pas) => { const L = visibles(), k = L.indexOf(i); return L[((k < 0 ? 0 : k + pas) + L.length) % L.length]; };
		const choisir = (i) => { if (i === actif) return; actif = i;
			cartes.forEach((c, k) => { c.classList.toggle('actif', k === i); const v = c.querySelector('video'); if (k === i && !calme) v.play().catch(() => {}); else v.pause(); });
			const L = visibles(); gnum.textContent = `${L.indexOf(i) + 1} / ${L.length}`; };
		const centre = () => { const m = gal.scrollLeft + gal.clientWidth / 2; let best = visibles()[0] || 0, d = 1e9;
			cartes.forEach((c, k) => { if (c.hidden) return; const e = Math.abs(c.offsetLeft + c.offsetWidth / 2 - m); if (e < d) { d = e; best = k; } }); choisir(best); };
		const aller = (i, doux = true) => { if (!cartes.length) return; i = (i + cartes.length) % cartes.length; const c = cartes[i];
			gal.scrollTo({left: c.offsetLeft + c.offsetWidth / 2 - gal.clientWidth / 2, behavior: doux && !calme ? 'smooth' : 'auto'}); };
		let att2 = false; gal.addEventListener('scroll', () => { if (!att2) { att2 = true; requestAnimationFrame(() => { att2 = false; centre(); }); } }, {passive: true});
		r.querySelector('#g_prec').onclick = () => aller(voisine(actif, -1));
		r.querySelector('#g_suiv').onclick = () => aller(voisine(actif, 1));
		gal.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); aller(voisine(actif, 1)); } if (e.key === 'ArrowLeft') { e.preventDefault(); aller(voisine(actif, -1)); } });
		// à la souris : on attrape la bande et on la fait glisser, comme au doigt
		let tir = null;
		gal.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse' || e.button) return; tir = {x: e.clientX, l: gal.scrollLeft, bouge: false}; });
		addEventListener('pointermove', (e) => { if (!tir) return; const dx = e.clientX - tir.x; if (Math.abs(dx) > 6) { tir.bouge = true; gal.classList.add('tire'); } if (tir.bouge) gal.scrollLeft = tir.l - dx; });
		addEventListener('pointerup', () => { if (!tir) return; const b2 = tir.bouge; tir = null; if (b2) { gal.classList.remove('tire'); centre(); aller(actif); } });
		gal.addEventListener('click', (e) => { const c = e.target.closest('.carte-v'); if (!c) return; const i = +c.dataset.i; if (i !== actif) { aller(i); return; } ouvrir(i); });
		// le visiteur arrive sur la salle : la première vidéo s'anime
		new IntersectionObserver((en) => en.forEach((x) => { const c = cartes[actif]; if (!c) return; const v = c.querySelector('video'); if (x.isIntersecting && !calme) v.play().catch(() => {}); else v.pause(); }), {threshold: 0.3}).observe(gal);
		// la salle s'ouvre sur la troisième vidéo : il y en a des deux côtés
		requestAnimationFrame(() => { aller(Math.min(2, cartes.length - 1), false); centre(); });
		const familles = r.querySelectorAll('[data-famille]');
		familles.forEach((b) => b.addEventListener('click', () => { const f = b.dataset.famille;
			familles.forEach((x) => x.setAttribute('aria-pressed', x === b)); cartes.forEach((c) => { c.hidden = !!f && c.dataset.style !== f; if (c.hidden) c.querySelector('video').pause(); });
			actif = -1; const L = visibles(); aller(L[Math.min(2, L.length - 1)], false); centre(); }));

		const lec = document.getElementById('lecteur'); if (!lec) return;
		const lv = lec.querySelector('#l_video'), lecran = lec.querySelector('#l_ecran'), lson = lec.querySelector('#l_son'), lbarre = lec.querySelector('#l_barre i');
		let li = 0;
		const majSon = () => { lson.textContent = lv.muted ? '🔊 Mettre le son' : '🔇 Couper le son'; };
		const montrer = (i) => { li = (i + VIDEOS.length) % VIDEOS.length; const x = VIDEOS[li];
			lv.poster = x.affiche || ''; lv.src = x.video || x.apercu; lv.muted = false; lv.play().catch(() => { lv.muted = true; lv.play().catch(() => {}); majSon(); }); majSon();
			const L = visibles(); lec.querySelector('#l_num').textContent = `${L.indexOf(li) + 1} / ${L.length}`;
			lec.querySelector('#l_infos').innerHTML = `<p class="etiquette">${echappe(x.emoji)} ${echappe(x.nom)}</p><h3>${echappe(x.titre)}</h3>
				<dl><dt>${echappe(LIB.voix)}</dt><dd>${echappe(x.voix)}</dd><dt>${echappe(LIB.musique)}</dt><dd>${echappe(x.musique)}</dd><dt>${echappe(LIB.ton)}</dt><dd>${echappe(x.ton)}</dd><dt>${echappe(LIB.duree)}</dt><dd>${echappe(x.duree)}</dd><dt>${echappe(LIB.soustitres)}</dt><dd>${echappe(x.soustitres)}</dd></dl>`; };
		const ouvrir = (i) => { cartes.forEach((c) => c.querySelector('video').pause()); lec.showModal(); montrer(i); };
		const fermer = () => { lv.pause(); lv.removeAttribute('src'); lv.load(); lec.close(); };
		lec.addEventListener('close', () => { lv.pause(); aller(li, false); centre(); });
		lec.querySelector('#l_fermer').onclick = fermer;
		lec.querySelector('#l_prec').onclick = () => montrer(voisine(li, -1));
		lec.querySelector('#l_suiv').onclick = () => montrer(voisine(li, 1));
		lson.onclick = (e) => { e.stopPropagation(); lv.muted = !lv.muted; majSon(); };
		lv.addEventListener('timeupdate', () => { lbarre.style.width = (100 * lv.currentTime / (lv.duration || 1)).toFixed(2) + '%'; });
		lv.addEventListener('ended', () => montrer(voisine(li, 1)));
		lec.querySelector('#l_barre').addEventListener('click', (e) => { e.stopPropagation(); const rr = e.currentTarget.getBoundingClientRect(); lv.currentTime = (e.clientX - rr.left) / rr.width * (lv.duration || 0); });
		lec.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') montrer(voisine(li, 1)); if (e.key === 'ArrowLeft') montrer(voisine(li, -1)); if (e.key === ' ') { e.preventDefault(); lv.paused ? lv.play() : lv.pause(); } });
		lv.addEventListener('pause', () => lecran.classList.add('en-pause')); lv.addEventListener('play', () => lecran.classList.remove('en-pause'));
		// au doigt : glisser pour changer, toucher pour mettre en pause ; un clic hors de la vidéo ferme
		let gl = null;
		lecran.addEventListener('pointerdown', (e) => { gl = {x: e.clientX, y: e.clientY, t: Date.now()}; });
		lecran.addEventListener('pointerup', (e) => { if (!gl) return; const dx = e.clientX - gl.x, dy = e.clientY - gl.y; const g = gl; gl = null;
			if (e.target.closest('button, .l-barre')) return;
			if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { montrer(voisine(li, dx < 0 ? 1 : -1)); return; }
			if (Math.abs(dx) < 10 && Math.abs(dy) < 10 && Date.now() - g.t < 400) { lv.paused ? lv.play() : lv.pause(); } });
		lec.addEventListener('click', (e) => { if (e.target === lec) fermer(); });
	};

	// la même accroche dans plusieurs langues : une ligne s'allume à tour de rôle
	const langues = (r) => {
		const pile = r.querySelector('#pile_l'); if (!pile) return;
		const lignesL = [...pile.children]; let nl = 0; if (!lignesL.length) return;
		const tourner = () => { lignesL.forEach((x, k) => x.classList.toggle('on', k === nl % lignesL.length)); nl++; };
		tourner(); if (!calme) repete(pile, tourner, 1600);
	};

	// la machine : la boucle se dessine, des étincelles la parcourent, l'étape en cours s'allume
	const machine = (r) => {
		if (calme) return;
		const toile = r.querySelector('#toile'), svg = r.querySelector('#liens'); if (!toile || !svg) return;
		const N = (n) => toile.querySelector(`[data-n="${n}"]`);
		const ORDRE = ['plan', 'histoire', 'faits', 'voix', 'montage', 'controle', 'publi', 'chiffres'];
		const COUL = {plan: '#ffcf33', histoire: '#ffcf33', faits: '#ffcf33', voix: '#7ee0ff', montage: '#7ee0ff', controle: '#7ee0ff', publi: '#4fd391', chiffres: '#ff6b8b'};
		const ETATS = ORDRE.map((n) => (N(n) && N(n).dataset.etat) || '');
		const ns = 'http://www.w3.org/2000/svg'; let chemins = [];
		const R = (el) => { const rr = el.getBoundingClientRect(), t = toile.getBoundingClientRect(); return {l: rr.left - t.left, t: rr.top - t.top, r: rr.right - t.left, b: rr.bottom - t.top, cx: (rr.left + rr.right) / 2 - t.left, cy: (rr.top + rr.bottom) / 2 - t.top}; };
		const tracer = () => {
			if (!toile.isConnected) return;
			svg.innerHTML = ''; chemins = [];
			const pile = getComputedStyle(toile).gridTemplateColumns.split(' ').length === 1;
			const L = [], cl = R(N('clap')), ch = R(N('chaine'));
			L.push([`M${ch.cx},${ch.b} V${cl.t}`, '#c9a7ff']);
			if (!pile) {
				const p = ORDRE.map((n) => R(N(n)));
				L.push([`M${cl.r},${p[0].cy} H${p[0].l}`, COUL.plan]);
				for (let i = 0; i < 3; i++) L.push([`M${p[i].r},${p[i].cy} H${p[i + 1].l}`, COUL[ORDRE[i + 1]]]);
				L.push([`M${p[3].cx},${p[3].b} V${p[4].t}`, COUL.montage]);
				for (let i = 4; i < 7; i++) L.push([`M${p[i].l},${p[i].cy} H${p[i + 1].r}`, COUL[ORDRE[i + 1]]]);
				L.push([`M${p[7].l},${p[7].cy} H${cl.r}`, '#ff6b8b']);
			} else {
				const p = ORDRE.map((n) => R(N(n))), x = 16, rr = 12;
				L.push([`M${cl.cx},${cl.b} V${p[0].t}`, COUL.plan]);
				for (let i = 0; i < 7; i++) L.push([`M${p[i].cx},${p[i].b} V${p[i + 1].t}`, COUL[ORDRE[i + 1]]]);
				L.push([`M${p[7].l},${p[7].cy} H${x + rr} Q${x},${p[7].cy} ${x},${p[7].cy - rr} V${cl.cy + rr} Q${x},${cl.cy} ${x + rr},${cl.cy} H${cl.l}`, '#ff6b8b']);
			}
			L.forEach(([d, c], i) => {
				const f = document.createElementNS(ns, 'path'); f.setAttribute('d', d); f.setAttribute('class', 'fond'); svg.appendChild(f);
				const e = document.createElementNS(ns, 'path'); e.setAttribute('d', d); e.setAttribute('stroke', c); e.setAttribute('class', 'plein'); e.style.color = c; svg.appendChild(e);
				const lg = e.getTotalLength(); e.style.strokeDasharray = lg; e.style.strokeDashoffset = vu ? 0 : lg; e.style.transition = `stroke-dashoffset .7s ease ${i * 0.12 + 0.3}s`;
				const pts = [0, 0.5].map((ph) => { const ci = document.createElementNS(ns, 'circle'); ci.setAttribute('r', ph ? 2.4 : 3.6); ci.setAttribute('fill', c); ci.style.color = c; ci.setAttribute('cx', -20); svg.appendChild(ci); return {ci, ph}; });
				chemins.push({e, lg, pts, v: 1500 + lg * 4});
			});
		};
		let t0 = performance.now(), vu = false;
		const anime = (t) => { if (!toile.isConnected) return; if (vu && !calme) chemins.forEach((x) => x.pts.forEach((p) => { const k = ((t - t0) / x.v + p.ph) % 1, q = x.e.getPointAtLength(k * x.lg); p.ci.setAttribute('cx', q.x); p.ci.setAttribute('cy', q.y); })); requestAnimationFrame(anime); };
		new IntersectionObserver((en) => en.forEach((x) => { if (!x.isIntersecting || vu) return; vu = true; toile.classList.add('vu'); chemins.forEach((c) => (c.e.style.strokeDashoffset = 0));
			// la petite vidéo du montage : l'aperçu de la première vidéo de la galerie
			const v = toile.querySelector('#mini_v'), V = lireJSON(document.getElementById('clap_videos'), [])[0];
			if (v && V) { v.poster = V.affiche || ''; v.src = V.apercu || V.video; if (!calme) v.play().catch(() => {}); }
			setTimeout(tracer, 1500); }), {threshold: 0.2}).observe(toile);
		let e = 0; const etat = toile.querySelector('#etat_clap');
		const pas = () => { toile.querySelectorAll('.etape-m').forEach((n) => n.classList.toggle('actif', n.dataset.n === ORDRE[e % 8])); if (etat) etat.textContent = ETATS[e % 8]; e++; };
		pas(); if (!calme) repete(toile, pas, 1600);
		let att = 0; addEventListener('resize', () => { clearTimeout(att); att = setTimeout(tracer, 150); });
		requestAnimationFrame(() => { tracer(); requestAnimationFrame(anime); });
		if (document.fonts && document.fonts.ready) document.fonts.ready.then(tracer);
	};

	// la démo de Clap : s'ouvre en grand, avec le son
	const demo = (r) => {
		const d = document.getElementById('lecteur_demo'); if (!d) return;
		const v = d.querySelector('#demo_v');
		const ouvrir = () => { if (!v.getAttribute('src')) v.src = v.dataset.src; d.showModal(); v.currentTime = 0; v.muted = false; v.play().catch(() => {}); };
		r.querySelectorAll('[data-demo]').forEach((b) => { if (b.dataset.demoPret) return; b.dataset.demoPret = '1'; b.addEventListener('click', ouvrir); });
		if (d.dataset.pret) return; d.dataset.pret = '1';
		const fermer = () => { v.pause(); d.close(); };
		d.querySelector('#demo_fermer').onclick = fermer;
		d.addEventListener('click', (e) => { if (e.target === d) fermer(); });
		d.addEventListener('close', () => v.pause());
	};

	// la voix gratuite : une seule voix joue à la fois
	const voix = (r) => {
		const L = r.querySelector('#vg_liste'); if (!L) return; const a = new Audio(); let on = null;
		const stop = () => { if (on) { on.classList.remove('on'); on.querySelector('.lire').textContent = '▶'; } on = null; };
		a.addEventListener('ended', stop);
		L.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return;
			if (on === b) { a.pause(); stop(); return; } stop(); a.src = b.dataset.src; a.play().catch(() => {}); on = b; b.classList.add('on'); b.querySelector('.lire').textContent = '❚❚'; });
	};

	// la page produit : le choix de la version change la variante ajoutée au panier et le prix affiché
	const produit = (r) => {
		const choix = r.querySelector('[data-produit-choix]'), form = r.querySelector('.produit-achat'), prix = r.querySelector('[data-produit-prix]'); if (!choix || !form) return;
		choix.addEventListener('change', () => { const o = choix.selectedOptions[0];
			form.querySelector('input[name="id"]').value = choix.value;
			if (prix && o) prix.firstChild.textContent = o.dataset.prix; });
	};

	// l'ouverture : le mur de vidéos. Une vidéo ne se charge et ne joue que quand elle est à l'écran (les autres restent en pause) ;
	// pour qui refuse les animations, les affiches seules, immobiles
	const mur = (r) => {
		const m = r.querySelector('.mur'), vids = m ? [...m.querySelectorAll('video[data-src]')] : []; if (!vids.length || calme || !('IntersectionObserver' in window)) return;
		// seules les vidéos de la partie claire du mur jouent (à droite sur un ordinateur, en bas sur un téléphone) : sous le voile,
		// l'image fixe suffit. Une vingtaine de vidéos lues à la fois faisaient ramer la page.
		const zone = matchMedia('(max-width: 880px)').matches ? '-55% 0px 0px 0px' : '0px 0px 0px -50%';
		const obs = new IntersectionObserver((L) => L.forEach((e) => { const v = e.target;
			if (e.isIntersecting) { if (!v.getAttribute('src')) v.src = v.dataset.src; v.play().catch(() => {}); } else if (!v.paused) v.pause(); }), {rootMargin: zone, threshold: .5});
		vids.forEach((v) => obs.observe(v));
		// plus rien ne bouge quand l'ouverture n'est plus à l'écran
		new IntersectionObserver(([e]) => m.classList.toggle('arret', !e.isIntersecting)).observe(m);
	};

	// la promotion du moment : elle s'arrête toute seule à la fin du dernier jour, à l'heure de Paris, même sur une page restée ouverte
	const promo = (r) => {
		const proprio = (window.Shopify && Shopify.theme && Shopify.theme.role && Shopify.theme.role !== 'main') || (window.Shopify && Shopify.designMode);
		r.querySelectorAll('[data-promo-attente]').forEach((e) => { if (proprio) e.hidden = false; });
		// minuit à Paris après le dernier jour : l'heure d'été ou d'hiver est celle de ce jour-là
		const finDe = (j) => { const [a, m, d] = String(j).split('-').map(Number); if (!a || !m || !d) return NaN; const u = Date.UTC(a, m - 1, d + 1);
			const h = +new Intl.DateTimeFormat('en-GB', {timeZone: 'Europe/Paris', hour: '2-digit', hourCycle: 'h23'}).format(u); return u - h * 3600000; };
		const blocs = [...r.querySelectorAll('[data-promo-fin]')]; if (!blocs.length) return;
		const fin = finDe(blocs[0].dataset.promoFin); if (!Number.isFinite(fin)) return;
		const deux = (n) => String(n).padStart(2, '0');
		const pas = () => { const reste = fin - Date.now(); if (reste <= 0) { blocs.forEach((b) => b.remove()); return; }
			const t = Math.floor(reste / 1000), j = Math.floor(t / 86400);
			blocs.forEach((b) => b.querySelectorAll('[data-promo-compte]').forEach((c) => { c.hidden = false; c.textContent = `${j ? j + ' j ' : ''}${deux(Math.floor(t / 3600) % 24)} h ${deux(Math.floor(t / 60) % 60)} min ${deux(t % 60)} s`; })); };
		pas(); repete(blocs[0], pas, 1000);
		// les paillettes d'or, au moment où le clap claque (une seule fois)
		const or = r.querySelector('.v-or'); if (!or || calme || or.childElementCount) return;
		const tirer = (a, b) => a + Math.random() * (b - a), C = ['#ffcf33', '#ffe59a', '#f0a91b', '#fff6dc'];
		setTimeout(() => { for (let i = 0; i < 46; i++) { const p = document.createElement('i'), a = tirer(-Math.PI * .95, -Math.PI * .05), d = tirer(90, 380);
			p.style.cssText = `--x:${(Math.cos(a) * d).toFixed(0)}px;--y:${(Math.sin(a) * d * .8).toFixed(0)}px;--r:${tirer(-900, 900).toFixed(0)}deg;--l:${tirer(6, 15).toFixed(1)}px;--t:${tirer(1.7, 3.2).toFixed(2)}s;--c:${C[i % 4]}`;
			or.appendChild(p); p.addEventListener('animationend', () => p.remove()); } }, 1560);
	};

	// le film : il tourne en silence quand il est à l'écran ; un clic l'ouvre en grand, depuis le début, avec le son
	const film = (r) => {
		const b = r.querySelector('[data-film]'), d = document.getElementById('lecteur_film'); if (!b || !d) return;
		const v = b.querySelector('video'), g = d.querySelector('video');
		if (!calme && 'IntersectionObserver' in window) new IntersectionObserver(([e]) => { if (e.isIntersecting) { if (!v.getAttribute('src')) v.src = v.dataset.src; v.play().catch(() => {}); } else v.pause(); }, {threshold: .25}).observe(b);
		// le fichier à lire, puis ceux qui le remplacent s'il ne se lit pas : un client ne reste jamais devant une image figée
		const affiche = g.poster; let suite = [];
		const lire = () => { const s = suite.shift(); if (!s) return; d.classList.toggle('debout', s === g.dataset.debout); g.poster = s === g.dataset.debout ? g.dataset.deboutAffiche : affiche; if (g.getAttribute('src') !== s || g.error) g.src = s; else g.currentTime = 0; g.play().catch(() => {}); };
		g.addEventListener('error', () => { if (d.open) lire(); });
		b.addEventListener('click', () => { const droit = matchMedia('(max-width: 880px) and (orientation: portrait)').matches; suite = [droit && g.dataset.debout, g.dataset.src, g.dataset.secours].filter(Boolean); v.pause(); d.showModal(); g.muted = false; lire(); });
		const fermer = () => d.close();
		d.querySelector('.l-fermer').onclick = fermer; d.addEventListener('click', (e) => { if (e.target === d) fermer(); });
		d.addEventListener('close', () => { g.pause(); if (!calme) v.play().catch(() => {}); });
	};

	const PARTIES = [promo, mur, film, simulateur, apparitions, boucle, galerie, langues, machine, demo, voix, produit];
	const lancer = (r) => PARTIES.forEach((f) => { try { f(r); } catch (e) { console.error(e); } });
	const demarrer = () => lancer(document);
	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();

	// au défilement : barre de lecture, en-tête, ligne des étapes
	let attente = false;
	const maj = () => { attente = false;
		const barre = document.getElementById('progression'), haut = document.querySelector('.haut'), etapes = document.getElementById('etapes');
		const max = doc.scrollHeight - innerHeight; if (barre) barre.style.setProperty('--p', max > 0 ? (scrollY / max).toFixed(4) : 0);
		if (haut) haut.classList.toggle('defile', scrollY > 10);
		if (etapes) { const r = etapes.getBoundingClientRect(); etapes.style.setProperty('--remplir', Math.max(0, Math.min(1, (innerHeight * 0.85 - r.top) / (r.height + innerHeight * 0.3))).toFixed(3)); }
	};
	if (!calme) { addEventListener('scroll', () => { if (!attente) { attente = true; requestAnimationFrame(maj); } }, {passive: true}); if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', maj); else maj(); }

	// l'éditeur de thème : une section rechargée se relance, une section retirée s'arrête
	document.addEventListener('shopify:section:unload', (e) => arrete(e.target));
	document.addEventListener('shopify:section:load', (e) => { arrete(e.target); lancer(e.target); e.target.querySelectorAll('.apparait, .rapport.anime').forEach((el) => el.classList.add('vu')); });
})();
