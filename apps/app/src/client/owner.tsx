import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { client, type WorkspaceOwner } from "./api.ts";
import { useI18n } from "./i18n.tsx";
import { Button } from "@/components/ui/button";

type OwnerState =
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "failed" }
  | { status: "ready"; owner: WorkspaceOwner };

const OwnerContext = createContext<WorkspaceOwner | null>(null);

/** The signed-in Workspace owner. Only for pages under `RequireSignIn`. */
export function useWorkspaceOwner(): WorkspaceOwner {
  const owner = useContext(OwnerContext);
  if (!owner) throw new Error("useWorkspaceOwner needs RequireSignIn");
  return owner;
}

/**
 * Loads the signed-in Workspace owner for the pages inside it. A visitor who isn't signed in
 * goes to /auth, which brings them back here afterwards.
 */
export function RequireSignIn() {
  const { t } = useI18n();
  const location = useLocation();
  const [state, setState] = useState<OwnerState>({ status: "loading" });

  const load = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const response = await client.api.me.$get();
      if (response.status === 401) return setState({ status: "signedOut" });
      if (!response.ok) return setState({ status: "failed" });
      setState({ status: "ready", owner: await response.json() });
    } catch {
      setState({ status: "failed" });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  switch (state.status) {
    case "loading":
      return (
        <p className="m-0 min-h-dvh bg-background p-10 text-muted-foreground" role="status">
          {t.loading}
        </p>
      );
    case "signedOut": {
      const here = location.pathname + location.search;
      const next = here === "/" ? "" : `?${new URLSearchParams({ next: here })}`;
      return <Navigate to={`/auth${next}`} replace />;
    }
    case "failed":
      return (
        <div className="flex min-h-dvh flex-col items-start gap-4 bg-background p-10 text-foreground" role="alert">
          <p className="m-0 text-lg text-destructive">{t.loadFailed.title}</p>
          <Button type="button" onClick={() => void load()}>{t.loadFailed.retry}</Button>
        </div>
      );
    case "ready":
      return (
        <OwnerContext.Provider value={state.owner}>
          <Outlet />
        </OwnerContext.Provider>
      );
  }
}
