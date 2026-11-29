// Fait connaître à TypeScript les balises three.js (<mesh>, <group>…) de @react-three/fiber 8 avec @types/react récent.
import type {ThreeElements} from '@react-three/fiber';
declare module 'react' {
	namespace JSX {
		interface IntrinsicElements extends ThreeElements {}
	}
}
