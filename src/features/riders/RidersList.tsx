import {
  AlertCircle,
  Download,
  Edit,
  MoreVertical,
  MoveRight,
  Search,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { AddRiderModal } from "@/features/riders/components/AddRiderModal";
import { IssueFineModal } from "@/features/fines/components/IssueFineModal";
import { MoveRiderModal } from "@/features/riders/components/MoveRiderModal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { RIDER_STATUS } from "@/shared/lib/constants";
import { cn, formatCurrency, formatDate, getInitials } from "@/shared/lib/utils";
import { useAppStore } from "@/shared/state/appStore";
import { useRiderStore } from "@/features/riders/store/riderStore";

export default function RidersList() {
  const navigate = useNavigate();
  const { currentStage, stages } = useAppStore();
  const { riders, deleteRider } = useRiderStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [stageFilter, setStageFilter] = useState<string>(
    currentStage?.id || "all",
  );
  const [showAddModal, setShowAddModal] = useState(false);
  const [showMoveModal, setShowMoveModal] = useState(false);
  const [showFineModal, setShowFineModal] = useState(false);
  const [selectedRiderId, setSelectedRiderId] = useState<string | null>(null);
  const [riderToDelete, setRiderToDelete] = useState<string | null>(null);

  const filteredRiders = useMemo(() => {
    return riders.filter((rider) => {
      // Stage filter
      if (stageFilter !== "all" && rider.stageId !== stageFilter) return false;

      // Status filter
      if (statusFilter !== "all" && rider.status !== statusFilter) return false;

      // Search filter
      if (searchQuery) {
        const searchLower = searchQuery.toLowerCase();
        return (
          rider.firstName.toLowerCase().includes(searchLower) ||
          rider.lastName.toLowerCase().includes(searchLower) ||
          rider.phone.includes(searchQuery) ||
          rider.nationalId.includes(searchQuery)
        );
      }

      return true;
    });
  }, [riders, stageFilter, statusFilter, searchQuery]);

  const handleDeleteRider = async () => {
    if (riderToDelete) {
      await deleteRider(riderToDelete);
      setRiderToDelete(null);
    }
  };

  const selectedRider = riders.find((r) => r.id === selectedRiderId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">Riders</h1>
          <p className="text-sm text-text-secondary mt-1">
            Manage all registered riders in your association
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">
            <Download className="mr-2 h-4 w-4" />
            Export
          </Button>
          <Button onClick={() => setShowAddModal(true)}>
            <UserPlus className="mr-2 h-4 w-4" />
            Add Rider
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm font-medium text-text-secondary">
              Total Riders
            </p>
            <p className="text-2xl font-semibold text-text-primary mt-1">
              {filteredRiders.length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm font-medium text-text-secondary">
              Active Riders
            </p>
            <p className="text-2xl font-semibold text-success mt-1">
              {filteredRiders.filter((r) => r.status === "active").length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm font-medium text-text-secondary">Suspended</p>
            <p className="text-2xl font-semibold text-danger mt-1">
              {filteredRiders.filter((r) => r.status === "suspended").length}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <Input
                placeholder="Search by name, phone, or ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>

            <Select value={stageFilter} onValueChange={setStageFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="All Stages" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Stages</SelectItem>
                {stages.map((stage) => (
                  <SelectItem key={stage.id} value={stage.id}>
                    {stage.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[150px]">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                {RIDER_STATUS.map((status) => (
                  <SelectItem key={status.value} value={status.value}>
                    {status.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {(searchQuery ||
              stageFilter !== "all" ||
              statusFilter !== "all") && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setStageFilter(currentStage?.id || "all");
                  setStatusFilter("all");
                }}
              >
                Clear Filters
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Riders Table */}
      <Card className="gap-0">
        <CardHeader>
          <CardTitle>Registered Riders</CardTitle>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Rider</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Stage</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Fines</TableHead>
                <TableHead>Joined</TableHead>
                <TableHead className="w-[50px]"></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredRiders.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-8">
                    <div className="flex flex-col items-center gap-2">
                      <Users className="h-8 w-8 text-text-muted" />
                      <p className="text-text-secondary">No riders found</p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowAddModal(true)}
                      >
                        Add Your First Rider
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                filteredRiders.map((rider) => {
                  const pendingFines = rider.totalFines - rider.paidFines;

                  return (
                    <TableRow
                      key={rider.id}
                      className="cursor-pointer hover:bg-background"
                      onClick={() => navigate(`/riders/${rider.id}`)}
                    >
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10">
                            <span className="text-sm font-medium text-primary">
                              {getInitials(rider.firstName, rider.lastName)}
                            </span>
                          </div>
                          <div>
                            <p className="font-medium text-text-primary">
                              {rider.firstName} {rider.lastName}
                            </p>
                            <p className="text-xs text-text-muted">
                              ID: {rider.nationalId}
                            </p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="text-sm">{rider.phone}</p>
                          {rider.email && (
                            <p className="text-xs text-text-muted">
                              {rider.email}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm">{rider.stageName}</span>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={cn(
                            rider.status === "active" &&
                              "border-success text-success",
                            rider.status === "suspended" &&
                              "border-danger text-danger",
                            rider.status === "inactive" &&
                              "border-border text-text-muted",
                          )}
                        >
                          {rider.status}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="text-sm font-medium">
                            {formatCurrency(rider.totalFines)}
                          </p>
                          {pendingFines > 0 && (
                            <p className="text-xs text-warning">
                              {formatCurrency(pendingFines)} pending
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="text-sm text-text-secondary">
                          {formatDate(rider.joinedAt)}
                        </span>
                      </TableCell>
                      <TableCell onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuLabel>Actions</DropdownMenuLabel>
                            <DropdownMenuItem
                              onClick={() => navigate(`/riders/${rider.id}`)}
                            >
                              <Edit className="mr-2 h-4 w-4" />
                              View Details
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                setSelectedRiderId(rider.id);
                                setShowFineModal(true);
                              }}
                            >
                              <AlertCircle className="mr-2 h-4 w-4" />
                              Issue Fine
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => {
                                setSelectedRiderId(rider.id);
                                setShowMoveModal(true);
                              }}
                            >
                              <MoveRight className="mr-2 h-4 w-4" />
                              Move to Stage
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-danger"
                              onClick={() => setRiderToDelete(rider.id)}
                            >
                              <Trash2 className="mr-2 h-4 w-4" />
                              Delete Rider
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Modals */}
      <AddRiderModal open={showAddModal} onOpenChange={setShowAddModal} />

      {selectedRider && (
        <>
          <MoveRiderModal
            open={showMoveModal}
            onOpenChange={setShowMoveModal}
            rider={selectedRider}
          />

          <IssueFineModal
            open={showFineModal}
            onOpenChange={setShowFineModal}
            rider={selectedRider}
          />
        </>
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={!!riderToDelete}
        onOpenChange={() => setRiderToDelete(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete Rider</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this rider? This action cannot be
              undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRiderToDelete(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDeleteRider}>
              Delete Rider
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
