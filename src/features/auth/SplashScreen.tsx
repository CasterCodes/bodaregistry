import { Bike, Loader2, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { authService } from "@/features/auth/services/auth";
import { hydrateSession } from "@/features/auth/sessionBootstrap";
import { vaultService } from "@/features/vault/services/vault";
import { APP_VERSION } from "@/shared/lib/constants";
import { normalizeAppError } from "@/shared/services/ipc";
import { useAppStore } from "@/shared/state/appStore";

export default function SplashScreen() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const setSession = useAppStore((s) => s.setSession);
  const setSetupComplete = useAppStore((s) => s.setSetupComplete);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: attempt retriggers bootstrap
  useEffect(() => {
    let cancelled = false;

    const bootstrap = async () => {
      setError(null);
      try {
        const vault = await vaultService.getStatus();
        if (cancelled) return;

        if (vault.state === "locked" && vault.windowsKeyEnabled) {
          try {
            await vaultService.unlock({ useWindows: true });
          } catch {
            navigate("/vault", { replace: true });
            return;
          }
        } else if (vault.state !== "unlocked") {
          navigate("/vault", { replace: true });
          return;
        }

        const status = await authService.getSetupStatus();
        if (cancelled) return;

        setSetupComplete(status.complete);
        if (!status.complete) {
          navigate("/setup", { replace: true });
          return;
        }

        const session = await authService.getCurrentUser();
        if (cancelled) return;

        setSession(session);
        if (session) await hydrateSession(session);
        if (cancelled) return;
        navigate(
          session
            ? session.mustChangePassword
              ? "/change-password"
              : "/dashboard"
            : "/login",
          { replace: true },
        );
      } catch (cause) {
        if (!cancelled) {
          const appError = normalizeAppError(cause);
          setError(
            t(`errors.${appError.code}`, { defaultValue: appError.message }),
          );
        }
      }
    };

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, [attempt, navigate, setSession, setSetupComplete, t]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <div className="flex h-20 w-20 items-center justify-center rounded-[2px] bg-primary">
          <Bike className="h-10 w-10 text-primary-foreground" />
        </div>
        <h1 className="text-2xl font-semibold text-primary">
          {t("common.appName")}
        </h1>
        <p className="text-sm text-text-secondary">{t("common.appTagline")}</p>
        {error ? (
          <div className="mt-2 flex max-w-sm flex-col items-center gap-3 text-center">
            <p className="text-sm text-danger" role="alert">
              {error}
            </p>
            <Button
              variant="outline"
              onClick={() => setAttempt((value) => value + 1)}
            >
              <RefreshCw className="mr-2 h-4 w-4" />
              {t("common.tryAgain")}
            </Button>
          </div>
        ) : (
          <Loader2 className="mt-2 h-5 w-5 animate-spin text-primary" />
        )}
      </div>
      <p className="absolute bottom-6 text-xs text-text-muted">
        {t("common.version", { version: APP_VERSION })}
      </p>
    </div>
  );
}
