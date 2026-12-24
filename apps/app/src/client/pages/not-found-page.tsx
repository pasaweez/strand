import { Link } from "react-router";
import { useI18n } from "../i18n.tsx";
import { Logo } from "../logo.tsx";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

/** Any address outside the app: the logo (a link home), the page's name, and the way back. shadcn has no 404 block, so it is the empty component on the page. */
export function NotFoundPage() {
  const { t } = useI18n();
  return (
    <main className="flex min-h-svh bg-background p-6 text-foreground md:p-10">
      <Empty>
        <EmptyHeader>
          <EmptyMedia>
            <Link to="/" className="flex min-h-11 items-center text-foreground no-underline">
              <Logo />
            </Link>
          </EmptyMedia>
          <EmptyTitle>
            <h1>{t.notFound.title}</h1>
          </EmptyTitle>
          <EmptyDescription>{t.notFound.description}</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild>
            <Link to="/">{t.notFound.back}</Link>
          </Button>
        </EmptyContent>
      </Empty>
    </main>
  );
}
