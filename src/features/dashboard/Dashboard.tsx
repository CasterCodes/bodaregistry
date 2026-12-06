import {
  ArrowRight,
  Database,
  FileText,
  HeartHandshake,
  MapPin,
  Receipt,
  UserCog,
  UserPlus,
  Users,
  Zap,
} from "lucide-react";
import { useNavigate } from "react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useFineStore } from "@/features/fines/store/fineStore";
import { useRiderStore } from "@/features/riders/store/riderStore";
import { SAMPLE_WELFARE_CASES } from "@/shared/lib/sampleData";
import { useAppStore } from "@/shared/state/appStore";

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function Dashboard() {
  const navigate = useNavigate();
  const { organization, admin, stages, backupPrefs, session } = useAppStore();
  const { riders } = useRiderStore();
  const { getPendingFines } = useFineStore();

  const openWelfare = SAMPLE_WELFARE_CASES.filter(
    (c) => c.status === "open",
  ).length;
  const unresolvedFines = getPendingFines().length;

  const stats = [
    {
      label: "Total riders",
      value: riders.length,
      icon: Users,
      tone: "text-primary",
      bg: "bg-primary/10",
    },
    {
      label: "Registered stages",
      value: stages.length,
      icon: MapPin,
      tone: "text-info",
      bg: "bg-info/10",
    },
    {
      label: "Open welfare cases",
      value: openWelfare,
      icon: HeartHandshake,
      tone: "text-warning",
      bg: "bg-warning/10",
    },
    {
      label: "Unresolved fines",
      value: unresolvedFines,
      icon: Receipt,
      tone: "text-danger",
      bg: "bg-danger/10",
    },
  ];

  const canManageUsers = session?.permissions.includes("user:update") ?? false;

  const quickActions = [
    {
      label: "Register rider",
      description: "Add a new member",
      icon: UserPlus,
      to: "/riders",
    },
    {
      label: "New welfare case",
      description: "Record assistance",
      icon: HeartHandshake,
      to: "/welfare",
    },
    {
      label: "Record a fine",
      description: "Log a rule broken",
      icon: Receipt,
      to: "/fines",
    },
    {
      label: "View reports",
      description: "Print summaries",
      icon: FileText,
      to: "/reports",
    },
    ...(canManageUsers
      ? [
          {
            label: "Users & passwords",
            description: "Roles and password resets",
            icon: UserCog,
            to: "/users",
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div>
        <h1 className="text-2xl font-semibold text-text-primary">
          {greeting()}
          {admin?.fullName ? `, ${admin.fullName.split(" ")[0]}` : ""}!
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          {organization?.name ?? "Your association"} · Here's your association
          overview.
        </p>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.label}>
              <CardContent className="flex items-center justify-between p-5">
                <div>
                  <p className="text-sm text-text-secondary">{stat.label}</p>
                  <p className="mt-1 text-2xl font-semibold text-text-primary">
                    {stat.value}
                  </p>
                </div>
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-[2px] ${stat.bg}`}
                >
                  <Icon className={`h-5 w-5 ${stat.tone}`} />
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Quick actions */}
        <Card className="h-full lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-primary" />
              Quick actions
            </CardTitle>
          </CardHeader>
          <CardContent className="p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              {quickActions.map((action) => {
                const Icon = action.icon;
                return (
                  <button
                    key={action.label}
                    type="button"
                    onClick={() => navigate(action.to)}
                    className="flex items-center gap-3 rounded-[2px] border border-border bg-surface p-4 text-left transition-colors hover:border-primary/40 hover:bg-primary/5"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-[2px] bg-primary/10">
                      <Icon className="h-4 w-4 text-primary" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-text-primary">
                        {action.label}
                      </p>
                      <p className="text-xs text-text-muted">
                        {action.description}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-text-muted" />
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>

        {/* Backup status */}
        <Card className="h-full">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-4 w-4 text-primary" />
              Last local backup
            </CardTitle>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col p-5">
            <div className="flex-1">
              <p className="text-lg font-medium text-text-primary">
                Not yet created
              </p>
              <p className="mt-1 text-xs text-text-muted">
                {backupPrefs.remind
                  ? "Reminders are on. Back up regularly to keep your records safe."
                  : "Back up your records regularly to keep them safe."}
              </p>
            </div>
            <Button
              variant="outline"
              className="mt-4 w-full"
              onClick={() => navigate("/backup")}
            >
              Go to backup
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
