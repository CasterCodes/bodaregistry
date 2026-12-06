import { useAppStore } from "@/shared/state/appStore";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShieldCheck, Plus } from "lucide-react";
import { toast } from "sonner";

export default function Users() {
  const { admin } = useAppStore();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">
            Users and permissions
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Application accounts and access
          </p>
        </div>
        <Button onClick={() => toast.info("Adding users is coming soon")}>
          <Plus className="mr-2 h-4 w-4" />
          Add user
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <div className="flex items-center justify-between px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-[2px] bg-primary/10">
                <ShieldCheck className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-medium text-text-primary">
                  {admin?.fullName ?? "Administrator"}
                </p>
                <p className="text-xs text-text-muted">
                  @{admin?.username ?? "admin"} · {admin?.role ?? "Administrator"}
                </p>
              </div>
            </div>
            <span className="rounded-[2px] bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
              You
            </span>
          </div>
        </CardContent>
      </Card>

      <p className="text-sm text-text-muted">
        You can create accounts for other officials later. Roles are
        configurable rather than fixed.
      </p>
    </div>
  );
}
