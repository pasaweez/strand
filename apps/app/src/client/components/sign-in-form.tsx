import { useState } from "react";
import { useSearchParams } from "react-router";
import { cn } from "cn";
import { config } from "../config.ts";
import type { SignInError } from "../../worker/auth.ts";
import { useI18n } from "../i18n.tsx";
import { TurnstileWidget } from "../turnstile.tsx";
import { GoogleButton } from "@/components/google-button";
import { Alert } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup } from "@/components/ui/field";

/**
 * shadcn's login-03 form, with Google as the only way in: the Turnstile check,
 * then a plain form POST to the Worker, which sends the browser on to Google.
 * `next` rides along; the Worker checks it.
 */
export function SignInForm({ className, ...props }: React.ComponentProps<"div">) {
  const { t, language } = useI18n();
  const [params] = useSearchParams();
  const [token, setToken] = useState<string | null>(null);
  const [checkFailed, setCheckFailed] = useState(false);
  const error = params.get("error");
  const errorMessage = error && error in t.auth.errors ? t.auth.errors[error as SignInError] : null;

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader className="text-center">
          <CardTitle asChild className="text-xl">
            <h1>{t.auth.title}</h1>
          </CardTitle>
          <CardDescription>{t.auth.description}</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            {errorMessage && <Alert variant="destructive">{errorMessage}</Alert>}
            <form method="post" action="/auth/google">
              <FieldGroup>
                <TurnstileWidget
                  siteKey={config.turnstileSiteKey}
                  language={language}
                  onToken={(next) => {
                    setToken(next);
                    if (next) setCheckFailed(false);
                  }}
                  onError={() => setCheckFailed(true)}
                />
                <input type="hidden" name="cf-turnstile-response" value={token ?? ""} />
                <input type="hidden" name="next" value={params.get("next") ?? "/"} />
                <Field>
                  <GoogleButton label={t.auth.google} disabled={!token} />
                  {checkFailed ? (
                    <Alert variant="destructive">{t.auth.checkFailed}</Alert>
                  ) : (
                    !token && (
                      <FieldDescription className="text-center">
                        {t.auth.waiting}
                      </FieldDescription>
                    )
                  )}
                </Field>
              </FieldGroup>
            </form>
            <FieldDescription className="text-center">
              {t.auth.intro}
            </FieldDescription>
          </FieldGroup>
        </CardContent>
      </Card>
      <FieldDescription className="px-6 text-center">
        {t.auth.agree.before}
        <a href={`${config.siteUrl}/terms/`}>{t.auth.agree.terms}</a>
        {t.auth.agree.and}
        <a href={`${config.siteUrl}/privacy/`}>{t.auth.agree.privacy}</a>
        {t.auth.agree.after}
      </FieldDescription>
    </div>
  );
}
