import {
  Building2,
  Database,
  HardDrive,
  Languages,
  ListChecks,
  LogOut,
  MapPin,
  UserCog,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import LanguageSwitcher from "@/_components/LanguageSwitcher";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { formatCurrencyKes } from "@/i18n/format";
import { STRUCTURE_LEVELS } from "@/shared/lib/constants";
import { authService } from "@/features/auth/services/auth";
import { useAppStore } from "@/shared/state/appStore";

export default function Settings() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const {
    organization,
    admin,
    structure,
    rules,
    backupPrefs,
    stages,
    language,
    logout,
  } = useAppStore();

  const handleReset = async () => {
    if (confirm(t("settings.signOutConfirm"))) {
      try {
        await authService.logout();
      } finally {
        logout();
        navigate("/login", { replace: true });
      }
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-text-primary">
          {t("settings.title")}
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          {t("settings.subtitle")}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Languages className="h-4 w-4 text-primary" />
            {t("settings.language")}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-text-secondary">
            {t("settings.languageHelp")}
          </p>
          <LanguageSwitcher showLabels />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-primary" />
            {t("settings.organization")}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-text-muted">{t("settings.name")}</p>
            <p className="text-text-primary">{organization?.name ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs text-text-muted">{t("settings.county")}</p>
            <p className="text-text-primary">{organization?.county ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs text-text-muted">{t("settings.subCounty")}</p>
            <p className="text-text-primary">
              {organization?.subCounty ?? "—"}
            </p>
          </div>
          <div>
            <p className="text-xs text-text-muted">{t("settings.phone")}</p>
            <p className="text-text-primary">{organization?.phone ?? "—"}</p>
          </div>
          <div className="sm:col-span-2">
            <p className="text-xs text-text-muted">
              {t("settings.officeLocation")}
            </p>
            <p className="text-text-primary">
              {organization?.officeLocation ?? "—"}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <UserCog className="h-4 w-4 text-primary" />
            {t("settings.administrator")}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
          <div>
            <p className="text-xs text-text-muted">{t("settings.fullName")}</p>
            <p className="text-text-primary">{admin?.fullName ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs text-text-muted">{t("settings.username")}</p>
            <p className="text-text-primary">@{admin?.username ?? "—"}</p>
          </div>
          <div>
            <p className="text-xs text-text-muted">{t("settings.role")}</p>
            <p className="text-text-primary">{admin?.role ?? "—"}</p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-primary" />
            {t("settings.structure")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {STRUCTURE_LEVELS.map((level) => {
            const enabled = structure[level.key as keyof typeof structure];
            return (
              <div
                key={level.key}
                className="flex items-center justify-between text-sm"
              >
                <span className="text-text-secondary">{t(level.labelKey)}</span>
                <span
                  className={
                    enabled
                      ? "rounded-[2px] bg-success/10 px-2 py-0.5 text-xs font-medium text-success"
                      : "rounded-[2px] bg-muted px-2 py-0.5 text-xs font-medium text-text-muted"
                  }
                >
                  {enabled ? t("common.enabled") : t("common.skipped")}
                </span>
              </div>
            );
          })}
          <p className="pt-1 text-xs text-text-muted">
            {t("common.stageCount", { count: stages.length })}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ListChecks className="h-4 w-4 text-primary" />
            {t("settings.disciplinaryRules")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {rules.length === 0 ? (
            <p className="text-sm text-text-muted">{t("settings.noRules")}</p>
          ) : (
            rules.map((rule) => (
              <div
                key={rule.id}
                className="flex items-center justify-between text-sm"
              >
                <span className="text-text-secondary">{rule.name}</span>
                <span className="font-medium text-text-primary">
                  {formatCurrencyKes(rule.amount, language)}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-4 w-4 text-primary" />
            {t("settings.recordsBackup")}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-1 text-sm text-text-secondary">
          <p>
            {t("settings.storage")}:{" "}
            <span className="text-text-primary">
              {t(`setup.storage.options.${backupPrefs.location}.title`)}
            </span>
          </p>
          <p>
            {t("settings.backupReminders")}:{" "}
            <span className="text-text-primary">
              {backupPrefs.remind ? t("common.on") : t("common.off")}
            </span>
          </p>
          <p>
            {t("settings.showStatus")}:{" "}
            <span className="text-text-primary">
              {backupPrefs.showStatus ? t("common.yes") : t("common.no")}
            </span>
          </p>
          <Button asChild variant="outline" size="sm" className="mt-2">
            <Link to="/storage">
              <HardDrive className="mr-2 h-4 w-4" />
              {t("settings.manageDataLocation")}
            </Link>
          </Button>
        </CardContent>
      </Card>

      <Separator />

      <Button variant="destructive" onClick={handleReset}>
        <LogOut className="mr-2 h-4 w-4" />
        {t("common.signOut")}
      </Button>
    </div>
  );
}
