import { useEffect, useState } from "react";
import { useI18n } from "./i18n.tsx";
import { Button } from "@/components/ui/button";

const COPIED_FOR_MS = 2000;

/** Copies `text` with one tap and says so for a moment. */
export function CopyButton({ text }: { text: string }) {
  const { t } = useI18n();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_FOR_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      // The browser refused (no permission or no secure context); the Link is
      // on screen to copy by hand.
    }
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={() => void copy()}>
      {copied ? t.copy.copied : t.copy.copy}
    </Button>
  );
}
