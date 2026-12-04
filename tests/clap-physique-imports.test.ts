// Les outils des styles calculés (outils/physique/) ont leur propre musique.py et controle.py : outils/musique.py et
// outils/controle.py (même nom) ne doivent pas les cacher, sinon la voix muette, la course, la balle qui s'échappe et le
// contrôle du son plantent (« module 'musique' has no attribute 'silence' »).
import {describe, expect, it} from 'vitest';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, writeFileSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';

const KIT = path.resolve(__dirname, '../fabrique-videos/kit');

describe('outils/physique : les bons modules', () => {
	it('commun.py ajoute outils/ après physique/ (pas devant)', () => {
		const sortie = execFileSync('python3', ['-c', [
			'import sys, pathlib',
			`sys.path.insert(0, ${JSON.stringify(path.join(KIT, 'outils/physique'))})`,
			'import commun, musique, controle',
			'print(pathlib.Path(musique.__file__).parent.name, pathlib.Path(controle.__file__).parent.name, hasattr(musique, "silence"))',
		].join('\n')], {encoding: 'utf8'}).trim();
		expect(sortie).toBe('physique physique True');
	});
	it('la voix muette fabrique la voix et le minutage', () => {
		const D = mkdtempSync(path.join(tmpdir(), 'voix-muette-'));
		writeFileSync(path.join(D, 'texte.txt'), 'Un chien attendait chaque soir à la gare.');
		execFileSync('python3', [path.join(KIT, 'outils/physique/voix_muette.py'), D], {encoding: 'utf8'});
		expect(existsSync(path.join(D, 'voix_finale.wav'))).toBe(true);
		expect(existsSync(path.join(D, 'minutage.json'))).toBe(true);
	});
});
