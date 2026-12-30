/** Le contrôle d'un montage fini (fabrique-videos/controle_retention.py) : il voit un début vide et muet, un blanc et un plan trop long ; il laisse passer un montage vif. */
import { describe, it, expect, beforeAll } from "vitest";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const pret = spawnSync("ffmpeg", ["-version"]).status === 0 && spawnSync("python3", ["-c", "import numpy"]).status === 0;
const outil = path.join(process.cwd(), "fabrique-videos/controle_retention.py");
const d = fs.mkdtempSync(path.join(os.tmpdir(), "retention-"));
const ff = (...a: string[]) => { const r = spawnSync("ffmpeg", ["-v", "error", "-y", ...a], { encoding: "utf8" }); if (r.status) throw new Error(r.stderr); };
const mesure = (f: string, ...a: string[]) => spawnSync("python3", [outil, path.join(d, f), ...a], { encoding: "utf8" }).stdout;

describe.skipIf(!pret)("contrôle de rétention d'un montage", () => {
	beforeAll(() => {
		ff("-f", "lavfi", "-i", "color=white:s=160x90:r=10:d=1", "-f", "lavfi", "-i", "testsrc=s=160x90:r=10:d=1", "-f", "lavfi", "-i", "sine=440:d=6", "-filter_complex",
			"[1:v]trim=end_frame=1,loop=50:1,setpts=N/10/TB,trim=duration=5[b];[0:v][b]concat=n=2:v=1[v];[2:a]volume='if(lt(t,1)+between(t,3,4.2),0,1)':eval=frame[a]", "-map", "[v]", "-map", "[a]", "-t", "6", path.join(d, "lente.mp4"));
		ff("-f", "lavfi", "-i", "testsrc=s=160x90:r=10:d=6", "-f", "lavfi", "-i", "sine=440:d=6", "-vf", "hue=h=360*t/2", "-t", "6", path.join(d, "vive.mp4"));
	});
	it("montre chaque défaut d'un montage lent, avec son instant", () => {
		const s = mesure("lente.mp4");
		expect(s).toContain("la première image est presque vide");
		expect(s).toMatch(/le son ne part qu'à (0\.9|1(\.0)?)/);
		expect(s).toMatch(/blanc de 1\.[12]\d? s à 3(\.0\d?)? s/);
		expect(s).toMatch(/image presque la même pendant 5(\.0)? s à partir de 1(\.0)? s/);
	});
	it("ne reproche rien à un montage vif", () => { expect(mesure("vive.mp4")).toContain("rien à revoir"); });
	it("sait ne regarder qu'une partie de l'image", () => { expect(mesure("vive.mp4", "--zone", "0.1,0.1,0.8,0.8")).toContain("rien à revoir"); });
});
