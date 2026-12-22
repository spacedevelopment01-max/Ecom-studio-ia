// Fait connaître à TypeScript les balises en 3D (<mesh>, <group>…) de @react-three/fiber 8 avec les déclarations récentes de
// React. Ce fichier est dans TOUTES les copies de Clap (3.33) : avant, il n'était livré qu'avec la nouveauté « Explications en
// 3D », et la vérification des dessins échouait chez tous ceux qui ne l'avaient pas, sur les formats « La découpe
// satisfaisante », « Devine l'image en pixels » et « Le décryptage ».
import type {ThreeElements} from '@react-three/fiber';
declare module 'react' {
	namespace JSX {
		interface IntrinsicElements extends ThreeElements {}
	}
}
