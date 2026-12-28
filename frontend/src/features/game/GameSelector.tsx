import React from "react";
import { ArrowRight } from "lucide-react";
import { PuzzleArtwork, type PuzzleKind } from "./components/PuzzleArtwork";

// The card swells and fades out; the route switches when it is almost gone and
// the game view then fades in (route-enter). Keep in sync with interface.css.
const LAUNCH_SWITCH_MS = 300;

export function GameSelector({
  hexawordCompleted, hexahackCompleted, hexaskyCompleted, hexaflowCompleted,
  hexaflowAvailable, hexastarCompleted, hexaecoCompleted, hexatrapCompleted, hexatrapAvailable, hexatrapVisible, hexatrapPreview,
  onHexatrap, onHexaword, onHexahack, onHexasky, onHexaflow, onHexastar, onHexaeco
}: {
  hexawordCompleted: boolean;
  hexahackCompleted: boolean;
  hexaskyCompleted: boolean;
  hexaflowCompleted: boolean;
  hexaflowAvailable: boolean;
  hexastarCompleted: boolean;
  hexaecoCompleted: boolean;
  hexatrapCompleted: boolean;
  /** A ready case exists and the player may open it. */
  hexatrapAvailable: boolean;
  /** Public, or previewed by an admin; otherwise the card is hidden. */
  hexatrapVisible: boolean;
  hexatrapPreview: boolean;
  onHexatrap: () => void;
  onHexaword: () => void;
  onHexahack: () => void;
  onHexasky: () => void;
  onHexaflow: () => void;
  onHexastar: () => void;
  onHexaeco: () => void;
}) {
  const selectorRef = React.useRef<HTMLElement | null>(null);
  React.useEffect(() => { selectorRef.current?.scrollTo(0, 0); }, []);

  // Clicking a card swells it while it fades out and the rest of the selector
  // recedes; the game view then fades in. Reduced motion navigates at once.
  const [launching, setLaunching] = React.useState<PuzzleKind | null>(null);
  const launchTimer = React.useRef<number | undefined>(undefined);
  React.useEffect(() => () => window.clearTimeout(launchTimer.current), []);
  const launch = (id: PuzzleKind, onPlay: () => void) => {
    if (launching) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      onPlay();
      return;
    }
    setLaunching(id);
    launchTimer.current = window.setTimeout(onPlay, LAUNCH_SWITCH_MS);
  };

  const games: { id: PuzzleKind; name: string; description: string; completed: boolean; available: boolean; unavailableLabel?: string; onPlay: () => void }[] = [
    { id: "word", name: "Hexaword", description: "Trova la parola di sei lettere.", completed: hexawordCompleted, available: true, onPlay: onHexaword },
    { id: "hack", name: "Hexahack", description: "Scopri il codice di sei cifre.", completed: hexahackCompleted, available: true, onPlay: onHexahack },
    { id: "sky", name: "Hexasky", description: "Disponi i grattacieli.", completed: hexaskyCompleted, available: true, onPlay: onHexasky },
    { id: "flow", name: "Hexaflow", description: "Trova le parole del tema.", completed: hexaflowCompleted, available: hexaflowAvailable, onPlay: onHexaflow },
    { id: "star", name: "Hexastar", description: "Trova la parola, sillaba per sillaba.", completed: hexastarCompleted, available: true, onPlay: onHexastar },
    { id: "eco", name: "Hexaeco", description: "Porta due luci al traguardo.", completed: hexaecoCompleted, available: true, onPlay: onHexaeco },
    ...(hexatrapVisible ? [{ id: "trap" as const, name: hexatrapPreview ? "Hexatrap · anteprima" : "Hexatrap", description: "Scopri chi mente.", completed: hexatrapCompleted, available: hexatrapAvailable, unavailableLabel: "Caso in preparazione", onPlay: onHexatrap }] : [])
  ];

  return (
    <section ref={selectorRef} className={`game-selector${launching ? " is-launching" : ""}`} aria-label="Giochi di oggi" tabIndex={-1} id="main-content">
      <div className="game-selector-grid">
        {games.map((game) => (
          <button
            key={game.id}
            className={`puzzle-card puzzle-card--${game.id}${game.completed ? " completed" : ""}${launching === game.id ? " is-launching" : ""}`}
            type="button"
            onClick={() => launch(game.id, game.onPlay)}
            disabled={!game.available}
            aria-label={`${game.name}: ${!game.available ? game.unavailableLabel ?? "non disponibile oggi" : game.completed ? "completato, vedi risultato" : game.description}`}
          >
            <PuzzleArtwork kind={game.id} />
            <span className="puzzle-card-copy">
              <strong>{game.name}</strong>
              <span>{game.available ? game.description : game.unavailableLabel ?? "In arrivo"}</span>
            </span>
            {game.available && game.completed ? <span className="puzzle-card-cta">
              Risultato
              <ArrowRight size={15} strokeWidth={2.5} aria-hidden="true" />
            </span> : null}
          </button>
        ))}
      </div>
      <div className="daily-note"><span>Sviluppato con amore da Vincenzo e Noemi</span></div>
    </section>
  );
}
