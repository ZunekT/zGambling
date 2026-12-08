import { Link } from 'react-router-dom';
import FuzzyText from '@/components/reactbits/FuzzyText/FuzzyText';
import { Button } from '@/components/ui/Button';

export default function NotFound() {
  return (
    <div className="grid min-h-[60vh] place-items-center text-center">
      <div className="flex flex-col items-center gap-6">
        <FuzzyText fontSize="clamp(5rem, 18vw, 12rem)" baseIntensity={0.2} hoverIntensity={0.6} color="#ff2bd6">404</FuzzyText>
        <p className="text-white/50">This table doesn't exist. The house always wins.</p>
        <Link to="/"><Button>Back to lobby</Button></Link>
      </div>
    </div>
  );
}
