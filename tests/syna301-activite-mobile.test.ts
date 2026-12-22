/**
 * #301 — débordement mobile de l'onglet « Activité » (projet de services) : à 390 px la page mesurait 404 px.
 * Cause : dans la barre collante du bas (flex-wrap), les deux boutons remplissaient la ligne et le message d'état
 * (`flex-1`, base 0) restait sur la même ligne, écrasé à 0 px, son texte dépassant de la fenêtre. À 360 px les boutons
 * passaient à la ligne autrement, d'où l'absence de débordement. Une base minimale fait passer le message à la ligne.
 * (Le script de mesure navigateur passait par l'ancien assistant ; il est parti avec lui.)
 */
import {expect,it} from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

it('le message d’état de la barre Activité a une base minimale et passe à la ligne au lieu d’être écrasé',()=>{
 const src=fs.readFileSync(path.resolve(import.meta.dirname,'../src/components/studio/tab-activite.tsx'),'utf8');
 // La barre se pose au-dessus du menu du téléphone (--ss-bas), à 12 px du bas ailleurs.
 const debut=src.indexOf('sticky bottom-[var(--ss-bas,12px)]');
 expect(debut).toBeGreaterThan(-1);
 const bar=src.slice(debut,src.indexOf('</div>',debut));
 expect(bar).toContain('flex-wrap');
 const p=bar.match(/<p className="([^"]*)">/)?.[1]??'';
 expect(p.split(' ')).toEqual(expect.arrayContaining(['min-w-0','flex-1']));
 expect(p).toMatch(/\bbasis-(\d+|\[[^\]]+\])\b/);
});
