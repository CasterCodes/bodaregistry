import { MapPin, Search, Settings, WifiOff } from "lucide-react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/shared/lib/utils";
import { useAppStore } from "@/shared/state/appStore";
import LanguageSwitcher from "@/_components/LanguageSwitcher";
import BackendStatus from "./BackendStatus";

const control =
  "h-8 rounded-[2px] border-border bg-muted/40 text-sm transition-colors focus-visible:border-primary/40 focus-visible:ring-1 focus-visible:ring-primary/25";

export default function Header() {
  const { organization, stages, currentStage, setCurrentStage } = useAppStore();
  const navigate = useNavigate();
  const { t } = useTranslation();

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-border bg-surface px-6">
      {/* Left — organization */}
      <div className="flex min-w-0 items-center gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-text-primary">
            {organization?.name ?? t("common.yourAssociation")}
          </p>
          <div className="flex items-center gap-2 text-xs text-text-muted">
            <span className="flex items-center gap-1">
              <WifiOff className="h-3 w-3 text-success" />
              {t("common.worksOffline")}
            </span>
            <span className="text-text-muted/40">·</span>
            <BackendStatus />
          </div>
        </div>
      </div>

      {/* Center — search */}
      <div className="hidden max-w-sm flex-1 md:block">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
          <Input
            type="search"
            placeholder={t("header.searchPlaceholder")}
            className={cn(control, "pl-8 placeholder:text-text-muted")}
            onKeyDown={(e) => {
              if (e.key === "Enter") navigate("/riders");
            }}
          />
        </div>
      </div>

      {/* Right — stage switcher + settings */}
      <div className="flex items-center gap-2">
        {stages.length > 0 && (
          <Select
            value={currentStage?.id ?? ""}
            onValueChange={(id) => {
              const stage = stages.find((s) => s.id === id) ?? null;
              setCurrentStage(stage);
            }}
          >
            <SelectTrigger className={cn(control, "w-48")}>
              <span className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-primary" />
                <SelectValue placeholder={t("header.selectStage")} />
              </span>
            </SelectTrigger>
            <SelectContent className="rounded-[2px]">
              {stages.map((stage) => (
                <SelectItem key={stage.id} value={stage.id}>
                  {stage.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <LanguageSwitcher />
        <Button
          variant="outline"
          className={cn(
            control,
            "gap-1.5 px-2.5 text-text-secondary hover:bg-sidebar-accent hover:text-text-primary",
          )}
          onClick={() => navigate("/settings")}
        >
          <Settings className="h-4 w-4" />
          {t("common.settings")}
        </Button>
      </div>
    </header>
  );
}
