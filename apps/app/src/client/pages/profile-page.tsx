import { useState } from "react";
import { useNavigate } from "react-router";
import { useWorkspaceOwner } from "../owner.tsx";
import { client } from "../api.ts";
import { useI18n } from "../i18n.tsx";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

/** Who is signed in, and sign-out. Name and email come from Google. */
export function ProfilePage() {
  const { t } = useI18n();
  const { user } = useWorkspaceOwner();
  const navigate = useNavigate();
  const [failed, setFailed] = useState(false);

  async function signOut() {
    setFailed(false);
    try {
      const response = await client.auth["sign-out"].$post();
      if (!response.ok) return setFailed(true);
      navigate("/auth", { replace: true });
    } catch {
      setFailed(true);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle asChild>
          <h2>{user.name}</h2>
        </CardTitle>
        <CardDescription className="break-all">{user.email}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col items-start gap-4">
        <p className="text-sm text-muted-foreground">{t.profile.signedInWith}</p>
        {failed && <Alert variant="destructive">{t.profile.signOutFailed}</Alert>}
        <Button type="button" variant="outline" onClick={() => void signOut()}>
          {t.profile.signOut}
        </Button>
      </CardContent>
    </Card>
  );
}
