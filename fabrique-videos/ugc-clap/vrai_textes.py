"""Les textes des vidéos « comme filmées par un pote » : une ligne par phrase, les groupes de mots écrits à l'écran, et le silence après la phrase.
  python3 vrai_textes.py <nom> <dossier de la voix> <plan.json> [vitesse]"""
import json, sys
import plan
VRAI = {
    'fan': [('Regarde-la !|Elle rigole|toute seule|devant sa chaîne|préférée !', .10), ('Elle m’envoie|les vidéos|tous les soirs !', .12), ('Sauf que cette chaîne,|c’est la mienne !|Et elle le sait pas !', .16),
        ('Et le pire ?|C’est même pas moi|qui fais les vidéos !|C’est mon ordi !', .12), ('Moi, j’ai choisi|un thème,|j’ai choisi|un style,|et lui, il a fait|tout le reste !', .06), ('L’idée,|le texte,|la voix,|les images,|le montage !', .14),
        ('Ça s’appelle Clap !|Et ça se paie|une seule fois !', .20), ('Bon,|je lui dis,|ou pas ?', .10)],
    'soeur': [('Ma sœur veut lancer|sa chaîne !|Depuis six mois !', .12), ('Le problème ?|Elle aime pas|sa voix !|Elle veut pas|montrer sa tête !|Et le montage,|ça la rend folle !', .16), ('Alors ce matin,|j’ai mis Clap|sur son ordi !', .12),
        ('Elle a choisi|un thème,|elle a choisi|un style,|et elle est partie|boire son café !', .18), ('Et là,|elle m’appelle !|Sa première vidéo|est prête !', .14), ('Clap,|ça se paie|une seule fois !', .16), ('Le problème,|maintenant,|c’est qu’elle m’appelle|à chaque vidéo !', .10)],
    'dort': [('Chut !|Il dort encore !|Et sa vidéo du jour,|elle est déjà finie !', .12), ('Pendant la nuit,|son ordi a trouvé|l’idée,|il a écrit|l’histoire,|il a fait la voix,|et il a tout monté !', .14), ('Lui, il se brosse|les dents !|Il boit son café !|Et là, il découvre|sa vidéo !', .14),
        ('Il a même pas ouvert|un logiciel|de montage !', .14), ('Ça s’appelle Clap !|Ça s’installe|sur ton ordi,|et ça se paie|une seule fois !', .16), ('Et ton ordi à toi,|il fait quoi,|la nuit ?', .10)],
    'coloc': [('Ça fait trois heures|que mon coloc|refait|la même phrase !', .10), ('Il bafouille,|il recommence !|Il bafouille,|il recommence !', .12), ('Et après,|il doit tout monter !|Il va encore finir|à quatre heures|du matin !', .14),
        ('Moi ?|J’ai choisi un thème,|un style,|et je suis partie|manger !|Mon ordi a écrit,|il a parlé,|il a monté !|Et on voit même pas|ma tête !', .14), ('Ça s’appelle Clap !|Et ça se paie|une seule fois !', .18), ('Attends !|Ça y est,|il recommence !', .10)],
    'desert': [('Tu pars trois jours|en plein désert !|Zéro réseau !|Zéro ordi !', .12), ('Et ta chaîne,|pendant ce temps-là ?|Elle publie|quand même,|tous les jours !', .12), ('Parce qu’à la maison,|ton ordi est resté|allumé,|et Clap bosse|tout seul !', .12),
        ('Il trouve l’idée,|il fait la vidéo,|il la vérifie,|et il la publie !', .14), ('Et toi,|tu fais quoi ?|Ben, toi,|tu profites !', .16), ('Clap,|ça se paie|une seule fois !', .16), ('Alors,|tu pars où ?', .10)],
}
if __name__ == '__main__':
    n, d, so = sys.argv[1:4]; plan.TEXTES[n] = (VRAI[n], None, 0); R = plan.plan(d, float(sys.argv[4]) if len(sys.argv) > 4 else 1.0, n); json.dump(R, open(so, 'w', encoding='utf-8'), ensure_ascii=False)
    for p in R['phrases']: print(p['debut'], p['fin'], ' | '.join(f"{g['debut']} {g['texte']}" for g in p['groupes']))
    print(R['duree'])
