// L'outil « recette » de Claude (un petit serveur MCP, lancé par Claude Code avec app/mcp.json) : il demande au serveur de
// Clap la recette voulue, que le serveur ouvre en mémoire (app/coffre.mjs). Il ne lit ni n'écrit aucun fichier.
// Il a besoin de CLAP_JETON et CLAP_PORT, que le serveur de Clap donne à Claude à chaque demande : lancé à la main, il ne sert rien.
import readline from 'node:readline';

const PORT = process.env.CLAP_PORT || '4317', JETON = process.env.CLAP_JETON || '';
const envoyer = (o) => process.stdout.write(JSON.stringify(o) + '\n');
const OUTIL = {name: 'recette', description: 'Donne une recette de Clap (ses consignes de travail) : CLAUDE.md, recettes/<nom>.md, recettes/styles/<style>.md, ou modules/<id>/consignes.md. Quand les consignes disent « lis recettes/ecriture.md », appelle cet outil avec ce nom. Sans nom (ou nom inconnu) : la liste des recettes disponibles.',
	inputSchema: {type: 'object', properties: {nom: {type: 'string', description: 'Le nom de la recette, ex. « recettes/ecriture.md », « recettes/styles/peur.md », « modules/3d/consignes.md »'}}}};

async function recette(nom) {
	if (!JETON) return {texte: 'Cet outil ne marche que quand Clap le lance (fenêtre Clap ouverte).', erreur: true};
	try {
		const r = await fetch(`http://127.0.0.1:${PORT}/api/recette${nom ? '?nom=' + encodeURIComponent(nom) : ''}`, {headers: {'x-clap-jeton': JETON}, signal: AbortSignal.timeout(20000)});
		const t = await r.text();
		if (r.headers.get('content-type')?.startsWith('application/json')) {
			const j = JSON.parse(t);
			return {texte: (j.erreur ? j.erreur + '\n' : '') + (j.noms ? 'Recettes disponibles :\n' + j.noms.join('\n') : ''), erreur: !r.ok};
		}
		return {texte: t, erreur: !r.ok};
	} catch (e) { return {texte: 'Le serveur de Clap ne répond pas : ' + String(e.message || e), erreur: true}; }
}

readline.createInterface({input: process.stdin}).on('line', async (l) => {
	let m; try { m = JSON.parse(l); } catch { return; }
	if (m.id === undefined || m.id === null) return;   // une notification : rien à répondre
	if (m.method === 'initialize') return envoyer({jsonrpc: '2.0', id: m.id, result: {protocolVersion: m.params?.protocolVersion || '2025-06-18', capabilities: {tools: {}}, serverInfo: {name: 'clap', version: '1'}}});
	if (m.method === 'ping') return envoyer({jsonrpc: '2.0', id: m.id, result: {}});
	if (m.method === 'tools/list') return envoyer({jsonrpc: '2.0', id: m.id, result: {tools: [OUTIL]}});
	if (m.method === 'tools/call') {
		if (m.params?.name !== 'recette') return envoyer({jsonrpc: '2.0', id: m.id, error: {code: -32602, message: 'Outil inconnu'}});
		const r = await recette(String(m.params?.arguments?.nom || '').trim());
		return envoyer({jsonrpc: '2.0', id: m.id, result: {content: [{type: 'text', text: r.texte}], isError: r.erreur}});
	}
	envoyer({jsonrpc: '2.0', id: m.id, error: {code: -32601, message: 'Méthode inconnue'}});
});
