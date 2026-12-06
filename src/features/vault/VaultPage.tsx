import {
  AlertTriangle,
  Bike,
  CheckCircle2,
  Copy,
  Database,
  KeyRound,
  Loader2,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { type FormEvent, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { normalizeAppError } from "@/shared/services/ipc";
import { vaultService } from "@/features/vault/services/vault";
import type { VaultStatus } from "@/types";

type Screen =
  | "loading"
  | "setup"
  | "protect"
  | "unlock"
  | "recovery"
  | "blocked";

export default function VaultPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [status, setStatus] = useState<VaultStatus | null>(null);
  const [screen, setScreen] = useState<Screen>("loading");
  const [method, setMethod] = useState<"password" | "recovery">("password");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [recoveryInput, setRecoveryInput] = useState("");
  const [remember, setRemember] = useState(false);
  const [recoveryKey, setRecoveryKey] = useState<string | null>(null);
  const [savedKey, setSavedKey] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const next = await vaultService.getStatus();
        if (cancelled) return;
        setStatus(next);
        if (next.state === "unlocked") {
          navigate("/", { replace: true });
          return;
        }
        if (next.state === "needsSetup") {
          setScreen("setup");
        } else if (next.state === "plaintext") {
          setScreen("protect");
        } else if (next.state === "locked") {
          setScreen("unlock");
        } else {
          setScreen("blocked");
        }
      } catch (cause) {
        if (!cancelled) {
          const appError = normalizeAppError(cause);
          setError(
            t(`errors.${appError.code}`, { defaultValue: appError.message }),
          );
          setScreen("blocked");
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [navigate, t]);

  const finish = () => navigate("/", { replace: true });

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (screen === "setup" || screen === "protect") {
      if (password.length < 12) {
        setError(t("vault.validation.weakPassword"));
        return;
      }
      if (password !== confirmPassword) {
        setError(t("vault.validation.passwordMismatch"));
        return;
      }
    }

    if (screen === "unlock") {
      if (method === "password" && !password) {
        setError(t("vault.validation.passwordRequired"));
        return;
      }
      if (method === "recovery" && !recoveryInput.trim()) {
        setError(t("vault.validation.recoveryRequired"));
        return;
      }
    }

    setSaving(true);
    try {
      const result =
        screen === "setup"
          ? await vaultService.create(password, remember)
          : screen === "protect"
            ? await vaultService.protectExisting(password, remember)
            : await vaultService.unlock(
                method === "password"
                  ? { password, rememberOnWindows: remember }
                  : { recoveryKey: recoveryInput, rememberOnWindows: remember },
              );

      if (result.warning) {
        const message = t(`errors.${result.warning}`, {
          defaultValue: result.warning,
        });
        setNotice(message);
        toast.warning(message);
      }

      if (result.recoveryKey) {
        setRecoveryKey(result.recoveryKey);
        setSavedKey(false);
        setScreen("recovery");
      } else {
        finish();
      }
    } catch (cause) {
      const appError = normalizeAppError(cause);
      setError(
        t(`errors.${appError.code}`, { defaultValue: appError.message }),
      );
    } finally {
      setSaving(false);
    }
  };

  const unlockWithWindows = async () => {
    setError(null);
    setSaving(true);
    try {
      await vaultService.unlock({ useWindows: true });
      finish();
    } catch (cause) {
      const appError = normalizeAppError(cause);
      setError(
        t(`errors.${appError.code}`, { defaultValue: appError.message }),
      );
    } finally {
      setSaving(false);
    }
  };

  const copyRecoveryKey = async () => {
    if (!recoveryKey) return;
    try {
      await navigator.clipboard.writeText(recoveryKey);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  const title =
    screen === "setup"
      ? t("vault.setup.title")
      : screen === "protect"
        ? t("vault.protect.title")
        : screen === "unlock"
          ? t("vault.unlock.title")
          : screen === "recovery"
            ? t("vault.recovery.title")
            : t("vault.secureDatabase");

  const subtitle =
    screen === "setup"
      ? t("vault.setup.subtitle")
      : screen === "protect"
        ? t("vault.protect.subtitle")
        : screen === "unlock"
          ? t("vault.unlock.subtitle")
          : screen === "recovery"
            ? t("vault.recovery.subtitle")
            : "";

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-6 py-10">
      <div className="w-full max-w-lg">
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

        {screen === "loading" ? (
          <div className="flex justify-center rounded-[2px] border border-border bg-surface p-10">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : screen === "blocked" ? (
          <div className="rounded-[2px] border border-border bg-surface p-6">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
              <div className="space-y-2 text-sm text-text-secondary">
                <h2 className="text-base font-semibold text-text-primary">
                  {t("vault.blocked.title")}
                </h2>
                <p>
                  {t(`vault.blocked.${status?.state ?? "unknown"}`, {
                    defaultValue: t("vault.blocked.unknown"),
                  })}
                </p>
                {status?.databasePath && (
                  <p className="break-all rounded-[2px] bg-background px-2 py-1 font-mono text-xs">
                    {status.databasePath}
                  </p>
                )}
                {error && <p className="text-danger">{error}</p>}
              </div>
            </div>
          </div>
        ) : screen === "recovery" ? (
          <div className="rounded-[2px] border border-border bg-surface p-6">
            <div className="flex items-start gap-3">
              <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-warning" />
              <div className="min-w-0 flex-1 space-y-4">
                <div>
                  <h2 className="text-lg font-semibold text-text-primary">
                    {title}
                  </h2>
                  <p className="mt-1 text-sm text-text-secondary">{subtitle}</p>
                </div>

                {notice && (
                  <p className="rounded-[2px] bg-warning/10 px-3 py-2 text-xs text-text-secondary">
                    {notice}
                  </p>
                )}

                <div className="rounded-[2px] border border-border bg-background p-3">
                  <p className="break-all font-mono text-sm tracking-wide text-text-primary">
                    {recoveryKey}
                  </p>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={copyRecoveryKey}
                >
                  <Copy className="mr-2 h-4 w-4" />
                  {copied
                    ? t("vault.recovery.copied")
                    : t("vault.recovery.copy")}
                </Button>

                <label className="flex cursor-pointer items-start gap-2 text-sm text-text-secondary">
                  <input
                    type="checkbox"
                    checked={savedKey}
                    onChange={(event) => setSavedKey(event.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[var(--primary)]"
                  />
                  {t("vault.recovery.confirm")}
                </label>

                <Button
                  type="button"
                  className="w-full"
                  disabled={!savedKey}
                  onClick={finish}
                >
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  {t("vault.recovery.continue")}
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <form
            onSubmit={submit}
            className="space-y-4 rounded-[2px] border border-border bg-surface p-6"
          >
            <div>
              <h2 className="text-lg font-semibold text-text-primary">
                {title}
              </h2>
              <p className="mt-1 text-xs text-text-muted">{subtitle}</p>
            </div>

            {screen === "protect" && (
              <div className="rounded-[2px] bg-warning/10 px-3 py-2 text-xs text-text-secondary">
                <p className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
                  {t("vault.protect.warning")}
                </p>
              </div>
            )}

            {screen === "unlock" && status?.windowsKeyEnabled && (
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={saving}
                onClick={unlockWithWindows}
              >
                <ShieldCheck className="mr-2 h-4 w-4" />
                {t("vault.unlock.withWindows")}
              </Button>
            )}

            {screen === "unlock" && (
              <div className="grid grid-cols-2 gap-2 rounded-[2px] bg-background p-1">
                <button
                  type="button"
                  onClick={() => setMethod("password")}
                  className={`rounded-[2px] px-3 py-2 text-sm font-medium ${
                    method === "password"
                      ? "bg-surface text-primary shadow-sm"
                      : "text-text-secondary"
                  }`}
                >
                  <LockKeyhole className="mr-1 inline h-3.5 w-3.5" />
                  {t("vault.unlock.passwordTab")}
                </button>
                <button
                  type="button"
                  onClick={() => setMethod("recovery")}
                  className={`rounded-[2px] px-3 py-2 text-sm font-medium ${
                    method === "recovery"
                      ? "bg-surface text-primary shadow-sm"
                      : "text-text-secondary"
                  }`}
                >
                  <KeyRound className="mr-1 inline h-3.5 w-3.5" />
                  {t("vault.unlock.recoveryTab")}
                </button>
              </div>
            )}

            {screen !== "unlock" || method === "password" ? (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="vault-password">
                    {screen === "unlock"
                      ? t("vault.unlock.password")
                      : t("vault.password")}
                  </Label>
                  <div className="relative">
                    <LockKeyhole className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                    <Input
                      id="vault-password"
                      type="password"
                      autoComplete={
                        screen === "unlock"
                          ? "current-password"
                          : "new-password"
                      }
                      autoFocus
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className="pl-8"
                    />
                  </div>
                </div>

                {(screen === "setup" || screen === "protect") && (
                  <>
                    <div className="space-y-1.5">
                      <Label htmlFor="vault-password-confirm">
                        {t("vault.confirmPassword")}
                      </Label>
                      <Input
                        id="vault-password-confirm"
                        type="password"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(event) =>
                          setConfirmPassword(event.target.value)
                        }
                      />
                    </div>
                    <p className="text-xs text-text-muted">
                      {t("vault.passwordHint")}
                    </p>
                  </>
                )}
              </>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="vault-recovery">
                  {t("vault.unlock.recoveryKey")}
                </Label>
                <Input
                  id="vault-recovery"
                  autoFocus
                  value={recoveryInput}
                  onChange={(event) => setRecoveryInput(event.target.value)}
                  placeholder={t("vault.unlock.recoveryPlaceholder")}
                  className="font-mono"
                />
              </div>
            )}

            {status?.windowsKeyAvailable && screen !== "unlock" && (
              <label className="flex cursor-pointer items-start gap-2 text-sm text-text-secondary">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(event) => setRemember(event.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[var(--primary)]"
                />
                {t("vault.rememberWindows")}
              </label>
            )}

            {screen === "unlock" &&
              status?.windowsKeyAvailable &&
              !status.windowsKeyEnabled && (
                <label className="flex cursor-pointer items-start gap-2 text-sm text-text-secondary">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={(event) => setRemember(event.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[var(--primary)]"
                  />
                  {t("vault.rememberWindows")}
                </label>
              )}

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
              {screen === "setup"
                ? t("vault.setup.action")
                : screen === "protect"
                  ? t("vault.protect.action")
                  : t("vault.unlock.action")}
            </Button>

            <p className="flex items-center justify-center gap-2 text-xs text-text-muted">
              <Database className="h-3.5 w-3.5" />
              {t("vault.localNote")}
            </p>
          </form>
        )}
      </div>
    </div>
  );
}
