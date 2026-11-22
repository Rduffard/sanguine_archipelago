import { useState } from 'react';
import { GameButton, GamePanel } from '../ui/GameUI';
import SceneCanvas from './SceneCanvas';
import { buildAppearance, defaultAppearance, facings } from './appearance';

export default function CharacterPreview({ appearance = defaultAppearance, name, lineage, calling, portraitUrl, showIdentity = true, deferScene = false }) {
  const [direction, setDirection] = useState(1);
  const [sceneRequested, setSceneRequested] = useState(false);
  const [failedPortrait, setFailedPortrait] = useState(null);
  const hasPortrait = portraitUrl && portraitUrl !== failedPortrait;
  const showScene = !hasPortrait && (!deferScene || sceneRequested);
  const displayName = name?.trim() || 'Unnamed character';
  const initials = name?.trim().split(/\s+/).slice(0, 2).map(word => Array.from(word)[0]).join('');
  const monogram = <span className="sa-preview__monogram" aria-hidden="true">{initials || '\u2726'}</span>;

  return <GamePanel className="sa-preview">
    {hasPortrait ? <img className="sa-scene sa-preview__portrait" src={portraitUrl} alt={`Portrait of ${displayName}`}
      onError={() => setFailedPortrait(portraitUrl)} /> : showScene ? <SceneCanvas transparent build={buildAppearance}
      data={{ appearance, facing: facings[direction] }} backdrop={monogram}
      fallback="3D character preview unavailable." /> : <div className="sa-scene sa-preview__placeholder">
        {monogram}
        <GameButton onClick={() => setSceneRequested(true)}>View 3D portrait</GameButton>
      </div>}
    {showIdentity && <div className="sa-preview__identity">
      <h2>{displayName}</h2>
      {(lineage || calling) && <p>{[lineage, calling].filter(Boolean).join(' \u00b7 ')}</p>}
    </div>}
    {showScene && <div className="sa-preview__rotation">
      <GameButton aria-label="Rotate left" onClick={() => setDirection(value => (value + 7) % 8)}>&larr;</GameButton>
      <output aria-live="polite">{facings[direction]}</output>
      <GameButton aria-label="Rotate right" onClick={() => setDirection(value => (value + 1) % 8)}>&rarr;</GameButton>
    </div>}
  </GamePanel>;
}
