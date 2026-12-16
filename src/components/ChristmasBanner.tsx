import { createContext, useContext, useEffect, useState } from 'react';
import { ArrowDown, ArrowRight } from 'lucide-react';
import { closingTime, deliveryFee, freeDeliveryFrom, lowStockFrom, partPrice, parts } from '../reservations';
import { useRemainingCakes } from '../hooks/useRemainingCakes';
import croquis from '../noel/assets/croquis.jpg';
import './christmas-home.css';

export const ChristmasContext = createContext(false);

// Keep installed apps in sync when reopened after the end of the campaign.
export function useChristmasCampaign() {
  const [active, setActive] = useState(() => Date.now() < closingTime);
  useEffect(() => {
    if (!active) return;
    let timer: number;
    function update() {
      clearTimeout(timer);
      const remaining = closingTime - Date.now();
      if (remaining <= 0) setActive(false);
      else timer = window.setTimeout(update, Math.min(remaining, 86400000));
    }
    update();
    window.addEventListener('pageshow', update);
    document.addEventListener('visibilitychange', update);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pageshow', update);
      document.removeEventListener('visibilitychange', update);
    };
  }, [active]);
  return active;
}

const drawings = [
  { title: 410, cake: 514 },
  { title: 852, cake: 955 },
  { title: 1297, cake: 1410 },
];

function Slice({ index }: { index: number }) {
  return (
    <svg viewBox={`373 ${drawings[index].cake} 332 315`} aria-hidden="true">
      <image href={croquis} width="1080" height="1920" />
    </svg>
  );
}

export function ChristmasLink({ index, title = 'Bûches de Noël', detail = 'Voir la carte et réserver' }: { index?: number; title?: string; detail?: string }) {
  const active = useContext(ChristmasContext);
  const soldOut = useRemainingCakes() === 0;
  if (!active) return null;
  if (soldOut) detail = 'Complet pour Noël 2026 · voir la carte';
  return (
    <a className="christmas-link" href="/noel.html">
      <span className="christmas-slices" aria-hidden="true">
        {(index == null ? [0,1,2] : [index]).map(i => <Slice key={i} index={i} />)}
      </span>
      <span><strong>{title}</strong><small>{detail}</small></span>
      <ArrowRight size={18} />
    </a>
  );
}

function ChristmasCards() {
  return (
    <span className="christmas-cards" aria-hidden="true">
      {drawings.map(({ title }, i) => (
        <span key={title} className="christmas-card">
          <svg className="card-title" viewBox={`350 ${title} 380 96`}>
            <image href={croquis} width="1080" height="1920" />
          </svg>
          <Slice index={i} />
          <span className="card-star">✦</span>
        </span>
      ))}
    </span>
  );
}

export function ChristmasBanner({ onBrowse }: { onBrowse: () => void }) {
  const remaining = useRemainingCakes();
  const soldOut = remaining === 0;
  return (
    <section className="christmas-home" aria-label="Collection de Noël">
      <a className="christmas-banner" href="/noel.html">
        <svg className="velvet-paper" aria-hidden="true" width="100%" height="100%">
          <defs>
            <pattern id="velvet" width="540" height="90" patternUnits="userSpaceOnUse">
              <svg width="540" height="45" viewBox="0 0 1080 60" preserveAspectRatio="none">
                <image href={croquis} width="1080" height="1920" />
              </svg>
              <svg y="45" width="540" height="45" viewBox="0 0 1080 60" preserveAspectRatio="none">
                <image href={croquis} width="1080" height="1920" transform="translate(0 60) scale(1 -1)" />
              </svg>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#velvet)" />
        </svg>
        <span className="christmas-edition">Bordeaux <span>✦</span> Collection 2026</span>
        <h1>Les bûches <em>de Noël</em></h1>
        <ChristmasCards />
        <span className="christmas-info">
          <span className="christmas-price">{soldOut ? 'Complet pour Noël 2026' : `${partPrice} € la part · bûche de ${parts} parts`}</span>
          {soldOut ? <span>Merci ! Toutes les bûches sont réservées.</span>
            : remaining !== undefined && remaining <= lowStockFrom ? <span>Plus que <b>{remaining} bûche{remaining > 1 ? 's' : ''}</b> · jusqu’au 21 décembre</span>
            : <span>Réservations jusqu’au <b>21 décembre</b></span>}
        </span>
        <span className="christmas-action">{soldOut ? 'Voir la carte' : 'Voir la carte et réserver'} <ArrowRight size={20} strokeWidth={1.5} /></span>
        {!soldOut && <span className="christmas-pickup">Le 24 décembre · Retrait à Bordeaux Centre (horaire par message)<br /> ou livraison Bordeaux Métropole (+{deliveryFee} €, offerte dès {freeDeliveryFrom} bûches)</span>}
      </a>
      <button type="button" className="catering-link" onClick={onBrowse}>Explorer la carte traiteur <ArrowDown size={16} /></button>
    </section>
  );
}
