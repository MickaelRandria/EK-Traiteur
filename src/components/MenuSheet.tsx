import React from 'react';
import { ArrowRight } from 'lucide-react';
import { Sheet } from './ui/Sheet';
import { ChristmasLink } from './ChristmasBanner';
import { PWAInstallButton } from './PWAInstallButton';

interface MenuSheetProps {
  open: boolean;
  onClose: () => void;
  favoritesCount: number;
  onCompose: () => void;
  onBrowse: () => void;
  onOpenFavorites: () => void;
  onOpenContact: () => void;
}

export const MenuSheet: React.FC<MenuSheetProps> = ({
  open,
  onClose,
  favoritesCount,
  onCompose,
  onBrowse,
  onOpenFavorites,
  onOpenContact,
}) => {
  const links = [
    { label: 'Composer ma réception', action: onCompose },
    { label: 'La carte traiteur', action: onBrowse },
    { label: `Mes favoris${favoritesCount ? ` (${favoritesCount})` : ''}`, action: onOpenFavorites },
    { label: 'Nous contacter', action: onOpenContact },
  ];

  return (
    <Sheet open={open} onClose={onClose} title="Ena’s Kitchen" eyebrow="L’atelier du recevoir · Bordeaux">
      <nav className="flex flex-col border-t border-line">
        <ChristmasLink />
        {links.map(link => (
          <button
            key={link.label}
            type="button"
            onClick={link.action}
            className="group flex items-center justify-between py-4 border-b border-line text-left"
          >
            <span className="font-serif text-[26px] leading-none transition-transform duration-300 group-hover:translate-x-1">
              {link.label}
            </span>
            <ArrowRight className="w-4 h-4 text-muted transition-transform duration-300 group-hover:translate-x-1" strokeWidth={1.3} />
          </button>
        ))}
      </nav>
      <div className="mt-6 flex items-center justify-between gap-4 [&:not(:has(button))]:hidden">
        <span className="text-xs text-muted">Installez l'application sur votre écran d'accueil</span>
        <PWAInstallButton variant="badge" />
      </div>
    </Sheet>
  );
};
