import { useState } from "react";
import { useAppStore } from "@/shared/state/appStore";
import { useRiderStore } from "@/features/riders/store/riderStore";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import { Rider } from "@/types";

interface MoveRiderModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rider: Rider;
}

export function MoveRiderModal({
  open,
  onOpenChange,
  rider,
}: MoveRiderModalProps) {
  const { stages } = useAppStore();
  const { moveRider, isLoading } = useRiderStore();
  const [targetStageId, setTargetStageId] = useState(rider.stageId);

  const handleMove = async () => {
    const target = stages.find((s) => s.id === targetStageId);
    if (!target || target.id === rider.stageId) {
      onOpenChange(false);
      return;
    }

    await moveRider(rider.id, target.id, target.name);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Move Rider to Stage</DialogTitle>
          <DialogDescription>
            Move {rider.firstName} {rider.lastName} to a different stage.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2 py-2">
          <Label>Target Stage</Label>
          <Select value={targetStageId} onValueChange={setTargetStageId}>
            <SelectTrigger>
              <SelectValue placeholder="Select a stage" />
            </SelectTrigger>
            <SelectContent>
              {stages.map((stage) => (
                <SelectItem key={stage.id} value={stage.id}>
                  {stage.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleMove}
            disabled={isLoading || targetStageId === rider.stageId}
          >
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Moving...
              </>
            ) : (
              "Move Rider"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
