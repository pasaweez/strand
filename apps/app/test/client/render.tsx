import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter } from "react-router";
import { App } from "../../src/client/app.tsx";
import { routes } from "../../src/client/routes.tsx";

/** Opens the app at `path`, as a browser would. */
export function renderApp(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const user = userEvent.setup();
  const view = render(<App router={router} />);
  /** Where the app is now: path and query. */
  const location = () => router.state.location.pathname + router.state.location.search;
  return { ...view, router, user, location };
}
