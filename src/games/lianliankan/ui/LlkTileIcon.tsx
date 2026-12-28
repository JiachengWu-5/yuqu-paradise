import {BirdIcon} from '../../birds/BirdIcon';
import {speciesNames} from '../../birds/species';

export function LlkTileFace({kind}:{kind:number}) {
  return <span className="llk-bird" role="img" aria-label={speciesNames[kind-1]}><BirdIcon id={kind-1}/></span>;
}
