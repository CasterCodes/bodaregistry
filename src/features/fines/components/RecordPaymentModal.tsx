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
import { PAYMENT_METHODS } from "@/shared/lib/constants";
import { formatCurrency } from "@/shared/lib/utils";
import { Loader2 } from "lucide-react";
import { Fine } from "@/types";

const paymentSchema = z.object({
  amount: z.number().min(1, "Amount is required"),
  paymentMethod: z.enum(["cash", "mpesa"]),
  reference: z.string().optional(),
  notes: z.string().optional(),
});

type PaymentFormData = z.infer<typeof paymentSchema>;

interface RecordPaymentModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fine: Fine;
}

export function RecordPaymentModal({
  open,
  onOpenChange,
  fine,
}: RecordPaymentModalProps) {
  const { recordPayment, isLoading } = useFineStore();
  const [error, setError] = useState<string | null>(null);

  const form = useForm<PaymentFormData>({
    resolver: zodResolver(paymentSchema),
    defaultValues: {
      amount: fine.amount,
      paymentMethod: "cash",
      reference: "",
      notes: "",
    },
  });

  const onSubmit = async (data: PaymentFormData) => {
    try {
      setError(null);

      await recordPayment({
        fineId: fine.id,
        amount: data.amount,
        receivedBy: "Treasurer",
        paymentMethod: data.paymentMethod,
        reference: data.reference,
        notes: data.notes,
      });

      form.reset();
      onOpenChange(false);
    } catch (err) {
      setError("Failed to record payment. Please try again.");
    }
  };

  const paymentMethod = form.watch("paymentMethod");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Record Payment</DialogTitle>
          <DialogDescription>
            Record payment for fine issued to {fine.riderName}
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            {/* Fine Details */}
            <div className="bg-background p-3 rounded-lg space-y-2">
              <div className="flex justify-between">
                <span className="text-sm text-text-secondary">Rider:</span>
                <span className="text-sm font-medium">{fine.riderName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-text-secondary">Reason:</span>
                <span className="text-sm font-medium">{fine.reason}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm text-text-secondary">
                  Fine Amount:
                </span>
                <span className="text-sm font-medium text-warning">
                  {formatCurrency(fine.amount)}
                </span>
              </div>
            </div>

            <FormField
              control={form.control}
              name="amount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Amount Received *</FormLabel>
                  <FormControl>
                    <Input
                      type="number"
                      min={1}
                      max={fine.amount}
                      {...field}
                      onChange={(e) => field.onChange(Number(e.target.value))}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="paymentMethod"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Payment Method *</FormLabel>
                  <Select
                    onValueChange={field.onChange}
                    defaultValue={field.value}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select payment method" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {PAYMENT_METHODS.map((method) => (
                        <SelectItem key={method.value} value={method.value}>
                          {method.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            {paymentMethod === "mpesa" && (
              <FormField
                control={form.control}
                name="reference"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>M-Pesa Reference</FormLabel>
                    <FormControl>
                      <Input placeholder="e.g., MPESA123456" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            )}

            <FormField
              control={form.control}
              name="notes"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Notes (Optional)</FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Any additional notes..."
                      className="resize-none"
                      rows={2}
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
                    Recording...
                  </>
                ) : (
                  "Record Payment"
                )}
              </Button>
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
