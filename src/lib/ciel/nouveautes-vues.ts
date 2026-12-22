import { all, now, run } from "../db";

/** Les nouveautés déjà vues, gardées sur le compte : fermées une fois, elles ne reviennent sur aucun appareil. */
export const nouveautesVues = (userId: string) => all<{ nouveaute: string }>("SELECT nouveaute FROM nouveautes_vues WHERE user_id=?", userId).map((x) => x.nouveaute);
export const marquerNouveauteVue = (userId: string, nouveaute: string) => run("INSERT OR IGNORE INTO nouveautes_vues(user_id,nouveaute,vue_at) VALUES(?,?,?)", userId, nouveaute, now());
