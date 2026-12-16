import React, { useState } from 'react';
import { motion } from 'motion/react';
import { useReservation } from '../hooks/useReservation';
import { closedCateringDates, closedCateringMessage } from '../reservations';
import { CartItem, EventPlan, OrderSubmission } from '../types';
import {
  describeEvent,
  formatPrice,
  getItemsBelowMinimum,
  getMinEventDate,
  isQuoteItem,
  MIN_LEAD_DAYS,
  MIN_PIECES_PER_VARIETY,
} from '../utils/order';
import { Page } from './ui/Page';
import { EASE_OUT } from './ui/motion';

interface OrderCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: CartItem[];
  totalPieces: number;
  totalPrice: number;
  event: EventPlan | null;
  onSending: (busy: boolean) => void;
  onOrderConfirmed: (order: OrderSubmission) => void;
}

interface CustomerDetails {
  name: string;
  email: string;
  phone: string;
  address: string;
}

const EMPTY_CUSTOMER: CustomerDetails = { name: '', email: '', phone: '', address: '' };

const stagger = (i: number) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.7, delay: 0.2 + i * 0.07, ease: EASE_OUT },
});

export const OrderCheckoutModal: React.FC<OrderCheckoutModalProps> = ({
  isOpen,
  onClose,
  cartItems,
  totalPieces,
  totalPrice,
  event,
  onOrderConfirmed,
  onSending,
}) => {
  const [customer, setCustomer] = useState<CustomerDetails>(EMPTY_CUSTOMER);
  const hasQuote = cartItems.some(({item}) => isQuoteItem(item));
  const onlyQuote = hasQuote && totalPieces === 0;
  const [eventDate, setEventDate] = useState('');
  const [deliveryType, setDeliveryType] = useState<'delivery' | 'pickup'>('delivery');
  const [notes, setNotes] = useState('');
  const { submit, pending, error, setError } = useReservation();

  const minDate = getMinEventDate();
  const updateCustomer = (field: keyof CustomerDetails) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setCustomer((prev) => ({ ...prev, [field]: e.target.value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (cartItems.length === 0) {
      setError('Votre sélection est vide.');
      return;
    }
    if (getItemsBelowMinimum(cartItems).length > 0) {
      setError(`Minimum ${MIN_PIECES_PER_VARIETY} pièces par création : ajustez votre sélection.`);
      return;
    }
    if (closedCateringDates.includes(eventDate)) {
      setError(closedCateringMessage);
      return;
    }
    if (eventDate < minDate) {
      setError(`Merci de choisir une date à au moins ${MIN_LEAD_DAYS} jours, le temps de préparer votre commande.`);
      return;
    }

    if (pending) return;
    onSending(true);
    const receipt = await submit({
      kind: 'traiteur', name: customer.name, phone: customer.phone, email: customer.email,
      date: eventDate, delivery: deliveryType === 'delivery',
      address: deliveryType === 'delivery' ? customer.address : '', notes, event,
      items: cartItems.map(({item, quantity}) => ({id: item.id, quantity})),
    });
    onSending(false);
    if (!receipt) return;
    const orderNumber = receipt.reference;

    const newOrder: OrderSubmission = {
      orderNumber,
      customerName: customer.name.trim(),
      customerEmail: customer.email.trim() || undefined,
      customerPhone: customer.phone.trim(),
      eventDate,
      deliveryType,
      deliveryAddress: deliveryType === 'delivery' ? customer.address.trim() : 'Retrait à l’Atelier EK Traiteur (Bordeaux)',
      notes,
      event,
      items: [...cartItems],
      totalPieces,
      totalPrice,
      submittedAt: new Date().toLocaleString('fr-FR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    setCustomer(EMPTY_CUSTOMER);
    setNotes('');
    setEventDate('');
    onOrderConfirmed(newOrder);
  };

  return (
    <Page
      open={isOpen}
      onClose={() => { if (!pending) onClose(); }}
      label="Finaliser ma commande"
      topLabel={event ? 'Les derniers détails · 03 / 03' : 'Les derniers détails'}
      step={event ? 3 : undefined}
      zIndex={50}
      footer={
        <div className="flex flex-col gap-3">
          {error && (
            <motion.p
              role="alert"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-xs text-[#9B3B2E]"
            >
              {error}
            </motion.p>
          )}
          <button type="submit" form="checkout-form" disabled={pending} className="btn-primary w-full">
            {pending ? 'Envoi en cours…' : onlyQuote ? 'Demander un devis' : 'Envoyer ma commande'}
          </button>
          <p className="text-xs text-muted text-center">
            Ena utilisera vos coordonnées pour vous confirmer les disponibilités et le tarif.
          </p>
        </div>
      }
    >
      <form id="checkout-form" inert={pending} onSubmit={handleSubmit} className="px-6 pt-4 pb-6 flex flex-col gap-7" noValidate={false}>
        <motion.div {...stagger(0)} className="flex flex-col gap-1">
          <span className="eyebrow mb-3">À nous de préparer la suite</span>
          <h1 className="font-serif font-medium text-[42px] tracking-[-0.03em] leading-[1.05]">{onlyQuote ? 'Votre devis' : 'Votre demande'}</h1>
          <p className="text-[13px] text-muted">
            {event ? `${describeEvent(event)} · ` : ''}
            {onlyQuote ? 'Création sur mesure' : `${totalPieces} pièces · ${formatPrice(totalPrice)}${hasQuote ? ' + devis' : ''}`}
          </p>
        </motion.div>

        <motion.div {...stagger(1)} className="flex flex-col gap-5">
          <div>
            <label htmlFor="checkout-name" className="field-label">Nom complet ou société</label>
            <input id="checkout-name" name="name" type="text" minLength={2} maxLength={100} required autoComplete="name" value={customer.name} onChange={updateCustomer('name')} placeholder="Prénom Nom" className="field" />
          </div>
          <div>
            <label htmlFor="checkout-phone" className="field-label">Téléphone</label>
            <input
              id="checkout-phone"
              name="phone"
              type="tel"
              required
              autoComplete="tel"
              pattern="[0-9+ .\-\(\)]{10,}"
              title="Numéro de téléphone (10 chiffres minimum)"
              value={customer.phone}
              onChange={updateCustomer('phone')}
              placeholder="06 12 34 56 78"
              className="field"
            />
          </div>
          <div>
            <label htmlFor="checkout-email" className="field-label">
              E-mail <span className="text-muted">(facultatif)</span>
            </label>
            <input id="checkout-email" type="email" maxLength={254} autoComplete="email" value={customer.email} onChange={updateCustomer('email')} placeholder="vous@exemple.fr" className="field" />
          </div>
        </motion.div>

        <motion.div {...stagger(2)} className="flex flex-col gap-5">
          <h2 className="eyebrow">Votre réception</h2>
          <div>
            <label htmlFor="checkout-date" className="field-label">Date de l'événement</label>
            <input id="checkout-date" type="date" required min={minDate} value={eventDate} onChange={(e) => setEventDate(e.target.value)} className="field" />
            {closedCateringDates.includes(eventDate)
              ? <p role="alert" className="text-[12px] text-red-800 mt-1.5">{closedCateringMessage}</p>
              : <p className="text-[11px] text-muted mt-1.5">Au minimum {MIN_LEAD_DAYS} jours avant l'événement. Fermé le 24 décembre.</p>}
          </div>

          <div role="radiogroup" aria-label="Service souhaité" className="grid grid-cols-2 gap-2">
            {([
              ['delivery', 'Livraison', 'Bordeaux Métropole'],
              ['pickup', 'Retrait', "À l'atelier"],
            ] as const).map(([value, label, hint]) => {
              const active = deliveryType === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setDeliveryType(value)}
                  className={`relative h-16 rounded-[2px] border flex flex-col items-center justify-center gap-0.5 transition-colors duration-300 ${
                    active ? 'border-sage text-ivory' : 'border-line-strong hover:border-sage'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="delivery-highlight"
                      className="absolute inset-0 bg-sage rounded-[1px]"
                      transition={{ type: 'spring', stiffness: 400, damping: 34 }}
                    />
                  )}
                  <span className="relative font-serif text-[19px] leading-none">{label}</span>
                  <span className={`relative text-[11px] ${active ? 'text-ivory/75' : 'text-muted'}`}>{hint}</span>
                </button>
              );
            })}
          </div>

          <motion.div
            initial={false}
            animate={{ height: deliveryType === 'delivery' ? 'auto' : 0, opacity: deliveryType === 'delivery' ? 1 : 0 }}
            transition={{ duration: 0.4, ease: EASE_OUT }}
            className="overflow-hidden"
          >
            <label htmlFor="checkout-address" className="field-label">Adresse de livraison</label>
            <input
              id="checkout-address" minLength={6} maxLength={250}
              type="text"
              required={deliveryType === 'delivery'}
              disabled={deliveryType !== 'delivery'}
              autoComplete="street-address"
              value={customer.address}
              onChange={updateCustomer('address')}
              placeholder="N°, rue, code postal, ville"
              className="field"
            />
          </motion.div>

          <div>
            <label htmlFor="checkout-notes" className="field-label">Précisions (horaires, organisation…)</label>
            <textarea
              id="checkout-notes" maxLength={800}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              placeholder="Ex : cocktail prévu à 19h30, un plateau végétarien à part."
              className="field resize-none"
            />
          </div>
        </motion.div>
      </form>
    </Page>
  );
};
