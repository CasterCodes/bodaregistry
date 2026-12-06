import { useState } from "react";
import { useAppStore } from "@/shared/state/appStore";
import { useRiderStore } from "@/features/riders/store/riderStore";
import { Stage } from "@/types";
import { generateId } from "@/shared/lib/utils";
import { cn } from "@/shared/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { MapPin, Plus, Edit, Trash2, Users, Check } from "lucide-react";

export default function Stages() {
  const {
    stages,
    currentStage,
    organization,
    setCurrentStage,
    addStage,
    updateStage,
    removeStage,
  } = useAppStore();
  const { riders } = useRiderStore();

  const [showDialog, setShowDialog] = useState(false);
  const [editing, setEditing] = useState<Stage | null>(null);
  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const countFor = (stageId: string) =>
    riders.filter((r) => r.stageId === stageId).length;

  const openAdd = () => {
    setEditing(null);
    setName("");
    setLocation("");
    setError(null);
    setShowDialog(true);
  };

  const openEdit = (stage: Stage) => {
    setEditing(stage);
    setName(stage.name);
    setLocation(stage.location ?? "");
    setError(null);
    setShowDialog(true);
  };

  const save = () => {
    if (!name.trim()) {
      setError("Please enter a stage name.");
      return;
    }
    const now = new Date().toISOString();
    if (editing) {
      updateStage(editing.id, {
        name: name.trim(),
        location: location.trim() || undefined,
        updatedAt: now,
      });
    } else {
      addStage({
        id: generateId(),
        name: name.trim(),
        location: location.trim() || undefined,
        centerId: organization?.id ?? "",
        riderCount: 0,
        createdAt: now,
        updatedAt: now,
      });
    }
    setShowDialog(false);
  };

  const confirmDelete = () => {
    if (deletingId) {
      removeStage(deletingId);
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">Stages</h1>
          <p className="mt-1 text-sm text-text-secondary">
            Places where your riders operate
          </p>
        </div>
        <Button onClick={openAdd}>
          <Plus className="mr-2 h-4 w-4" />
          Add stage
        </Button>
      </div>

      {stages.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
            <MapPin className="h-8 w-8 text-text-muted" />
            <p className="text-text-secondary">No stages yet</p>
            <Button onClick={openAdd}>
              <Plus className="mr-2 h-4 w-4" />
              Add your first stage
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {stages.map((stage) => {
            const isCurrent = currentStage?.id === stage.id;
            return (
              <Card
                key={stage.id}
                className={cn(isCurrent && "border-primary ring-1 ring-primary")}
              >
                <CardContent className="p-5">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-[2px] bg-primary/10">
                        <MapPin className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium text-text-primary">
                          {stage.name}
                        </p>
                        <p className="text-xs text-text-muted">
                          {stage.location || "No location"}
                        </p>
                      </div>
                    </div>
                    {isCurrent && (
                      <span className="rounded-[2px] bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                        Current
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex items-center gap-1 text-sm text-text-secondary">
                    <Users className="h-4 w-4" />
                    {countFor(stage.id)} riders
                  </div>

                  <div className="mt-4 flex items-center gap-2">
                    <Button
                      size="sm"
                      variant={isCurrent ? "default" : "outline"}
                      onClick={() => setCurrentStage(stage)}
                      className="flex-1"
                    >
                      <Check className="mr-1 h-3.5 w-3.5" />
                      {isCurrent ? "Selected" : "Select"}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => openEdit(stage)}
                    >
                      <Edit className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setDeletingId(stage.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-danger" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add / edit dialog */}
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit stage" : "Add stage"}</DialogTitle>
            <DialogDescription>
              {editing
                ? "Update the stage details below."
                : "Create a new stage under your association."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Stage name *</Label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Kondele Stage"
              />
            </div>
            <div className="space-y-1.5">
              <Label>Location (optional)</Label>
              <Input
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Near the main bus terminal"
              />
            </div>
            {error && (
              <p className="rounded-[2px] bg-danger/10 px-3 py-2 text-sm text-danger">
                {error}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>
              Cancel
            </Button>
            <Button onClick={save}>{editing ? "Save changes" : "Add stage"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <Dialog
        open={!!deletingId}
        onOpenChange={() => setDeletingId(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete stage</DialogTitle>
            <DialogDescription>
              Are you sure you want to delete this stage? This cannot be undone.
              Riders in this stage will need to be moved.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeletingId(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={confirmDelete}>
              Delete stage
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
