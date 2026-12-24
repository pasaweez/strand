import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { client, linkAddress, type LinkView } from "../api.ts";
import { CopyButton } from "../copy-button.tsx";
import { useI18n, type Language } from "../i18n.tsx";
import { Link2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

type ListState =
  | { status: "loading" }
  | { status: "failed" }
  | { status: "ready"; links: LinkView[]; nextCursor: string | null; loadingMore: boolean };

/** The Link list, newest first. A Workspace with no Links sees the first-link guide. */
export function LinksPage() {
  const { t } = useI18n();
  const [state, setState] = useState<ListState>({ status: "loading" });

  const loadFirst = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const response = await client.api.links.$get({ query: {} });
      if (!response.ok) return setState({ status: "failed" });
      setState({ status: "ready", ...(await response.json()), loadingMore: false });
    } catch {
      setState({ status: "failed" });
    }
  }, []);

  useEffect(() => {
    void loadFirst();
  }, [loadFirst]);

  async function loadMore(cursor: string) {
    setState((current) => (current.status === "ready" ? { ...current, loadingMore: true } : current));
    try {
      const response = await client.api.links.$get({ query: { cursor } });
      if (!response.ok) throw new Error(`GET /api/links returned ${response.status}`);
      const page = await response.json();
      setState((current) =>
        current.status === "ready"
          ? { status: "ready", links: [...current.links, ...page.links], nextCursor: page.nextCursor, loadingMore: false }
          : current,
      );
    } catch {
      // The button stays, so the owner can try again.
      setState((current) => (current.status === "ready" ? { ...current, loadingMore: false } : current));
    }
  }

  return (
    <>
      {/* The page's action, at the right as dashboard-01's "Add Section" is. */}
      <div className="flex items-center justify-end">
        <Button asChild variant="brand">
          <Link to="/new">{t.links.create}</Link>
        </Button>
      </div>
      {state.status === "loading" && (
        <p className="m-0 text-muted-foreground" role="status">
          {t.loading}
        </p>
      )}
      {state.status === "failed" && (
        <div className="flex flex-col items-start gap-4" role="alert">
          <p className="m-0 text-destructive">{t.links.loadFailed}</p>
          <Button type="button" onClick={() => void loadFirst()}>
            {t.loadFailed.retry}
          </Button>
        </div>
      )}
      {state.status === "ready" &&
        (state.links.length === 0 ? (
          <FirstLinkGuide />
        ) : (
          <>
            <LinkTable links={state.links} />
            {state.nextCursor && (
              <div className="flex items-center">
                <Button
                  type="button"
                  variant="outline"
                  disabled={state.loadingMore}
                  onClick={() => void loadMore(state.nextCursor!)}
                >
                  {t.links.showMore}
                </Button>
              </div>
            )}
          </>
        ))}
    </>
  );
}

/** dashboard-01's data table, without the parts Strand doesn't have (tabs, drag, selection, paging). */
function LinkTable({ links }: { links: LinkView[] }) {
  const { t, language } = useI18n();
  const columns = t.links.columns;
  return (
    <div className="overflow-hidden rounded-lg border">
      <Table aria-label={t.links.list}>
        <TableHeader className="sticky top-0 z-10 bg-muted">
          <TableRow>
            <TableHead>{columns.link}</TableHead>
            <TableHead>{columns.destination}</TableHead>
            <TableHead>{columns.created}</TableHead>
            <TableHead>
              <span className="sr-only">{columns.copy}</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {links.map((link) => (
            <TableRow key={link.id}>
              <TableCell className="font-mono">{linkAddress(link)}</TableCell>
              <TableCell className="max-w-64 truncate text-muted-foreground">{link.destination}</TableCell>
              <TableCell className="text-muted-foreground">{formatDate(link.createdAt, language)}</TableCell>
              <TableCell className="text-right">
                <CopyButton text={link.url} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

/** The first-link guide, on shadcn's empty component. */
function FirstLinkGuide() {
  const { t } = useI18n();
  const guide = t.links.guide;
  return (
    <section aria-labelledby="first-link-guide">
      <Empty className="border">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Link2Icon />
          </EmptyMedia>
          <EmptyTitle>
            <h2 id="first-link-guide">{guide.title}</h2>
          </EmptyTitle>
          <EmptyDescription>{guide.intro}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <ol className="flex list-inside list-decimal flex-col gap-2">
            {guide.steps.map((step) => (
              <li key={step.title}>
                <span className="font-medium">{step.title}</span>
                <span className="block text-muted-foreground">{step.body}</span>
              </li>
            ))}
          </ol>
          <Button asChild>
            <Link to="/new">{guide.cta}</Link>
          </Button>
        </EmptyContent>
      </Empty>
    </section>
  );
}

/** Days are Bangkok days for every Workspace at launch. */
function formatDate(epochMs: number, language: Language): string {
  return new Date(epochMs).toLocaleDateString(language, {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Bangkok",
  });
}
