# Prononciation

- **Un mot mal prononcé s'écrit comme il se dit**, dans `texte_joue.txt` seulement (« pet » → « pé »). `texte.txt` garde la bonne orthographe : les sous-titres en viennent.
- Les nombres : en lettres dans `texte_joue.txt` (« dix-sept cent soixante et onze »). Certaines voix avalent la fin d'une longue année ; `outils/verifier.py` signale tout nombre qui n'est pas entendu tel quel : réécoute le passage et, s'il est faux, écris ce nombre en chiffres (« 1968 ») avant de refaire la voix.
- Les MAJUSCULES appuient un mot, mais font écorcher les mots longs : seulement sur des mots courts.
- Après chaque voix, lis `controle.txt` (ce qu'on entend, comparé au texte). Un mot manquant, répété ou mal dit : une voix gratuite se refait **une** fois, tout de suite, avant de dessiner (seules les phrases changées sont relues) ; une voix payée ne se refait qu'avec l'accord du client, dis-le-lui.
- `remplacements.json` change un mot des sous-titres (à gauche, les mots de `texte.txt`, ponctuation comprise). Pour les nombres, il ne sert que si `texte.txt` les a en lettres : écrits en chiffres, les sous-titres les montrent tels quels.
