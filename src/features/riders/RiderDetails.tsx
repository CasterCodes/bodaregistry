import { useParams, useNavigate } from "react-router";
import { useRiderStore } from "@/features/riders/store/riderStore";
import { useFineStore } from "@/features/fines/store/fineStore";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, Phone, CreditCard, Bike } from "lucide-react";
import {
  formatCurrency,
  formatDate,
  getInitials,
  cn,
} from "@/shared/lib/utils";

export default function RiderDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { getRiderById } = useRiderStore();
  const { getFinesByRider } = useFineStore();

  const rider = id ? getRiderById(id) : undefined;

  if (!rider) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" onClick={() => navigate("/riders")}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          Back to Riders
        </Button>
        <Card>
          <CardContent className="py-12 text-center text-text-secondary">
            Rider not found.
          </CardContent>
        </Card>
      </div>
    );
  }

  const fines = getFinesByRider(rider.id);
  const pending = rider.totalFines - rider.paidFines;

  return (
    <div className="space-y-6">
      <Button variant="ghost" onClick={() => navigate("/riders")}>
        <ArrowLeft className="mr-2 h-4 w-4" />
        Back to Riders
      </Button>

      <Card>
        <CardContent className="flex items-center gap-4 p-6">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
            <span className="text-xl font-semibold text-primary">
              {getInitials(rider.firstName, rider.lastName)}
            </span>
          </div>
          <div className="flex-1">
            <h1 className="text-2xl font-semibold text-text-primary">
              {rider.firstName} {rider.lastName}
            </h1>
            <p className="text-sm text-text-secondary">
              {rider.stageName} • Joined {formatDate(rider.joinedAt)}
            </p>
          </div>
          <Badge
            variant="outline"
            className={cn(
              rider.status === "active" && "border-success text-success",
              rider.status === "suspended" && "border-danger text-danger",
              rider.status === "inactive" && "border-border text-text-muted",
            )}
          >
            {rider.status}
          </Badge>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-text-secondary">Total Fines</p>
            <p className="mt-1 text-xl font-semibold text-text-primary">
              {formatCurrency(rider.totalFines)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-text-secondary">Paid</p>
            <p className="mt-1 text-xl font-semibold text-success">
              {formatCurrency(rider.paidFines)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-text-secondary">Outstanding</p>
            <p className="mt-1 text-xl font-semibold text-warning">
              {formatCurrency(pending)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Contact</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <div className="flex items-center gap-2 text-text-secondary">
            <Phone className="h-4 w-4" />
            {rider.phone}
          </div>
          <div className="flex items-center gap-2 text-text-secondary">
            <CreditCard className="h-4 w-4" />
            National ID: {rider.nationalId}
          </div>
          {rider.motorcycleReg && (
            <div className="flex items-center gap-2 text-text-secondary">
              <Bike className="h-4 w-4" />
              {rider.motorcycleReg}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Fine History</CardTitle>
        </CardHeader>
        <CardContent>
          {fines.length === 0 ? (
            <p className="py-6 text-center text-text-muted">No fines recorded</p>
          ) : (
            <div className="space-y-3">
              {fines.map((fine) => (
                <div
                  key={fine.id}
                  className="flex items-center justify-between border-b border-border pb-3 last:border-0 last:pb-0"
                >
                  <div>
                    <p className="font-medium text-text-primary">
                      {fine.reason}
                    </p>
                    <p className="text-xs text-text-muted">
                      Issued {formatDate(fine.issuedAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium text-text-primary">
                      {formatCurrency(fine.amount)}
                    </p>
                    <Badge
                      variant="outline"
                      className={cn(
                        fine.status === "paid" && "border-success text-success",
                        fine.status === "pending" &&
                          "border-warning text-warning",
                      )}
                    >
                      {fine.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
