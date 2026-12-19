import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import "@fontsource/pinyon-script/latin-400.css";
import "@fontsource/caveat/latin-500.css";
import "@fontsource/caveat/latin-600.css";
import { instagramDM, instagramHandle } from "../reservations";
import { departureNoteMax, departureReasons, type DepartureReason } from "../stats";
import { departure, step } from "../analytics";
import intense from "./assets/depart-intense.png";
import douceur from "./assets/depart-douceur.png";
import ispahan from "./assets/depart-ispahan.png";

// Après une raison, Ena relance avec une petite question (facultative) adaptée.
const follow: Partial<Record<DepartureReason, [question: string, example: string]>> = {
  prix: ["Quel prix vous aurait semblé juste ?", "ex. 30 € la bûche"],
  parfums: ["Quel parfum vous aurait fait craquer ?", "ex. un praliné, un fruit exotique…"],
  date: ["Qu’est-ce qui vous arrangerait ?", "ex. le 23, une livraison à Mérignac…"],
  autre: ["Dites-moi tout :", "Je lis chaque message"],
};

// Cercle tracé à la main, et la coche qui se dessine quand on choisit.
function Mark({ on }: { on: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M12.4 3.1c5 .1 8.6 4 8.5 9-.1 4.9-4 8.8-8.9 8.8-5-.1-8.9-4.2-8.8-9 .1-4.6 3.7-8.2 8.1-8.6" />
      {on && <path className="coche" d="M7.2 12.6l3.3 3.6 7.4-8.6" strokeWidth="2.2" />}
    </svg>
  );
}

/** Pop-in affichée quand on ferme le formulaire sans réserver : pourquoi ? */
export function Depart({ close }: { close: () => void }) {
  const [reason, setReason] = useState<DepartureReason>();
  const [note, setNote] = useState("");
  const [sent, setSent] = useState(false);
  const thanks = useRef<HTMLHeadingElement>(null);
  const question = reason && follow[reason];
  useEffect(() => step("/noel/depart"), []);
  useLayoutEffect(() => {
    if (sent) thanks.current?.focus();
  }, [sent]);

  function send(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!reason) return;
    departure(reason, question ? note : "");
    setSent(true);
  }

  return (
    <div className="carte-depart">
      <div className="bouchees" aria-hidden="true">
        <span><img src={intense} alt="" width="220" height="216" /></span>
        <span><img src={douceur} alt="" width="220" height="204" /></span>
        <span><img src={ispahan} alt="" width="220" height="203" /></span>
      </div>
      <div className="feston">
        <div className="cadre">
          {sent ? (
            <div className="merci" role="status">
              <h2 id="modal-title" ref={thanks} tabIndex={-1}>Merci&nbsp;!</h2>
              <p className="mot">C’est noté, promis j’en tiens compte pour la prochaine fournée.</p>
              <svg aria-hidden="true" width="120" height="16" viewBox="0 0 120 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                <path d="M3 9c12-6 20 6 32 0s20-6 32 0 20 6 32 0 14-4 18-2" />
              </svg>
              <p className="signature">Ena</p>
              <a className="dm-link" href={instagramDM} target="_blank" rel="noopener noreferrer">
                Une question&nbsp;? Écrivez-moi sur Instagram</a>
              <button type="button" className="sans-reponse" onClick={close}>Retour à la carte</button>
            </div>
          ) : (
            <form onSubmit={send}>
              <h2 id="modal-title">Déjà sur le départ&nbsp;?</h2>
              <p className="mot">Coucou, c’est Ena&nbsp;! Je fais chaque bûche à la main, alors votre avis compte vraiment. Qu’est-ce qui vous a retenu&nbsp;?</p>
              <fieldset className="raisons">
                <legend className="sr">Ce qui vous a retenu</legend>
                {(Object.keys(departureReasons) as DepartureReason[]).map(id => (
                  <label key={id}>
                    <input type="radio" name="depart" checked={reason === id}
                      onChange={() => { setReason(id); setNote(""); }} />
                    <Mark on={reason === id} />
                    <span>{departureReasons[id]}</span>
                  </label>
                ))}
              </fieldset>
              {question && (
                <label className="precision">{question[0]}
                  <textarea rows={2} maxLength={departureNoteMax} placeholder={question[1]}
                    value={note} onChange={e => setNote(e.target.value)} />
                </label>
              )}
              {reason === "plustard" && (
                <p className="aparte">Pas de souci&nbsp;! Je prends les commandes jusqu’au <u>21 décembre au soir</u>.</p>
              )}
              {reason === "instagram" && (
                <p className="aparte">Avec plaisir, écrivez-moi&nbsp;:{" "}
                  <a href={instagramDM} target="_blank" rel="noopener noreferrer">{instagramHandle}</a></p>
              )}
              <button className="envoyer" disabled={!reason}>Envoyer à Ena</button>
              <button type="button" className="sans-reponse" onClick={close}>Partir sans répondre</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
