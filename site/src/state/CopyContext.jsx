import { createContext, useContext, useEffect, useMemo, useRef, useState } from "react";

const CopyContext = createContext(null);

function fallbackCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
  } catch {
    // best effort
  }
  document.body.removeChild(ta);
}

// Shared across the app (cards, detail pages, getting-started steps all have
// copy buttons; a single Toast at the App root reacts to any of them).
export function CopyProvider({ children }) {
  const [copiedId, setCopiedId] = useState(null);
  const [showToast, setShowToast] = useState(false);
  const copiedTimer = useRef(null);
  const toastTimer = useRef(null);

  useEffect(
    () => () => {
      clearTimeout(copiedTimer.current);
      clearTimeout(toastTimer.current);
    },
    []
  );

  const value = useMemo(
    () => ({
      copiedId,
      showToast,
      copy(text, id) {
        const done = () => {
          setCopiedId(id);
          setShowToast(true);
          clearTimeout(copiedTimer.current);
          clearTimeout(toastTimer.current);
          copiedTimer.current = setTimeout(() => setCopiedId(null), 2000);
          toastTimer.current = setTimeout(() => setShowToast(false), 1800);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(done, () => {
            fallbackCopy(text);
            done();
          });
        } else {
          fallbackCopy(text);
          done();
        }
      },
    }),
    [copiedId, showToast]
  );

  return <CopyContext.Provider value={value}>{children}</CopyContext.Provider>;
}

export function useCopy() {
  const ctx = useContext(CopyContext);
  if (!ctx) throw new Error("useCopy must be used within a CopyProvider");
  return ctx;
}
