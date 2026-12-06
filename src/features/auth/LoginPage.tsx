import { FormEvent, useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/shared/state/appStore";
import { authService } from "@/features/auth/services/auth";
import { associationService } from "@/features/associations/services/associations";
import { settingsService } from "@/features/settings/services/settings";
import { normalizeAppError } from "@/shared/services/ipc";
import { stageService } from "@/features/stages/services/stages";
import { Stage } from "@/types";
import { Bike, Loader2, LockKeyhole, ShieldCheck, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function LoginPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const {
    setSession,
    setAdmin,
    setOrgType,
    setOrganization,
    setStages,
    setCurrentStage,
    setRules,
    setBackupPrefs,
  } = useAppStore();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!username.trim() || !password) {
      setError(t("auth.required"));
      return;
    }

    setSaving(true);
    try {
      const session = await authService.login(username.trim(), password);
      setSession(session);

      const [association, stages, settings] = await Promise.all([
        associationService.getAssociation().catch(() => null),
        stageService.listStages().catch(() => []),
        settingsService.getSettings().catch(() => null),
      ]);

      if (association) {
        setOrgType(association.orgType);
        setOrganization({
          id: association.id,
          name: association.name,
          county: association.county ?? "",
          subCounty: association.subCounty ?? undefined,
          phone: association.phone ?? "",
          officeLocation: association.officeLocation ?? undefined,
          type: association.orgType,
          createdAt: association.createdAt,
        });
      } else {
        setOrganization({
          id: session.association.id,
          name: session.association.name,
          county: "",
          phone: "",
          type: "new",
          createdAt: new Date().toISOString(),
        });
      }

      const localStages: Stage[] = stages.map((stage) => ({
        id: stage.id,
        name: stage.name,
        centerId: stage.associationId,
        riderCount: 0,
        createdAt: stage.createdAt,
        updatedAt: stage.updatedAt,
      }));
      setStages(localStages);
      setCurrentStage(localStages[0] ?? null);

      if (settings) {
        setRules(settings.rules);
        setBackupPrefs(settings.backupPrefs);
      }

      setAdmin({
        id: session.user.id,
        fullName: session.user.displayName,
        username: session.user.username,
        role: t("common.systemAdministrator"),
        createdAt: new Date().toISOString(),
      });

      navigate("/dashboard", { replace: true });
    } catch (cause) {
      const appError = normalizeAppError(cause);
      setError(t(`errors.${appError.code}`, { defaultValue: appError.message }));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-[2px] bg-primary">
            <Bike className="h-8 w-8 text-primary-foreground" />
          </div>
          <h1 className="text-2xl font-semibold text-primary">
            {t("common.appName")}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {t("common.appTagline")}
          </p>
        </div>

        <form
          onSubmit={submit}
          className="space-y-4 rounded-[2px] border border-border bg-surface p-6"
        >
          <div>
            <h2 className="text-lg font-semibold text-text-primary">
              {t("common.signIn")}
            </h2>
            <p className="mt-1 text-xs text-text-muted">
              {t("auth.signInSubtitle")}
            </p>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="username">{t("auth.username")}</Label>
            <div className="relative">
              <User className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <Input
                id="username"
                autoComplete="username"
                autoFocus
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                className="pl-8"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">{t("auth.password")}</Label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="pl-8"
              />
            </div>
          </div>

          {error && (
            <p
              className="rounded-[2px] bg-danger/10 px-3 py-2 text-sm text-danger"
              role="alert"
            >
              {error}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t("common.signIn")}
          </Button>

          <p className="flex items-center justify-center gap-2 text-xs text-text-muted">
            <ShieldCheck className="h-3.5 w-3.5" />
            {t("auth.localNote")}
          </p>
        </form>
      </div>
    </div>
  );
}
