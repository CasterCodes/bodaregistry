import { Languages } from "lucide-react";
import { useTranslation } from "react-i18next";
import { LANGUAGES, type Language } from "@/i18n/language";
import { cn } from "@/shared/lib/utils";
import { useAppStore } from "@/shared/state/appStore";

interface LanguageSwitcherProps {
  className?: string;
  showLabels?: boolean;
}

export default function LanguageSwitcher({
  className,
  showLabels = false,
}: LanguageSwitcherProps) {
  const { t, i18n } = useTranslation();
  const language = useAppStore((state) => state.language);
  const setLanguage = useAppStore((state) => state.setLanguage);

  const change = (next: Language) => {
    setLanguage(next);
    void i18n.changeLanguage(next);
  };

  return (
    <fieldset
      aria-label={t("common.language")}
      className={cn(
        "inline-flex items-center gap-0.5 rounded-[2px] border border-border bg-surface p-0.5",
        className,
      )}
    >
      {!showLabels && (
        <Languages
          className="mx-1.5 h-3.5 w-3.5 text-text-muted"
          aria-hidden="true"
        />
      )}
      {LANGUAGES.map((option) => {
        const active = language === option.value;
        const label = t(option.labelKey);
        return (
          <button
            key={option.value}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={active}
            onClick={() => change(option.value)}
            className={cn(
              "rounded-[1px] px-2 py-1 text-xs font-medium transition-colors",
              showLabels && "px-3",
              active
                ? "bg-primary text-primary-foreground"
                : "text-text-secondary hover:bg-muted hover:text-text-primary",
            )}
          >
            {showLabels ? label : option.short}
          </button>
        );
      })}
    </fieldset>
  );
}
