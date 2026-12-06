import {
  Bike,
  KeyRound,
  Loader2,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { Navigate, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authService } from "@/features/auth/services/auth";
import { hydrateSession } from "@/features/auth/sessionBootstrap";
import { normalizeAppError } from "@/shared/services/ipc";
import { useAppStore } from "@/shared/state/appStore";

export default function ChangePasswordPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const session = useAppStore((state) => state.session);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!session) return <Navigate to="/login" replace />;
  if (!session.mustChangePassword) return <Navigate to="/dashboard" replace />;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (newPassword.length < 8) {
      setError(t("auth.changePassword.weak"));
      return;
    }
    if (newPassword !== confirmPassword) {
      setError(t("auth.changePassword.mismatch"));
      return;
    }

    setSaving(true);
    try {
      const updated = await authService.changePassword(
        currentPassword,
        newPassword,
      );
      await hydrateSession(updated);
      navigate("/dashboard", { replace: true });
    } catch (cause) {
      const appError = normalizeAppError(cause);
      setError(
        t(`errors.${appError.code}`, { defaultValue: appError.message }),
      );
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
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[2px] bg-primary/10 text-primary">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-text-primary">
                {t("auth.changePassword.title")}
              </h2>
              <p className="mt-1 text-xs text-text-muted">
                {t("auth.changePassword.subtitle")}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="current-password">
              {t("auth.changePassword.currentPassword")}
            </Label>
            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <Input
                id="current-password"
                type="password"
                autoComplete="current-password"
                autoFocus
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                className="pl-8"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="new-password">
              {t("auth.changePassword.newPassword")}
            </Label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <Input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                className="pl-8"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="confirm-password">
              {t("auth.changePassword.confirmPassword")}
            </Label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <Input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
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
            {t("auth.changePassword.action")}
          </Button>

          <p className="flex items-center justify-center gap-2 text-xs text-text-muted">
            <ShieldCheck className="h-3.5 w-3.5" />
            {t("auth.changePassword.note")}
          </p>
        </form>
      </div>
    </div>
  );
}
