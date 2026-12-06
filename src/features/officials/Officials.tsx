import { useAppStore } from "@/shared/state/appStore";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { UserCog, Plus } from "lucide-react";
import { OFFICIAL_ROLES } from "@/shared/lib/constants";
import { toast } from "sonner";

export default function Officials() {
  const { admin } = useAppStore();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">Officials</h1>
          <p className="mt-1 text-sm text-text-secondary">
            Association leadership and committees
          </p>
        </div>
        <Button onClick={() => toast.info("Adding officials is coming soon")}>
          <Plus className="mr-2 h-4 w-4" />
          Add official
        </Button>
      </div>

      <Card>
        <CardContent className="divide-y divide-border p-0">
          {OFFICIAL_ROLES.map((role) => {
            const holder = admin?.role === role ? admin.fullName : null;
            return (
              <div
                key={role}
                className="flex items-center justify-between px-5 py-3"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-[2px] bg-primary/10">
                    <UserCog className="h-4 w-4 text-primary" />
                  </div>
                  <span className="text-sm font-medium text-text-primary">
                    {role}
                  </span>
                </div>
                <span className="text-sm text-text-secondary">
                  {holder ?? "Vacant"}
                </span>
              </div>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
