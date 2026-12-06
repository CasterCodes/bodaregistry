import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useFineStore } from "@/features/fines/store/fineStore";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { FINE_REASONS } from "@/shared/lib/constants";
import { formatCurrency } from "@/shared/lib/utils";
import { Loader2, Calendar } from "lucide-react";
import { Rider } from "@/types";

const fineSchema = z.object({
  amount: z.number().min(100, "Minimum fine amount is KES 100"),
  reason: z.string().min(1, "Please select a reason"),
  dueDate: z.string().min(1, "Please select a due date"),
  notes: z.string().optional(),
});

type FineFormData = z.infer<typeof fineSchema>;

interface IssueFineModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  rider: Rider;
}

export function IssueFineModal({
  open,
  onOpenChange,
  rider,
}: IssueFineModalProps) {
  const { issueFine, isLoading } = useFineStore();
  const [error, setError] = useState<string | null>(null);

  const form = useForm<FineFormData>({
    resolver: zodResolver(fineSchema),
    defaultValues: {
      amount: 500,
      reason: "",
      dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        .toISOString()
        .split("T")[0],
      notes: "",
    },
  });

  const onSubmit = async (data: FineFormData) => {
    try {
      setError(null);

      await issueFine({
        riderId: rider.id,
        riderName: `${rider.firstName} ${rider.lastName}`,
        amount: data.amount,
        reason: data.reason,
        dueDate: new Date(data.dueDate).toISOString(),
        issuedBy: "Stage Secretary",
        notes: data.notes,
      });

      form.reset();
      onOpenChange(false);
    } catch (err) {
      setError("Failed to issue fine. Please try again.");
    }
  };

  const presetAmounts = [500, 1000, 2000, 5000];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Issue Fine</DialogTitle>
          <DialogDescription>
            Issue a fine to {rider.firstName} {rider.lastName}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Rider Info */}
            <div className="bg-background p-3 rounded-lg space-y-1">
              <p className="text-sm font-medium">
                {rider.firstName} {rider.lastName}
              </p>
              <p className="text-xs text-text-secondary">{rider.phone}</p>
              <p className="text-xs text-text-secondary">
                Stage: {rider.stageName}
              </p>
            </div>

            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Fine Amount (KES) *</FormLabel>
                  <div className="space-y-2">
                    <FormControl>
                      <Input
                        type="number"
                        min={100}
                        step={100}
                        {...field}
                        onChange={(e) => field.onChange(Number(e.target.value))}
                      />
                    </FormControl>
                    <div className="flex gap-2">
                      {presetAmounts.map((amount) => (
                        <Button
                          key={amount}
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => field.onChange(amount)}
                          className={
                            field.value === amount
                              ? "border-primary bg-primary/10"
                              : ""
                          }
                        >
                          {formatCurrency(amount)}
                        </Button>
                      ))}
                    </div>
                  </div>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="reason"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Reason *</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select reason" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {FINE_REASONS.map((reason) => (
                        <SelectItem key={reason} value={reason}>
                          {reason}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="dueDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Due Date *</FormLabel>
                  <FormControl>
                    <div className="relative">
                      <Input type="date" {...field} />
                      <Calendar className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted pointer-events-none" />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Additional Notes (Optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Any additional details..."
                      className="resize-none"
                      rows={3}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {error && (
              <div className="text-sm text-danger bg-danger/10 p-3 rounded-md">
                {error}
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Issuing...
                  </>
                ) : (
                  "Issue Fine"
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
