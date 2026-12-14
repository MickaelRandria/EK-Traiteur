import { ArrowRight } from 'lucide-react';
import croquis from '../noel/assets/croquis.jpg';

export function ChristmasBanner() {
  return (
    <a className="christmas-banner" href="/noel.html">
      <span className="christmas-slices" aria-hidden="true">
        {[517, 956, 1413].map(top => (
          <svg key={top} viewBox={`376 ${top} 326 307`} width="42" height="40">
            <image href={croquis} width="1080" height="1920" />
          </svg>
        ))}
      </span>
      <span>
        <span className="block text-[9px] uppercase tracking-[.19em]">Collection 2026</span>
        <span className="block font-serif italic text-[25px] leading-none">Bûches de Noël</span>
      </span>
      <span className="ml-auto flex items-center gap-3">
        <span className="hidden sm:inline text-sm">Feuilleter la carte</span>
        <ArrowRight size={20} strokeWidth={1.4} />
      </span>
    </a>
  );
}
