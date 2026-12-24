import type { CreateLinkError } from "@strand/core/links";
import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router";
import { client, linkAddress, type LinkView } from "../api.ts";
import { CopyButton } from "../copy-button.tsx";
import { useI18n, type Language, type Messages } from "../i18n.tsx";
import { useWorkspaceOwner } from "../owner.tsx";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldTitle } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type CreateState =
  | { status: "editing" }
  | { status: "creating" }
  | { status: "created"; link: LinkView }
  | { status: "failed"; error: CreateLinkError | null };

/**
 * Create Link: a destination and an optional back-half on the Short domain.
 * `?url=` (from the landing page's shorten box) fills in the destination;
 * nothing is created until the owner confirms. A new `url` starts a new form.
 */
export function CreateLinkPage() {
  const [params] = useSearchParams();
  const requestedUrl = params.get("url");
  return <CreateLinkForm key={requestedUrl} initialDestination={prefilledDestination(requestedUrl)} />;
}

function CreateLinkForm({ initialDestination }: { initialDestination: string }) {
  const { language, t } = useI18n();
  const { shortDomain } = useWorkspaceOwner();
  const [destination, setDestination] = useState(initialDestination);
  const [slug, setSlug] = useState("");
  const [state, setState] = useState<CreateState>({ status: "editing" });

  async function create(event: FormEvent) {
    event.preventDefault();
    setState({ status: "creating" });
    try {
      const response = await client.api.links.$post({
        json: slug ? { destination, slug } : { destination },
      });
      if (response.status === 201) {
        const { link } = await response.json();
        return setState({ status: "created", link });
      }
      // Any refusal: the create codes, or a generic one such as a lost session.
      const body = (await response.json().catch(() => null)) as { error?: CreateLinkError } | null;
      setState({ status: "failed", error: body?.error ?? null });
    } catch {
      setState({ status: "failed", error: null });
    }
  }

  // A change after a result starts a new Link.
  function edit(set: (value: string) => void) {
    return (value: string) => {
      set(value);
      setState({ status: "editing" });
    };
  }

  const text = t.createLink;
  return (
    <>
      {state.status === "created" && (
        <Alert role="status" className="gap-4">
          <p className="m-0">
            <strong className="bg-highlight px-2 font-mono font-normal break-all text-highlight-foreground box-decoration-clone">
              {linkAddress(state.link)}
            </strong>
            {text.isLive}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <CopyButton text={state.link.url} />
            <Button asChild variant="link">
              <Link to="/">{text.back}</Link>
            </Button>
          </div>
        </Alert>
      )}
      {state.status === "failed" && <Alert variant="destructive">{refusalMessage(text.errors, state.error, language)}</Alert>}
      <Card>
        <CardContent>
          <form onSubmit={(event) => void create(event)} noValidate>
            <FieldGroup>
              <Field>
                <FieldLabel htmlFor="destination">{text.destination}</FieldLabel>
                <Input
                  id="destination"
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  placeholder="https://"
                  value={destination}
                  onChange={(event) => edit(setDestination)(event.target.value)}
                  aria-describedby="destination-hint"
                />
                <FieldDescription id="destination-hint">{text.destinationHint}</FieldDescription>
              </Field>
              {/* One Short domain for now, so no choice to offer; a Select comes with Custom domains. */}
              <Field>
                <FieldTitle>{text.domain}</FieldTitle>
                <p className="font-mono">{shortDomain}</p>
              </Field>
              <Field>
                <FieldLabel htmlFor="slug">{text.slug}</FieldLabel>
                <Input
                  id="slug"
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  maxLength={50}
                  value={slug}
                  onChange={(event) => edit(setSlug)(event.target.value)}
                  aria-describedby="slug-hint"
                  className="font-mono"
                />
                <FieldDescription id="slug-hint">{text.slugHint}</FieldDescription>
              </Field>
              <Field orientation="horizontal">
                <Button type="submit" variant="brand" disabled={state.status === "creating"}>
                  {state.status === "creating" ? text.creating : text.submit}
                </Button>
                <Button asChild variant="outline">
                  <Link to="/">{text.cancel}</Link>
                </Button>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </>
  );
}

/**
 * The destination to start from. A value without a scheme (`khaohom.example/menu`,
 * as people type it into the shorten box) gets `https://`; `host:8080` counts
 * as no scheme. Anything else is kept as it is, however long, so the server's
 * check gives the normal message instead of a silently changed destination.
 */
function prefilledDestination(url: string | null): string {
  const value = url?.trim() ?? "";
  if (!value || /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(value)) return value;
  return `https://${value}`;
}

/**
 * The message for a refused create. The response is only as trustworthy as
 * the network, so an unknown code or reason gets the generic message.
 */
function refusalMessage(
  errors: Messages["createLink"]["errors"],
  error: CreateLinkError | null,
  language: Language,
): string {
  switch (error?.code) {
    case "workspace_suspended":
    case "invalid_destination":
    case "slug_taken":
    case "check_unavailable":
      return errors[error.code];
    case "slug_invalid":
      return errors.slug_invalid[error.reason] ?? errors.generic;
    case "destination_blocked":
      return errors.destination_blocked[error.reason] ?? errors.generic;
    case "rate_limited":
      return Number.isFinite(error.retryAt)
        ? errors.rate_limited(formatRetryAt(error.retryAt, language))
        : errors.generic;
    default:
      return errors.generic;
  }
}

/** A time in the browser's own time zone, with the date too when it isn't today. */
function formatRetryAt(epochMs: number, language: Language): string {
  const at = new Date(epochMs);
  const today = at.toDateString() === new Date().toDateString();
  return at.toLocaleString(language, {
    ...(today ? {} : { day: "numeric", month: "short" }),
    hour: "numeric",
    minute: "2-digit",
  });
}
