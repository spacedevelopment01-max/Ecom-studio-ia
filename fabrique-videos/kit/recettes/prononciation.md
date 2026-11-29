# Prononciation

- Écrire les nombres en lettres dans `texte_joue.txt` (« dix-sept cent soixante et onze ») ; `remplacements.json` les remet
  en chiffres dans les sous-titres.
- Certaines voix avalent la fin d'une année longue (« mille neuf cent soixante-huit » dit « mille neuf cent soixante ») :
  `outils/verifier.py` signale tout nombre qui n'est pas entendu tel quel. Réécoute le passage ; s'il est faux, écris ce nombre
  en chiffres (« 1968 ») dans `texte_joue.txt` avant de refaire la voix (qui se paie : demande l'accord, sauf en pilote).
- Un mot mal prononcé s'écrit comme il se dit, dans `texte_joue.txt` seulement : « pet » → « pé », etc.
- Les MAJUSCULES appuient un mot, mais font parfois écorcher les mots longs : seulement sur des mots courts.
- Après chaque voix, lire `controle.txt` (transcription comparée au texte). Un mot manquant ou répété se signale ; on ne
  refait qu'avec l'accord de l'utilisateur.
