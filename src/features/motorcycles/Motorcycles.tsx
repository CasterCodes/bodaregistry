import { Bike, Hash, Plus } from "lucide-react";
import { useState } from "react";
import { RegisterMotorcycleModal } from "@/features/motorcycles/components/RegisterMotorcycleModal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useMotorcycleStore } from "@/features/motorcycles/store/motorcycleStore";
import { useRiderStore } from "@/features/riders/store/riderStore";

interface MotorcycleRow {
  id: string;
  registrationNumber: string;
  stickerNumber: string;
  riderName: string;
  ownerName: string;
  stageName: string;
  status: string;
}

export default function Motorcycles() {
  const { riders } = useRiderStore();
  const { motorcycles } = useMotorcycleStore();
  const [showRegisterModal, setShowRegisterModal] = useState(false);

  const registeredNumbers = new Set(
    motorcycles.map((motorcycle) =>
      motorcycle.registrationNumber.toLowerCase(),
    ),
  );

  const riderMotorcycles: MotorcycleRow[] = riders
    .filter(
      (rider) =>
        rider.motorcycleReg &&
        !registeredNumbers.has(rider.motorcycleReg.toLowerCase()),
    )
    .map((rider) => ({
      id: `rider-${rider.id}`,
      registrationNumber: rider.motorcycleReg ?? "",
      stickerNumber: "—",
      riderName: `${rider.firstName} ${rider.lastName}`,
      ownerName: `${rider.firstName} ${rider.lastName}`,
      stageName: rider.stageName ?? "",
      status: rider.status,
    }));

  const rows: MotorcycleRow[] = [
    ...motorcycles.map((motorcycle) => ({
      id: motorcycle.id,
      registrationNumber: motorcycle.registrationNumber,
      stickerNumber: motorcycle.stickerNumber,
      riderName: motorcycle.riderName ?? "Unassigned",
      ownerName: motorcycle.ownerName ?? "—",
      stageName: motorcycle.stageName ?? "",
      status: motorcycle.status,
    })),
    ...riderMotorcycles,
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">
            Motorcycles
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Motorcycles registered to your association and their sticker
            numbers.
          </p>
        </div>
        <Button onClick={() => setShowRegisterModal(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Register Motorcycle
        </Button>
      </div>

      <Card className="py-0">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Sticker No.</TableHead>
                <TableHead>Registration</TableHead>
                <TableHead>Rider</TableHead>
                <TableHead>Owner</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-14 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="flex h-12 w-12 items-center justify-center rounded-[2px] bg-primary/10 text-primary">
                        <Bike className="h-6 w-6" />
                      </div>
                      <div>
                        <p className="font-medium text-text-primary">
                          No motorcycles registered yet
                        </p>
                        <p className="mt-1 text-sm text-text-secondary">
                          Register a motorcycle and assign its sticker number.
                        </p>
                      </div>
                      <Button
                        size="sm"
                        onClick={() => setShowRegisterModal(true)}
                      >
                        <Plus className="mr-2 h-4 w-4" />
                        Register your first motorcycle
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((motorcycle) => (
                  <TableRow key={motorcycle.id}>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5 font-mono text-sm font-medium">
                        <Hash className="h-3.5 w-3.5 text-primary" />
                        {motorcycle.stickerNumber}
                      </span>
                    </TableCell>
                    <TableCell className="font-mono font-medium">
                      {motorcycle.registrationNumber}
                    </TableCell>
                    <TableCell>{motorcycle.riderName}</TableCell>
                    <TableCell className="text-text-secondary">
                      {motorcycle.ownerName}
                    </TableCell>
                    <TableCell className="text-text-secondary">
                      {motorcycle.stageName || "—"}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          motorcycle.status === "active"
                            ? "border-success text-success"
                            : motorcycle.status === "suspended"
                              ? "border-warning text-warning"
                              : "border-border text-text-muted"
                        }
                      >
                        {motorcycle.status}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <RegisterMotorcycleModal
        open={showRegisterModal}
        onOpenChange={setShowRegisterModal}
      />
    </div>
  );
}
