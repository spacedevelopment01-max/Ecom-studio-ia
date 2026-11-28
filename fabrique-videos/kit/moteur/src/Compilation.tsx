// La vidéo longue : plusieurs vidéos finies à la suite (outils/compilation.py). En horizontal, chaque vidéo verticale est
// posée au centre, sur un fond flou fait de la même vidéo.
import React from 'react';
import {AbsoluteFill, OffthreadVideo, Sequence, staticFile, CalculateMetadataFunction} from 'remotion';
export type CompilProps = {videos: {src: string; duree: number}[]; format: 'horizontal' | 'vertical'};
const FPS = 30;
export const calculerCompil: CalculateMetadataFunction<CompilProps> = ({props}) => ({
	durationInFrames: Math.max(1, props.videos.reduce((t, v) => t + Math.round(v.duree * FPS), 0)),
	width: props.format === 'vertical' ? 1080 : 1920,
	height: props.format === 'vertical' ? 1920 : 1080,
	fps: FPS,
});
export const Compilation: React.FC<CompilProps> = ({videos, format}) => {
	let debut = 0;
	return (
		<AbsoluteFill style={{background: '#000'}}>
			{videos.map((v, i) => {
				const d = Math.round(v.duree * FPS), from = debut; debut += d;
				return (
					<Sequence key={i} from={from} durationInFrames={d}>
						{format === 'horizontal' && (
							<AbsoluteFill style={{overflow: 'hidden'}}>
								<OffthreadVideo src={staticFile(v.src)} muted style={{width: '100%', height: '100%', objectFit: 'cover', filter: 'blur(36px) brightness(0.8)', transform: 'scale(1.15)'}} />
							</AbsoluteFill>
						)}
						<AbsoluteFill style={{alignItems: 'center', justifyContent: 'center'}}>
							<OffthreadVideo src={staticFile(v.src)} style={{height: '100%'}} />
						</AbsoluteFill>
					</Sequence>
				);
			})}
		</AbsoluteFill>
	);
};
