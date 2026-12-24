import { createContext, useContext, useEffect, type ReactNode } from "react";
import type { CreateLinkError } from "@strand/core/links";
import type { BlockReason } from "@strand/core/safety";
import type { Plan } from "@strand/core/plans";
import type { SignInError } from "../worker/auth.ts";

export type Language = "en";

type SlugInvalidReason = Extract<CreateLinkError, { code: "slug_invalid" }>["reason"];

const en = {
  loading: "Loading…",
  auth: {
    title: "Sign in to Strand",
    description: "Your links stay yours.",
    intro: "New here? Signing in creates your free Workspace. No card needed.",
    google: "Continue with Google",
    waiting: "Finish the quick check above to continue.",
    checkFailed: "The quick check couldn't load. Reload the page to try again.",
    errors: {
      bot_check: "The quick check didn't go through. Please try again.",
      cancelled: "Google sign-in was cancelled.",
      expired: "Sign-in took too long or was interrupted. Please try again.",
      google: "Google sign-in didn't finish. Please try again.",
    } satisfies Record<SignInError, string>,
    agree: {
      before: "By continuing you agree to the ",
      terms: "Terms",
      and: " and ",
      privacy: "Privacy Policy",
      after: ". We never post to your Google account.",
    },
  },
  shell: {
    nav: "App",
    skip: "Skip to content",
    toggle: "Show or hide the menu",
    suspended:
      "This Workspace is suspended. You can still see your links, but you can't create new ones.",
    links: "Links",
    profile: "Profile",
    plans: {
      free: "Free plan",
      starter: "Starter plan",
      pro: "Pro plan",
      agency: "Agency plan",
    } satisfies Record<Plan, string>,
  },
  links: {
    title: "Links",
    create: "Create link",
    guide: {
      title: "Make your first link",
      intro: "It takes under a minute. Here's how to start:",
      steps: [
        { title: "Create a link", body: "Paste a long web address and get a short link to share." },
        { title: "Copy it", body: "Use the Copy button next to the link." },
        { title: "Share it", body: "Anyone who opens it goes straight to your page." },
      ],
      cta: "Create your first link",
    },
    list: "Your links",
    columns: {
      link: "Link",
      destination: "Destination",
      created: "Created",
      copy: "Copy",
    },
    showMore: "Show more",
    loadFailed: "We couldn't load your links.",
  },
  copy: {
    copy: "Copy",
    copied: "Copied",
  },
  createLink: {
    title: "Create link",
    destination: "Destination URL",
    destinationHint: "The page people land on. Start with http:// or https://.",
    domain: "Domain",
    slug: "Back-half (optional)",
    slugHint: "Leave it empty for a random one. Letters, numbers, - and _.",
    submit: "Create link",
    creating: "Creating…",
    cancel: "Cancel",
    // Follows the new Link, which is shown in the highlight.
    isLive: " is live.",
    back: "Back to links",
    errors: {
      workspace_suspended: "This Workspace is suspended, so it can't create links.",
      invalid_destination:
        "Enter a full web address that starts with http:// or https://. It can't be another Strand link.",
      slug_invalid: {
        format: "Use 1 to 50 letters, numbers, hyphens (-) or underscores (_).",
        reserved: "That back-half is reserved. Please choose another.",
      } satisfies Record<SlugInvalidReason, string>,
      slug_taken: "That back-half is already taken. Please choose another.",
      destination_blocked: {
        blocklist: "This destination is blocked on Strand, so it can't be shortened.",
        malware: "This page is known to spread malware, so it can't be shortened.",
        social_engineering: "This page is known for phishing or scams, so it can't be shortened.",
        unwanted_software: "This page is known to offer harmful software, so it can't be shortened.",
      } satisfies Record<BlockReason, string>,
      check_unavailable:
        "We couldn't check this destination for safety just now. Please try again in a moment.",
      // `time` is when creating reopens, in the browser's time zone.
      rate_limited: (time: string) =>
        `You've created a lot of links in a short time. Please slow down and try again at ${time}.`,
      generic: "Something went wrong. Please try again.",
    } satisfies Record<CreateLinkError["code"] | "generic", unknown>,
  },
  profile: {
    title: "Profile",
    signedInWith: "You sign in with this Google account.",
    signOut: "Sign out",
    signOutFailed: "Couldn't sign out. Please try again.",
  },
  loadFailed: {
    title: "We couldn't load your Workspace.",
    retry: "Try again",
  },
  notFound: {
    title: "Page not found",
    description: "This address isn't part of the app.",
    back: "Go to your links",
  },
};

export type Messages = typeof en;

/** Every word the dashboard shows or announces, per language (only English for now). */
export const MESSAGES: Record<Language, Messages> = { en };

// English only for now (ADR 0007). Thai can come back as a second catalog and a
// way to choose it; every word already comes from MESSAGES.
const LANGUAGE: Language = "en";

interface I18n {
  language: Language;
  t: Messages;
}

const I18nContext = createContext<I18n | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.documentElement.lang = LANGUAGE;
  }, []);

  return <I18nContext.Provider value={{ language: LANGUAGE, t: MESSAGES[LANGUAGE] }}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const i18n = useContext(I18nContext);
  if (!i18n) throw new Error("useI18n needs a LanguageProvider");
  return i18n;
}
