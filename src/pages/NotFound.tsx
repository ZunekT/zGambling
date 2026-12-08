import { Link } from 'react-router-dom';
import DepthText from '@/components/reactbits/DepthText/DepthText';
import { Button } from '@/components/ui/Button';

export default function NotFound() {
  return (
    <div className="grid min-h-[80vh] place-items-center px-4 text-center">
      <div className="flex flex-col items-center gap-6">
        <div className="label text-paper/40">(404) — Table not found</div>
        <div className="display">
          <DepthText text="404" fontSize="clamp(8rem, 30vw, 22rem)" faceColor="#ece8df" depthColor="#1b1b20" layers={18} depth={1.2} pointerTracking autoOrbit fontWeight={850} />
        </div>
        <p className="serif max-w-md text-2xl text-paper/60">This table doesn't exist. The house, as ever, keeps its secrets.</p>
        <Link to="/"><Button label="Back to the lobby →" /></Link>
      </div>
    </div>
  );
}
