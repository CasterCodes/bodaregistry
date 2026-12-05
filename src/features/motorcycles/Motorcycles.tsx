import { useRiderStore } from "@/stores/riderStore";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Bike } from "lucide-react";

export default function Motorcycles() {
  const { riders } = useRiderStore();
  const motorcycles = riders.filter((r) => r.motorcycleReg);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-text-primary">Motorcycles</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Motorcycles registered to your riders
        </p>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Registration</TableHead>
                <TableHead>Rider</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {motorcycles.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <Bike className="h-8 w-8 text-text-muted" />
                      <p className="text-text-secondary">
                        No motorcycles registered yet
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                motorcycles.map((rider) => (
                  <TableRow key={rider.id}>
                    <TableCell className="font-medium">
                      {rider.motorcycleReg}
                    </TableCell>
                    <TableCell>
                      {rider.firstName} {rider.lastName}
                    </TableCell>
                    <TableCell className="text-text-secondary">
                      {rider.stageName}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          rider.status === "active"
                            ? "border-success text-success"
                            : "border-warning text-warning"
                        }
                      >
                        {rider.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
