import { useState } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { useAppStore } from "@/shared/state/appStore";
import { authService } from "@/features/auth/services/auth";
import { settingsService } from "@/features/settings/services/settings";
import { normalizeAppError } from "@/shared/services/ipc";
import {
  Organization,
  AdminUser,
  OrganizationType,
  OrgStructure,
  BackupPreferences,
  Stage,
} from "@/types";
import {
  APP_NAME,
  ORG_TYPES,
  STRUCTURE_LEVELS,
  DEFAULT_RULES,
  KENYAN_COUNTIES,
} from "@/shared/lib/constants";
import LanguageSwitcher from "@/_components/LanguageSwitcher";
import { generateId } from "@/shared/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Bike,
  ShieldCheck,
  WifiOff,
  HardDrive,
  ArrowRight,
  ArrowLeft,
  Check,
  Plus,
  Trash2,
  Building2,
  Users,
  MapPin,
  UserCog,
  ListChecks,
  Database,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import { cn } from "@/shared/lib/utils";

const STEP_KEYS = [
  "setup.steps.welcome",
  "setup.steps.organizationType",
  "setup.steps.details",
  "setup.steps.administrator",
  "setup.steps.structure",
  "setup.steps.stages",
  "setup.steps.rules",
  "setup.steps.storage",
  "setup.steps.ready",
] as const;

const defaultStructure: OrgStructure = {
  countyAssociation: true,
  subCounties: false,
  wards: false,
  stages: true,
};

const defaultBackup: BackupPreferences = {
  location: "computer",
  remind: true,
  showStatus: true,
};

export default function SetupWizard() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const {
    setOrgType,
    setOrganization,
    setAdmin,
    setStructure,
    setRules,
    setBackupPrefs,
    setStages,
    setCurrentStage,
    setSession,
    completeSetup,
  } = useAppStore();

  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [orgType, setLocalOrgType] = useState<OrganizationType | null>(null);
  const [name, setName] = useState("");
  const [county, setCounty] = useState("");
  const [subCounty, setSubCounty] = useState("");
  const [phone, setPhone] = useState("");
  const [officeLocation, setOfficeLocation] = useState("");

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [structure, setLocalStructure] =
    useState<OrgStructure>(defaultStructure);
  const [stageNames, setStageNames] = useState<string[]>([]);
  const [newStage, setNewStage] = useState("");

  const [rules, setLocalRules] = useState<{ name: string; amount: number }[]>(
    DEFAULT_RULES.map((r) => ({ name: t(r.nameKey), amount: r.amount })),
  );
  const [backup, setLocalBackup] = useState<BackupPreferences>(defaultBackup);

  const next = () => {
    setError(null);
    if (step === 2) {
      if (!name.trim() || !county.trim() || !phone.trim()) {
        setError(t("setup.validation.detailsRequired"));
        return;
      }
    }
    if (step === 3) {
      if (!fullName.trim() || !username.trim()) {
        setError(t("setup.validation.adminRequired"));
        return;
      }
      if (password.length < 8) {
        setError(t("setup.validation.weakPassword"));
        return;
      }
      if (password !== confirmPassword) {
        setError(t("setup.validation.passwordMismatch"));
        return;
      }
    }
    setStep((s) => Math.min(s + 1, STEP_KEYS.length - 1));
  };

  const back = () => {
    setError(null);
    setStep((s) => Math.max(s - 1, 0));
  };

  const addStage = () => {
    const value = newStage.trim();
    if (!value) return;
    if (stageNames.some((s) => s.toLowerCase() === value.toLowerCase())) return;
    setStageNames((prev) => [...prev, value]);
    setNewStage("");
  };

  const finish = async () => {
    setError(null);
    setSaving(true);

    try {
      const result = await authService.completeSetup({
        organization: {
          name: name.trim(),
          county,
          subCounty: subCounty.trim() || undefined,
          phone: phone.trim(),
          officeLocation: officeLocation.trim() || undefined,
          orgType: orgType ?? "new",
        },
        admin: {
          fullName: fullName.trim(),
          username: username.trim(),
          password,
        },
        stages: stageNames,
        rules: rules
          .filter((rule) => rule.name.trim())
          .map((rule) => ({ name: rule.name.trim(), amount: rule.amount })),
        backupPrefs: backup,
      });

      const now = result.association.createdAt;
      const organization: Organization = {
        id: result.association.id,
        name: result.association.name,
        county: result.association.county ?? county,
        subCounty: result.association.subCounty ?? undefined,
        phone: result.association.phone ?? phone,
        officeLocation: result.association.officeLocation ?? undefined,
        type: result.association.orgType,
        createdAt: now,
      };
      const admin: AdminUser = {
        id: result.session.user.id,
        fullName: result.session.user.displayName,
        username: result.session.user.username,
        role: "System administrator",
        createdAt: now,
      };
      const stages: Stage[] = result.stages.map((stage) => ({
        id: stage.id,
        name: stage.name,
        centerId: stage.associationId,
        riderCount: 0,
        createdAt: stage.createdAt,
        updatedAt: stage.updatedAt,
      }));

      setOrgType(result.association.orgType);
      setOrganization(organization);
      setAdmin(admin);
      setStructure(structure);
      setBackupPrefs(backup);
      setStages(stages);
      setCurrentStage(stages[0] ?? null);

      const persisted = await settingsService.getSettings().catch(() => null);
      if (persisted) {
        setRules(persisted.rules);
        setBackupPrefs(persisted.backupPrefs);
      } else {
        setRules(
          rules
            .filter((rule) => rule.name.trim())
            .map((rule) => ({
              id: generateId(),
              name: rule.name.trim(),
              amount: rule.amount,
            })),
        );
      }

      setSession(result.session);
      completeSetup();
      navigate("/dashboard", { replace: true });
    } catch (cause) {
      const appError = normalizeAppError(cause);
      setError(t(`errors.${appError.code}`, { defaultValue: appError.message }));
    } finally {
      setSaving(false);
    }
  };

  const stepTitles = STEP_KEYS.map((key) => t(key));
  const progress = ((step + 1) / stepTitles.length) * 100;

  return (
    <div className="min-h-screen bg-background">
      {/* Top bar */}
      <div className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-6 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-[2px] bg-primary">
              <Bike className="h-4 w-4 text-primary-foreground" />
            </div>
            <span className="text-base font-semibold text-primary">
              {APP_NAME}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <LanguageSwitcher />
            <span className="text-xs text-text-muted">
              {t("setup.stepProgress", {
                current: step + 1,
                total: stepTitles.length,
                title: stepTitles[step],
              })}
            </span>
          </div>
        </div>
        <div className="h-1 w-full bg-border">
          <div
            className="h-full bg-primary transition-all"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-6 py-10">
        {step === 0 && (
          <div className="text-center">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-[2px] bg-primary">
              <Bike className="h-8 w-8 text-primary-foreground" />
            </div>
            <h1 className="text-3xl font-semibold text-text-primary">
              {APP_NAME}
            </h1>
            <p className="mt-1 text-base text-text-secondary">
              {t("common.appTagline")}
            </p>
            <p className="mx-auto mt-4 max-w-xl text-sm text-text-secondary">
              {t("setup.welcome.description")}
            </p>

            <div className="mt-6 flex flex-col items-center gap-2">
              <span className="text-xs font-medium text-text-muted">
                {t("setup.languagePrompt")}
              </span>
              <LanguageSwitcher showLabels />
            </div>

            <div className="mx-auto mt-8 grid max-w-xl gap-3 sm:grid-cols-3">
              {[
                { icon: CheckCircle2, label: t("setup.welcome.free") },
                { icon: WifiOff, label: t("setup.welcome.offline") },
                { icon: ShieldCheck, label: t("setup.welcome.ownership") },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.label}
                    className="flex flex-col items-center gap-2 rounded-[2px] border border-border bg-surface p-4"
                  >
                    <Icon className="h-5 w-5 text-success" />
                    <span className="text-center text-xs text-text-secondary">
                      {item.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="mt-8 flex flex-col items-center gap-3">
              <Button size="lg" className="w-64" onClick={next}>
                {t("setup.welcome.getStarted")}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
              <Button
                variant="link"
                className="text-text-secondary"
                onClick={() => setError(t("common.comingSoon"))}
              >
                {t("common.restoreExistingBackup")}
              </Button>
            </div>
            <p className="mt-6 text-xs text-text-muted">
              {t("setup.welcome.noAccount")}
            </p>
          </div>
        )}

        {step === 1 && (
          <div>
            <h2 className="text-xl font-semibold text-text-primary">
              {t("setup.orgType.title")}
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              {t("setup.orgType.subtitle")}
            </p>
            <div className="mt-5 space-y-3">
              {ORG_TYPES.map((type) => (
                <button
                  key={type.value}
                  onClick={() => setLocalOrgType(type.value as OrganizationType)}
                  className={cn(
                    "w-full rounded-[2px] border p-4 text-left transition-colors",
                    orgType === type.value
                      ? "border-primary bg-primary/5"
                      : "border-border bg-surface hover:border-primary/40",
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-text-primary">
                      {t(type.labelKey)}
                    </span>
                    {type.recommended && (
                      <span className="rounded-[2px] bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                        {t("setup.orgType.recommended")}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-text-secondary">
                    {t(type.descriptionKey)}
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <h2 className="text-xl font-semibold text-text-primary">
              {t("setup.details.title")}
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              {t("setup.details.subtitle")}
            </p>
            <div className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <Label>{t("setup.details.associationName")}</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("setup.details.associationNamePlaceholder")}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{t("setup.details.county")}</Label>
                  <Select value={county} onValueChange={setCounty}>
                    <SelectTrigger>
                      <SelectValue
                        placeholder={t("setup.details.countyPlaceholder")}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {KENYAN_COUNTIES.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>{t("setup.details.subCounty")}</Label>
                  <Input
                    value={subCounty}
                    onChange={(e) => setSubCounty(e.target.value)}
                    placeholder={t("setup.details.subCountyPlaceholder")}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label>{t("setup.details.phone")}</Label>
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t("setup.details.phonePlaceholder")}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("setup.details.office")}</Label>
                <Input
                  value={officeLocation}
                  onChange={(e) => setOfficeLocation(e.target.value)}
                  placeholder={t("setup.details.officePlaceholder")}
                />
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div>
            <h2 className="text-xl font-semibold text-text-primary">
              {t("setup.admin.title")}
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              {t("setup.admin.subtitle")}
            </p>
            <div className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <Label>{t("setup.admin.fullName")}</Label>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={t("setup.admin.fullNamePlaceholder")}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t("setup.admin.username")}</Label>
                <Input
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder={t("setup.admin.usernamePlaceholder")}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{t("setup.admin.password")}</Label>
                  <Input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t("setup.admin.passwordPlaceholder")}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t("setup.admin.confirmPassword")}</Label>
                  <Input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder={t("setup.admin.confirmPasswordPlaceholder")}
                  />
                </div>
              </div>
              <p className="flex items-center gap-2 text-xs text-text-muted">
                <ShieldCheck className="h-3.5 w-3.5" />
                {t("setup.admin.localNote")}
              </p>
            </div>
          </div>
        )}

        {step === 4 && (
          <div>
            <h2 className="text-xl font-semibold text-text-primary">
              {t("setup.structure.title")}
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              {t("setup.structure.subtitle")}
            </p>
            <div className="mt-5 space-y-3">
              {STRUCTURE_LEVELS.map((level) => {
                const key = level.key as keyof OrgStructure;
                const enabled = structure[key];
                return (
                  <label
                    key={level.key}
                    className="flex cursor-pointer items-center justify-between rounded-[2px] border border-border bg-surface p-4"
                  >
                    <div>
                      <p className="font-medium text-text-primary">
                        {t(level.labelKey)}
                      </p>
                      <p className="text-xs text-text-muted">
                        {t(level.descriptionKey)}
                      </p>
                    </div>
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={(e) =>
                        setLocalStructure((s) => ({
                          ...s,
                          [key]: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-[var(--primary)]"
                    />
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {step === 5 && (
          <div>
            <h2 className="text-xl font-semibold text-text-primary">
              {t("setup.stages.title")}
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              {t("setup.stages.subtitle")}
            </p>
            <div className="mt-5 flex gap-2">
              <Input
                value={newStage}
                onChange={(e) => setNewStage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addStage();
                  }
                }}
                placeholder={t("setup.stages.placeholder")}
              />
              <Button variant="outline" onClick={addStage}>
                <Plus className="mr-1 h-4 w-4" />
                {t("common.add")}
              </Button>
            </div>

            <div className="mt-4 space-y-2">
              {stageNames.length === 0 ? (
                <p className="rounded-[2px] border border-dashed border-border p-6 text-center text-sm text-text-muted">
                  {t("setup.stages.empty")}
                </p>
              ) : (
                stageNames.map((stage) => (
                  <div
                    key={stage}
                    className="flex items-center justify-between rounded-[2px] border border-border bg-surface px-4 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <MapPin className="h-4 w-4 text-primary" />
                      <span className="font-medium text-text-primary">
                        {stage}
                      </span>
                      <span className="rounded-[2px] bg-success/10 px-2 py-0.5 text-xs text-success">
                        {t("setup.stages.added")}
                      </span>
                    </div>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() =>
                        setStageNames((prev) =>
                          prev.filter((s) => s !== stage),
                        )
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5 text-danger" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {step === 6 && (
          <div>
            <h2 className="text-xl font-semibold text-text-primary">
              {t("setup.rules.title")}
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              {t("setup.rules.subtitle")}
            </p>
            <div className="mt-5 space-y-2">
              {rules.map((rule, index) => (
                <div
                  key={index}
                  className="flex items-center gap-2 rounded-[2px] border border-border bg-surface p-2"
                >
                  <Input
                    value={rule.name}
                    onChange={(e) =>
                      setLocalRules((prev) =>
                        prev.map((r, i) =>
                          i === index ? { ...r, name: e.target.value } : r,
                        ),
                      )
                    }
                    placeholder={t("setup.rules.placeholder")}
                  />
                  <div className="flex items-center gap-1">
                    <span className="text-xs text-text-muted">KSh</span>
                    <Input
                      type="number"
                      className="w-24"
                      value={rule.amount}
                      onChange={(e) =>
                        setLocalRules((prev) =>
                          prev.map((r, i) =>
                            i === index
                              ? { ...r, amount: Number(e.target.value) }
                              : r,
                          ),
                        )
                      }
                    />
                  </div>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={() =>
                      setLocalRules((prev) => prev.filter((_, i) => i !== index))
                    }
                  >
                    <Trash2 className="h-3.5 w-3.5 text-danger" />
                  </Button>
                </div>
              ))}
            </div>
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              onClick={() =>
                setLocalRules((prev) => [...prev, { name: "", amount: 100 }])
              }
            >
              <Plus className="mr-1 h-4 w-4" />
              {t("setup.rules.addAnother")}
            </Button>
          </div>
        )}

        {step === 7 && (
          <div>
            <h2 className="text-xl font-semibold text-text-primary">
              {t("setup.storage.title")}
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              {t("setup.storage.subtitle")}
            </p>
            <div className="mt-5 space-y-3">
              {[
                {
                  value: "computer",
                  titleKey: "setup.storage.options.computer.title",
                  detailKey: "setup.storage.options.computer.detail",
                  icon: HardDrive,
                },
                {
                  value: "usb",
                  titleKey: "setup.storage.options.usb.title",
                  detailKey: "setup.storage.options.usb.detail",
                  icon: Database,
                },
                {
                  value: "network",
                  titleKey: "setup.storage.options.network.title",
                  detailKey: "setup.storage.options.network.detail",
                  icon: Users,
                },
              ].map((option) => {
                const Icon = option.icon;
                const selected = backup.location === option.value;
                return (
                  <button
                    key={option.value}
                    onClick={() =>
                      setLocalBackup((b) => ({
                        ...b,
                        location: option.value as BackupPreferences["location"],
                      }))
                    }
                    className={cn(
                      "flex w-full items-center gap-3 rounded-[2px] border p-4 text-left",
                      selected
                        ? "border-primary bg-primary/5"
                        : "border-border bg-surface hover:border-primary/40",
                    )}
                  >
                    <Icon className="h-5 w-5 text-primary" />
                    <div className="flex-1">
                      <p className="font-medium text-text-primary">
                        {t(option.titleKey)}
                      </p>
                      <p className="text-xs text-text-muted">
                        {t(option.detailKey)}
                      </p>
                    </div>
                    {selected && <Check className="h-4 w-4 text-primary" />}
                  </button>
                );
              })}
            </div>

            <div className="mt-6 space-y-3">
              <p className="text-sm font-medium text-text-primary">
                {t("setup.storage.preferences")}
              </p>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-text-secondary">
                <input
                  type="checkbox"
                  checked={backup.remind}
                  onChange={(e) =>
                    setLocalBackup((b) => ({ ...b, remind: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[var(--primary)]"
                />
                {t("setup.storage.remind")}
              </label>
              <label className="flex cursor-pointer items-center gap-2 text-sm text-text-secondary">
                <input
                  type="checkbox"
                  checked={backup.showStatus}
                  onChange={(e) =>
                    setLocalBackup((b) => ({
                      ...b,
                      showStatus: e.target.checked,
                    }))
                  }
                  className="h-4 w-4 accent-[var(--primary)]"
                />
                {t("setup.storage.showStatus")}
              </label>
              <p className="text-xs text-text-muted">
                {t("setup.storage.note")}
              </p>
            </div>
          </div>
        )}

        {step === 8 && (
          <div className="text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-[2px] bg-success/10">
              <CheckCircle2 className="h-8 w-8 text-success" />
            </div>
            <h2 className="text-2xl font-semibold text-text-primary">
              {t("setup.ready.title")}
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              {t("setup.ready.subtitle")}
            </p>

            <div className="mx-auto mt-6 max-w-md space-y-2 text-left">
              {[
                {
                  icon: Building2,
                  label: name || t("common.yourAssociation"),
                },
                {
                  icon: UserCog,
                  label: fullName || t("common.administrator"),
                },
                {
                  icon: MapPin,
                  label: t("common.stageCount", { count: stageNames.length }),
                },
                {
                  icon: ListChecks,
                  label: t("common.ruleCount", {
                    count: rules.filter((r) => r.name.trim()).length,
                  }),
                },
                {
                  icon: HardDrive,
                  label:
                    backup.location === "computer"
                      ? t("setup.ready.storedOnComputer")
                      : t("setup.ready.storedOn", {
                          location: t(
                            `setup.storage.options.${backup.location}.title`,
                          ),
                        }),
                },
              ].map((row) => {
                const Icon = row.icon;
                return (
                  <div
                    key={row.label}
                    className="flex items-center gap-3 rounded-[2px] border border-border bg-surface px-4 py-2.5"
                  >
                    <Icon className="h-4 w-4 text-primary" />
                    <span className="text-sm text-text-primary">
                      {row.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <Button
              size="lg"
              className="mt-8 w-64"
              onClick={finish}
              disabled={saving}
            >
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t("setup.ready.openDashboard")}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </div>
        )}

        {error && (
          <p className="mt-4 rounded-[2px] bg-danger/10 px-3 py-2 text-sm text-danger">
            {error}
          </p>
        )}

        {/* Navigation (hidden on welcome and ready) */}
        {step > 0 && step < stepTitles.length - 1 && (
          <div className="mt-8 flex items-center justify-between border-t border-border pt-5">
            <Button variant="outline" onClick={back}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t("common.back")}
            </Button>
            <div className="flex items-center gap-2">
              {step === 5 && stageNames.length === 0 && (
                <span className="text-xs text-text-muted">
                  {t("setup.stages.canAddLater")}
                </span>
              )}
              <Button onClick={next}>
                {t("common.continue")}
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
