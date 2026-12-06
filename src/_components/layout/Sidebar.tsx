import {
  Bike,
  Database,
  FileText,
  HardDrive,
  HeartHandshake,
  LayoutDashboard,
  LogOut,
  MapPin,
  Network,
  Receipt,
  Settings,
  ShieldCheck,
  UserCog,
  Users,
  WifiOff,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { NavLink, useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/shared/lib/constants";
import { cn } from "@/shared/lib/utils";
import { authService } from "@/features/auth/services/auth";
import { useAppStore } from "@/shared/state/appStore";

const navigation = [
  { nameKey: "nav.dashboard", href: "/dashboard", icon: LayoutDashboard },
  { nameKey: "nav.riders", href: "/riders", icon: Users },
  { nameKey: "nav.stages", href: "/stages", icon: MapPin },
  { nameKey: "nav.motorcycles", href: "/motorcycles", icon: Bike },
  { nameKey: "nav.welfare", href: "/welfare", icon: HeartHandshake },
  { nameKey: "nav.fines", href: "/fines", icon: Receipt },
  { nameKey: "nav.officials", href: "/officials", icon: UserCog },
  { nameKey: "nav.reports", href: "/reports", icon: FileText },
  { nameKey: "nav.connections", href: "/connections", icon: Network },
  { nameKey: "nav.users", href: "/users", icon: ShieldCheck },
  { nameKey: "nav.backup", href: "/backup", icon: Database },
  { nameKey: "nav.storage", href: "/storage", icon: HardDrive },
  { nameKey: "nav.settings", href: "/settings", icon: Settings },
];

export default function Sidebar() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { organization, admin, logout } = useAppStore();

  const handleLogout = async () => {
    try {
      await authService.logout();
    } finally {
      logout();
      navigate("/login", { replace: true });
    }
  };

  return (
    <aside className="fixed left-0 top-0 z-40 flex h-screen w-60 flex-col border-r border-border bg-sidebar">
      {/* Brand */}
      <div className="flex h-14 items-center gap-2 border-b border-border px-4">
        <div className="flex h-7 w-7 items-center justify-center rounded-[2px] bg-primary">
          <Bike className="h-4 w-4 text-primary-foreground" />
        </div>
        <span className="text-base font-semibold text-primary">{APP_NAME}</span>
      </div>

      {/* Organization */}
      <div className="border-b border-border px-4 py-3">
        <p className="truncate text-sm font-medium text-text-primary">
          {organization?.name ?? t("common.yourAssociation")}
        </p>
        <span className="mt-1 inline-flex items-center gap-1 text-xs text-success">
          <WifiOff className="h-3 w-3" />
          {t("common.offline")}
        </span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-0.5 overflow-y-auto p-2">
        {navigation.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.nameKey}
              to={item.href}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-[2px] px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-text-secondary hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{t(item.nameKey)}</span>
            </NavLink>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="border-t border-border p-3">
        <div className="mb-2 px-1">
          <p className="truncate text-sm font-medium text-text-primary">
            {admin?.fullName ?? t("common.administrator")}
          </p>
          <p className="truncate text-xs text-text-muted">
            {admin?.role ?? t("common.systemAdministrator")}
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start text-text-secondary"
          onClick={handleLogout}
        >
          <LogOut className="mr-2 h-4 w-4" />
          {t("common.signOut")}
        </Button>
      </div>
    </aside>
  );
}
