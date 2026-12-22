"use client";
import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

/** Un seul fil. L'étoile propose un texte, que le client peut modifier, ignorer ou envoyer lui-même. */
type Suggestion = { projectId: string; text: string };
const AgentUi = createContext(false);
const AgentPanel = createContext({
  open: false,
  setOpen: (_value: boolean) => {},
  suggestion: null as Suggestion | null,
  offer: (_draft: Suggestion | null) => {},
  /** Une demande déjà validée ailleurs (barre « Demande à SINA… ») : la conversation s'ouvre et l'envoie. */
  demande: null as Suggestion | null,
  demander: (_demande: Suggestion | null) => {},
});
export function AgentUiProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [demande, setDemande] = useState<Suggestion | null>(null);
  const offer = useCallback((draft: Suggestion | null) => {
    setSuggestion(draft);
    if (draft) setOpen(true);
  }, []);
  const demander = useCallback((d: Suggestion | null) => {
    setDemande(d);
    if (d) setOpen(true);
  }, []);
  return (
    <AgentUi.Provider value={enabled}>
      <AgentPanel.Provider value={{ open: enabled && open, setOpen, suggestion, offer, demande, demander }}>{children}</AgentPanel.Provider>
    </AgentUi.Provider>
  );
}
export const useAgentUi = () => useContext(AgentUi);
export const useAgentPanel = () => useContext(AgentPanel);
