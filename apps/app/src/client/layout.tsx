import { useEffect, useRef } from "react";
import { Outlet, useMatches } from "react-router";
import { useI18n, type Messages } from "./i18n.tsx";
import { useWorkspaceOwner } from "./owner.tsx";
import { AppSidebar } from "@/components/app-sidebar";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger, useSidebar } from "@/components/ui/sidebar";

/** What a signed-in route tells the shell: the page's name, for its one h1. */
export interface PageHandle {
  title: (t: Messages) => string;
}

/**
 * The signed-in frame, on shadcn's sidebar-07: the sidebar (a sheet on a
 * phone) and the page beside it, under a header with the sidebar trigger and
 * the page's name.
 */
export function AppShell() {
  const { t } = useI18n();
  const { workspace } = useWorkspaceOwner();
  return (
    <SidebarProvider>
      <Button
        asChild
        variant="outline"
        className="sr-only focus-visible:not-sr-only focus-visible:fixed focus-visible:top-2 focus-visible:left-2 focus-visible:z-50 focus-visible:bg-background"
      >
        <a href="#main" onClick={skipToMain}>
          {t.shell.skip}
        </a>
      </Button>
      <AppSidebar />
      <SidebarInset id="main" tabIndex={-1}>
        <ShellHeader />
        <div className="flex flex-1 flex-col gap-4 p-4 pt-0">
          {workspace.status === "suspended" && (
            <Alert role="status" variant="destructive">
              {t.shell.suspended}
            </Alert>
          )}
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  );
}

/** Moves focus as well as scroll, so the next Tab starts inside the page. */
function skipToMain(event: React.MouseEvent<HTMLAnchorElement>) {
  event.preventDefault();
  document.getElementById("main")?.focus();
}

/** sidebar-07's header, with the page's name where the block has its breadcrumb. */
function ShellHeader() {
  const { t } = useI18n();
  const { open, openMobile, isMobile } = useSidebar();
  const trigger = useRef<HTMLButtonElement>(null);
  const sheetWasOpen = useRef(false);
  // The phone's sheet isn't opened by a Dialog trigger, so bring focus back
  // to the trigger when it closes; otherwise it drops to the page's start.
  useEffect(() => {
    if (sheetWasOpen.current && !openMobile) trigger.current?.focus();
    sheetWasOpen.current = openMobile;
  }, [openMobile]);
  const page = useMatches().at(-1)?.handle as PageHandle | undefined;
  const title = page?.title(t);
  return (
    <header className="flex h-16 shrink-0 items-center gap-2 group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
      <div className="flex items-center gap-2 px-4">
        <SidebarTrigger
          ref={trigger}
          className="-ml-1"
          aria-label={t.shell.toggle}
          aria-expanded={isMobile ? openMobile : open}
        />
        <Separator orientation="vertical" className="mr-2 data-vertical:h-4 data-vertical:self-auto" />
        <h1 className="text-base font-medium">{title}</h1>
      </div>
    </header>
  );
}
