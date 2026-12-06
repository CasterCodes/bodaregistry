import { open } from "@tauri-apps/plugin-dialog";
import { revealItemInDir } from "@tauri-apps/plugin-opener";
import {
  ArrowRightLeft,
  CheckCircle2,
  Clock3,
  Copy,
  Database,
  FolderOpen,
  HardDrive,
  Info,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Table2,
} from "lucide-react";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { errorKey, normalizeAppError } from "@/shared/services/ipc";
import { type StorageInfo, storageService } from "@/features/storage/services/storage";
import { systemService } from "@/shared/services/system";
import { useAppStore } from "@/shared/state/appStore";

function formatBytes(bytes: number, locale: string): string {
  if (bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );
  const value = bytes / 1024 ** index;
  return `${new Intl.NumberFormat(locale, {
    maximumFractionDigits: index === 0 ? 0 : 1,
  }).format(value)} ${units[index]}`;
}

function InfoRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: ReactNode;
  mono?: boolean;
}) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-text-muted">{label}</p>
      <p
        className={
          mono
            ? "break-all font-mono text-xs text-text-primary"
            : "text-sm text-text-primary"
        }
      >
        {value}
      </p>
    </div>
  );
}

export default function Storage() {
  const { t } = useTranslation();
  const language = useAppStore((state) => state.language);
  const locale = language === "sw" ? "sw-KE" : "en-KE";

  const [info, setInfo] = useState<StorageInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [target, setTarget] = useState("");
  const [busy, setBusy] = useState(false);
  const [restarting, setRestarting] = useState(false);

  const describeError = useCallback(
    (error: unknown) => {
      const normalized = normalizeAppError(error);
      return t(errorKey(normalized), { defaultValue: normalized.message });
    },
    [t],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setInfo(await storageService.getInfo());
      setLoadError(null);
    } catch (error) {
      setLoadError(describeError(error));
    } finally {
      setLoading(false);
    }
  }, [describeError]);

  useEffect(() => {
    void load();
  }, [load]);

  const browse = async () => {
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: t("storage.selectFolder"),
      });
      if (typeof selected === "string") {
        setTarget(selected);
      }
    } catch (error) {
      toast.error(describeError(error));
    }
  };

  const copyPath = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(t("storage.pathCopied"));
    } catch {
      toast.error(t("storage.copyFailed"));
    }
  };

  const revealDatabase = async () => {
    if (!info) return;
    try {
      await revealItemInDir(info.databasePath);
    } catch (error) {
      toast.error(describeError(error));
    }
  };

  const switchLocation = async () => {
    const next = target.trim();
    if (!next) {
      toast.error(t("storage.folderRequired"));
      return;
    }
    if (!window.confirm(t("storage.switchConfirm", { path: next }))) {
      return;
    }

    setBusy(true);
    try {
      const result = await storageService.switchLocation(next);
      if (!result.restartRequired) {
        toast.info(t("storage.alreadyCurrent"));
        setTarget("");
        setBusy(false);
        return;
      }

      if (result.backupPath) {
        toast.info(t("storage.backupCreated", { path: result.backupPath }));
      }
      toast.success(t("storage.switchSuccess"));
      setRestarting(true);
      window.setTimeout(() => {
        void systemService.restartApp().catch((error) => {
          toast.error(describeError(error));
          setRestarting(false);
          setBusy(false);
        });
      }, 1200);
    } catch (error) {
      toast.error(describeError(error));
      setBusy(false);
    }
  };

  const disabled = busy || restarting;
  const number = (value: number) => new Intl.NumberFormat(locale).format(value);
  const dateTime = (value: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">
            {t("storage.title")}
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {t("storage.subtitle")}
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => void load()}
          disabled={loading || disabled}
        >
          <RefreshCw
            className={loading ? "mr-2 h-4 w-4 animate-spin" : "mr-2 h-4 w-4"}
          />
          {t("storage.refresh")}
        </Button>
      </div>

      {loadError ? (
        <Alert variant="destructive">
          <ShieldAlert className="h-4 w-4" />
          <AlertTitle>{t("storage.loadError")}</AlertTitle>
          <AlertDescription>{loadError}</AlertDescription>
        </Alert>
      ) : null}

      {loading && !info ? (
        <div className="flex h-48 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : info ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Database className="h-4 w-4 text-primary" />
                {t("storage.database")}
                <Badge className="ml-auto bg-success/10 text-success">
                  <CheckCircle2 className="h-3 w-3" />
                  {info.databaseExists
                    ? t("storage.connected")
                    : t("storage.missing")}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <InfoRow
                label={t("storage.databaseFile")}
                value={info.databasePath}
                mono
              />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <InfoRow
                  label={t("storage.databaseSize")}
                  value={formatBytes(info.databaseSizeBytes, locale)}
                />
                <InfoRow
                  label={t("storage.walSize")}
                  value={formatBytes(info.walSizeBytes, locale)}
                />
                <InfoRow
                  label={t("storage.shmSize")}
                  value={formatBytes(info.shmSizeBytes, locale)}
                />
                <InfoRow
                  label={t("storage.modified")}
                  value={
                    info.modifiedAt ? (
                      <span className="inline-flex items-center gap-1">
                        <Clock3 className="h-3 w-3 text-text-muted" />
                        {dateTime(info.modifiedAt)}
                      </span>
                    ) : (
                      "—"
                    )
                  }
                />
                <InfoRow
                  label={t("storage.sqliteVersion")}
                  value={info.sqliteVersion}
                />
                <InfoRow
                  label={t("storage.journalMode")}
                  value={info.journalMode.toUpperCase()}
                />
                <InfoRow
                  label={t("storage.pageSize")}
                  value={`${number(info.pageSize)} B`}
                />
                <InfoRow
                  label={t("storage.pageCount")}
                  value={number(info.pageCount)}
                />
                <InfoRow
                  label={t("storage.freePages")}
                  value={number(info.freelistCount)}
                />
              </div>
              <Separator />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <InfoRow
                  label={t("storage.tables")}
                  value={
                    <span className="inline-flex items-center gap-1">
                      <Table2 className="h-3 w-3 text-text-muted" />
                      {number(info.tableCount)}
                    </span>
                  }
                />
                <InfoRow
                  label={t("storage.migrations")}
                  value={number(info.migrationCount)}
                />
                <InfoRow
                  label={t("storage.latestMigration")}
                  value={info.latestMigration ?? "—"}
                  mono
                />
                <InfoRow
                  label={t("storage.records")}
                  value={t("storage.recordSummary", {
                    associations: number(info.associationCount),
                    users: number(info.userCount),
                    stages: number(info.stageCount),
                    audit: number(info.auditCount),
                  })}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HardDrive className="h-4 w-4 text-primary" />
                {t("storage.locations")}
                <Badge
                  variant="outline"
                  className={
                    info.isCustom
                      ? "ml-auto border-warning/40 text-warning"
                      : "ml-auto"
                  }
                >
                  {info.isCustom
                    ? t("storage.customMode")
                    : t("storage.defaultMode")}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <InfoRow
                label={t("storage.currentLocation")}
                value={info.dataDirectory}
                mono
              />
              <InfoRow
                label={t("storage.defaultLocation")}
                value={info.defaultDirectory}
                mono
              />
              <InfoRow
                label={t("storage.locationFile")}
                value={
                  <span className="inline-flex flex-wrap items-center gap-2">
                    <span className="break-all font-mono text-xs">
                      {info.locationFile}
                    </span>
                    <Badge variant="outline">
                      {info.locationFileExists
                        ? t("storage.pointerPresent")
                        : t("storage.pointerAbsent")}
                    </Badge>
                  </span>
                }
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void copyPath(info.databasePath)}
                >
                  <Copy className="mr-2 h-4 w-4" />
                  {t("storage.copyPath")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => void revealDatabase()}
                >
                  <FolderOpen className="mr-2 h-4 w-4" />
                  {t("storage.showDatabase")}
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ArrowRightLeft className="h-4 w-4 text-primary" />
                {t("storage.switchTitle")}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert>
                <Info className="h-4 w-4" />
                <AlertTitle>{t("storage.switchHelpTitle")}</AlertTitle>
                <AlertDescription>{t("storage.switchHelp")}</AlertDescription>
              </Alert>

              <div className="space-y-2">
                <Label htmlFor="data-folder">{t("storage.folderPath")}</Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    id="data-folder"
                    value={target}
                    onChange={(event) => setTarget(event.target.value)}
                    placeholder={t("storage.folderPlaceholder")}
                    disabled={disabled}
                    spellCheck={false}
                  />
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      onClick={() => void browse()}
                      disabled={disabled}
                    >
                      <FolderOpen className="mr-2 h-4 w-4" />
                      {t("storage.browse")}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setTarget(info.defaultDirectory)}
                      disabled={disabled || !info.isCustom}
                    >
                      {t("storage.useDefault")}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-text-muted">
                  {t("storage.restartNote")}
                </p>
                <Button
                  onClick={() => void switchLocation()}
                  disabled={disabled || !target.trim()}
                >
                  {disabled ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowRightLeft className="mr-2 h-4 w-4" />
                  )}
                  {restarting
                    ? t("storage.restarting")
                    : busy
                      ? t("storage.switching")
                      : t("storage.switchButton")}
                </Button>
              </div>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
