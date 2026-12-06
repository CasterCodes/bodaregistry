import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileText, Download } from "lucide-react";
import { REPORT_FORMATS } from "@/shared/lib/constants";
import { useFineStore } from "@/features/fines/store/fineStore";
import { useRiderStore } from "@/features/riders/store/riderStore";
import { formatCurrency } from "@/shared/lib/utils";
import { toast } from "sonner";

export default function Reports() {
  const { fines, getTotalCollected, getTotalPending } = useFineStore();
  const { riders } = useRiderStore();

  const handleExport = (label: string) => {
    toast.info(`${label} export is coming soon`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-text-primary">Reports</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Generate reports for riders, fines, and payments
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-text-secondary">Total Riders</p>
            <p className="mt-1 text-2xl font-semibold text-text-primary">
              {riders.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-text-secondary">Fines Collected</p>
            <p className="mt-1 text-2xl font-semibold text-success">
              {formatCurrency(getTotalCollected())}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-text-secondary">Fines Pending</p>
            <p className="mt-1 text-2xl font-semibold text-warning">
              {formatCurrency(getTotalPending())}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            Export Reports
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="mb-4 text-sm text-text-secondary">
            {fines.length} fines recorded. Choose a format to export.
          </p>
          <div className="flex flex-wrap gap-2">
            {REPORT_FORMATS.map((format) => (
              <Button
                key={format.value}
                variant="outline"
                onClick={() => handleExport(format.label)}
              >
                <Download className="mr-2 h-4 w-4" />
                {format.label}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
