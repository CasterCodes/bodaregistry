import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Database, Download, Upload } from "lucide-react";
import { toast } from "sonner";

export default function BackupRestore() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-text-primary">
          Backup &amp; Restore
        </h1>
        <p className="mt-1 text-sm text-text-secondary">
          Keep a copy of your association data
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5 text-primary" />
            Data Backup
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-text-secondary">
            Create a backup file you can store safely, or restore from an
            existing backup.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => toast.info("Backup is coming soon")}>
              <Download className="mr-2 h-4 w-4" />
              Create Backup
            </Button>
            <Button
              variant="outline"
              onClick={() => toast.info("Restore is coming soon")}
            >
              <Upload className="mr-2 h-4 w-4" />
              Restore Backup
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
