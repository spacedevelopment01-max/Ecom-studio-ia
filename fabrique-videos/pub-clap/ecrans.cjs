/* Les images des écrans du film (l'ordinateur et le téléphone), une par image de film.
   node ecrans.cjs <dossier de sortie> <plan.json : [{sortie, l, h, images: [[fonction, ...arguments]…]}]> */
const {chromium} = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
	const [D, P] = process.argv.slice(2), plan = JSON.parse(fs.readFileSync(P, 'utf8')), nav = await chromium.launch({args: ['--allow-file-access-from-files']});
	for (const s of plan) {
		const p = await nav.newPage({viewport: {width: s.l, height: s.h}}); await p.goto('file://' + path.join(__dirname, 'ecrans.html')); await p.evaluate(() => document.fonts.ready); fs.mkdirSync(path.join(D, s.sortie), {recursive: true});
		await p.evaluate(() => Promise.all(['800 40px Bri', '400 40px Ins', '700 40px Ins'].map((f) => document.fonts.load(f, 'é…✓'))));
		for (let i = 0; i < s.images.length; i++) { const [f, ...a] = s.images[i]; await p.evaluate(([f, a]) => window[f](...a), [f, a]); await p.screenshot({path: path.join(D, s.sortie, String(i).padStart(4, '0') + '.png')}); }
		await p.close(); console.log(s.sortie, s.images.length);
	}
	await nav.close();
})();
