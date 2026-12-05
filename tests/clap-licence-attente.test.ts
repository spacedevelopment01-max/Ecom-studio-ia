import {describe, it, expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';

// Pendant l'activation, « Je vérifie ta commande… » est une attente : elle ne s'affiche jamais en rouge comme une erreur.
const page = readFileSync(join(__dirname, '..', 'fabrique-videos', 'kit', 'app', 'page.html'), 'utf8');

describe('Clap : le message d’attente de l’activation', () => {
	it('passe par une seule constante', () => {
		expect(page).toContain("const ATTENTE_LICENCE = 'Je vérifie ta commande…';");
		expect(page.match(/Je vérifie ta commande…/g)?.length).toBe(1);
		expect(page).toContain('messageLicence = ATTENTE_LICENCE;');
	});
	it('n’a la couleur d’erreur que pour une vraie erreur', () => {
		expect(page).not.toContain('<p class="message err">${h(messageLicence)}</p>');
		const affichages = page.match(/<p class="message \$\{messageLicence === ATTENTE_LICENCE \? '' : 'err'\}">\$\{h\(messageLicence\)\}<\/p>/g) || [];
		expect(affichages.length).toBe(2);
	});
});
