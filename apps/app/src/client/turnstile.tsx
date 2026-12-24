import { useEffect, useRef } from "react";
import type { Language } from "./i18n.tsx";

// The Turnstile widget, rendered explicitly so React owns its lifetime. Tests
// put a fake `window.turnstile` in place, so the script is never loaded there.

interface TurnstileApi {
  render(
    container: HTMLElement,
    options: {
      sitekey: string;
      language: string;
      theme: "light" | "dark" | "auto";
      callback(token: string): void;
      "expired-callback"(): void;
      "error-callback"(): void;
    },
  ): string | undefined;
  remove(widgetId: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SCRIPT_URL = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
let loading: Promise<TurnstileApi> | undefined;

function loadTurnstile(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("no turnstile")));
    script.onerror = () => {
      loading = undefined;
      reject(new Error("Turnstile script failed to load"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

/**
 * Calls `onToken` with a token once the check passes, and with null when it
 * lapses. Calls `onError` when the widget can't load or run.
 */
export function TurnstileWidget(props: {
  siteKey: string;
  language: Language;
  onToken(token: string | null): void;
  onError(): void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const onToken = useRef(props.onToken);
  onToken.current = props.onToken;
  const onError = useRef(props.onError);
  onError.current = props.onError;

  useEffect(() => {
    let widgetId: string | undefined;
    let removed = false;
    loadTurnstile()
      .then((turnstile) => {
        if (removed || !container.current) return;
        widgetId = turnstile.render(container.current, {
          sitekey: props.siteKey,
          language: props.language,
          // Matches the dark dashboard (ADR 0006).
          theme: "dark",
          callback: (token) => onToken.current(token),
          "expired-callback": () => onToken.current(null),
          "error-callback": () => {
            onToken.current(null);
            onError.current();
          },
        });
      })
      .catch(() => {
        onToken.current(null);
        onError.current();
      });
    return () => {
      removed = true;
      if (widgetId) window.turnstile?.remove(widgetId);
      onToken.current(null);
    };
  }, [props.siteKey, props.language]);

  return <div ref={container} className="min-h-[65px]" />;
}
