import type { RouteObject } from "react-router";
import { RequireSignIn } from "./owner.tsx";
import { AppShell, type PageHandle } from "./layout.tsx";
import { AuthPage } from "./pages/auth-page.tsx";
import { CreateLinkPage } from "./pages/create-link-page.tsx";
import { LinksPage } from "./pages/links-page.tsx";
import { NotFoundPage } from "./pages/not-found-page.tsx";
import { ProfilePage } from "./pages/profile-page.tsx";

export const routes: RouteObject[] = [
  { path: "/auth", element: <AuthPage /> },
  {
    element: <RequireSignIn />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <LinksPage />, handle: { title: (t) => t.links.title } satisfies PageHandle },
          { path: "new", element: <CreateLinkPage />, handle: { title: (t) => t.createLink.title } satisfies PageHandle },
          { path: "profile", element: <ProfilePage />, handle: { title: (t) => t.profile.title } satisfies PageHandle },
        ],
      },
    ],
  },
  { path: "*", element: <NotFoundPage /> },
];
