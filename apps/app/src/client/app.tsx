import { RouterProvider, type createBrowserRouter } from "react-router";
import { LanguageProvider } from "./i18n.tsx";
import { TooltipProvider } from "@/components/ui/tooltip";

export function App({ router }: { router: ReturnType<typeof createBrowserRouter> }) {
  return (
    <LanguageProvider>
      <TooltipProvider>
        <RouterProvider router={router} />
      </TooltipProvider>
    </LanguageProvider>
  );
}
