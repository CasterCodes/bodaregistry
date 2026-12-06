import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { HeartHandshake, Plus, Users } from "lucide-react";
import { SAMPLE_WELFARE_CASES } from "@/shared/lib/sampleData";
import { formatCurrency, formatDate } from "@/shared/lib/utils";
import { toast } from "sonner";

export default function Welfare() {
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">Welfare</h1>
          <p className="mt-1 text-sm text-text-secondary">
            Helping members during difficult times
          </p>
        </div>
        <Button onClick={() => toast.info("New welfare cases are coming soon")}>
          <Plus className="mr-2 h-4 w-4" />
          New welfare case
        </Button>
      </div>

      <div className="space-y-3">
        {SAMPLE_WELFARE_CASES.map((c) => (
          <Card key={c.id}>
            <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-[2px] bg-warning/10">
                  <HeartHandshake className="h-5 w-5 text-warning" />
                </div>
                <div>
                  <p className="font-medium text-text-primary">
                    {c.riderName}
                  </p>
                  <p className="text-sm text-text-secondary">{c.incident}</p>
                  <p className="mt-1 text-xs text-text-muted">
                    Opened {formatDate(c.openedAt)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-6">
                <div>
                  <p className="text-xs text-text-muted">Collected</p>
                  <p className="font-medium text-text-primary">
                    {formatCurrency(c.amountCollected)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-text-muted">Contributors</p>
                  <p className="flex items-center gap-1 font-medium text-text-primary">
                    <Users className="h-3.5 w-3.5" />
                    {c.contributors}
                  </p>
                </div>
                <span
                  className={
                    c.status === "open"
                      ? "rounded-[2px] bg-success/10 px-2 py-0.5 text-xs font-medium text-success"
                      : "rounded-[2px] bg-muted px-2 py-0.5 text-xs font-medium text-text-muted"
                  }
                >
                  {c.status === "open" ? "Open" : "Closed"}
                </span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
