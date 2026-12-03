import React from 'react';
import {Quiz} from '../formats';
const Q: React.FC = () => <Quiz numero={1} total={3} question="Le rugissement du gorille géant King Kong, en 1933, mélange les cris de deux animaux. Lesquels ?" choix={['Un ours et un loup', 'Un lion et un tigre', 'Un éléphant et un cheval']} bonne={1} reflexion={3} compteA={3} explication="Des rugissements de lion et de tigre, ralentis et passés à l'envers." />;
export const PLANS: [number, number, React.FC][] = [[0, 11, Q]];
