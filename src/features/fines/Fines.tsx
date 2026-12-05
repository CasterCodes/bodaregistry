import { useNavigate } from "react-router";
import { useFineStore } from "@/stores/fineStore";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Receipt } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function Fines() {
  const navigate = useNavigate();
  const { fines } = useFineStore();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">Fines</h1>
          <p className="mt-1 text-sm text-text-secondary">
            Rules broken and payments
          </p>
        </div>
        <Button onClick={() => navigate("/riders")}>
          <Plus className="mr-2 h-4 w-4" />
          Record a fine
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Rider</TableHead>
                <TableHead>Rule broken</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Date recorded</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {fines.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <Receipt className="h-8 w-8 text-text-muted" />
                      <p className="text-text-secondary">No fines recorded</p>
                      <p className="text-xs text-text-muted">
                        Open a rider to record a fine
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                fines.map((fine) => (
                  <TableRow key={fine.id}>
                    <TableCell className="font-medium">
                      {fine.riderName ?? "Unknown rider"}
                    </TableCell>
                    <TableCell className="text-text-secondary">
                      {fine.reason}
                    </TableCell>
                    <TableCell>{formatCurrency(fine.amount)}</TableCell>
                    <TableCell className="text-text-secondary">
                      {formatDate(fine.issuedAt)}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          fine.status === "paid"
                            ? "border-success text-success"
                            : fine.status === "pending"
                              ? "border-warning text-warning"
                              : "border-border text-text-muted"
                        }
                      >
                        {fine.status}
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
