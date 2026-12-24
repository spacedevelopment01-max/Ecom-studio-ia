// @napi-rs/canvas, joué par le dessin du navigateur : mesurer un texte, composer une image. Rendre un fichier se fait dans le vrai Studio.
const refus = (): any => { throw new Error("Ce visuel se compose dans le vrai Studio, pas dans la visite."); };
export const createCanvas = (w: number, h: number): any => Object.assign(new OffscreenCanvas(Math.max(1, w), Math.max(1, h)), { toBuffer: refus, encodeSync: refus, encode: async () => refus(), toDataURL: refus });
export const loadImage = async () => refus();
export const GlobalFonts: any = { registerFromPath: () => true, register: () => true, has: () => true, families: [], loadFontsFromDir: () => 0 };
export const SvgExportFlag: any = {}; export const Path2D = (globalThis as any).Path2D; export class Image { src: any = null; width = 0; height = 0; } export class Canvas {} export const ImageData = (globalThis as any).ImageData;
export default { createCanvas, loadImage, GlobalFonts, Path2D, Image, Canvas, ImageData };
