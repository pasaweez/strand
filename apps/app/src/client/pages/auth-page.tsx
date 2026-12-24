import { config } from "../config.ts";
import { Logo } from "../logo.tsx";
import { SignInForm } from "@/components/sign-in-form";

/** Sign-in, on shadcn's login-03 block: the logo over one centered card. */
export function AuthPage() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted p-6 text-foreground md:p-10">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <a href={config.siteUrl} className="flex min-h-11 items-center gap-2 self-center text-foreground no-underline">
          <Logo />
        </a>
        <SignInForm />
      </div>
    </main>
  );
}
