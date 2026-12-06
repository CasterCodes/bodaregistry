import { zodResolver } from "@hookform/resolvers/zod";
import {
  Bike,
  CreditCard,
  Hash,
  Loader2,
  MapPin,
  Phone,
  Tag,
  User,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { StageCombobox } from "@/features/stages/components/StageCombobox";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogClose,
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { validatePhone } from "@/shared/lib/utils";
import { useAppStore } from "@/shared/state/appStore";
import { useMotorcycleStore } from "@/features/motorcycles/store/motorcycleStore";
import { useRiderStore } from "@/features/riders/store/riderStore";

const UNASSIGNED = "unassigned";

const motorcycleSchema = z
  .object({
    registrationNumber: z
      .string()
      .min(3, "Enter the motorcycle registration number"),
    stickerNumber: z.string().min(1, "Enter the sticker number"),
    makeModel: z.string().optional(),
    stageId: z.string().min(1, "Please select a stage"),
    riderId: z.string(),
    riderIsOwner: z.boolean(),
    ownerName: z.string().optional(),
    ownerPhone: z.string().optional(),
    ownerNationalId: z.string().optional(),
    ownerRelationship: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    const hasRider = data.riderId !== UNASSIGNED;
    const ownerRequired = !hasRider || !data.riderIsOwner;
    if (!ownerRequired) return;

    if (!data.ownerName?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["ownerName"],
        message: "Enter the motorcycle owner's name",
      });
    }
    if (!data.ownerPhone?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["ownerPhone"],
        message: "Enter the motorcycle owner's phone number",
      });
    } else if (!validatePhone(data.ownerPhone)) {
      ctx.addIssue({
        code: "custom",
        path: ["ownerPhone"],
        message: "Invalid phone number format",
      });
    }
  });

type MotorcycleFormData = z.infer<typeof motorcycleSchema>;

interface RegisterMotorcycleModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const INITIAL_VALUES: MotorcycleFormData = {
  registrationNumber: "",
  stickerNumber: "",
  makeModel: "",
  stageId: "",
  riderId: UNASSIGNED,
  riderIsOwner: true,
  ownerName: "",
  ownerPhone: "",
  ownerNationalId: "",
  ownerRelationship: "",
};

export function RegisterMotorcycleModal({
  open,
  onOpenChange,
}: RegisterMotorcycleModalProps) {
  const { stages, currentStage } = useAppStore();
  const { riders } = useRiderStore();
  const { addMotorcycle, isLoading } = useMotorcycleStore();
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(0);

  const form = useForm<MotorcycleFormData>({
    resolver: zodResolver(motorcycleSchema),
    defaultValues: {
      ...INITIAL_VALUES,
      stageId: currentStage?.id || "",
    },
  });

  const riderId = form.watch("riderId");
  const riderIsOwner = form.watch("riderIsOwner");
  const hasRider = riderId !== UNASSIGNED;
  const needsOwner = !hasRider || !riderIsOwner;
  const stepLabels = needsOwner
    ? ["Motorcycle", "Assignment", "Owner"]
    : ["Motorcycle", "Assignment"];

  useEffect(() => {
    if (!open) return;
    form.reset({
      ...INITIAL_VALUES,
      stageId: currentStage?.id || "",
    });
    setError(null);
    setStep(0);
  }, [currentStage?.id, form, open]);

  const onSubmit = async (data: MotorcycleFormData) => {
    try {
      setError(null);
      const stage = stages.find((item) => item.id === data.stageId);
      const rider = riders.find((item) => item.id === data.riderId);
      const riderName = rider
        ? `${rider.firstName} ${rider.lastName}`
        : undefined;
      const ownerRequired = !rider || !data.riderIsOwner;

      await addMotorcycle({
        registrationNumber: data.registrationNumber.trim().toUpperCase(),
        stickerNumber: data.stickerNumber.trim().toUpperCase(),
        makeModel: data.makeModel?.trim() || undefined,
        stageId: data.stageId,
        stageName: stage?.name,
        riderId: rider?.id,
        riderName,
        riderIsOwner: rider ? data.riderIsOwner : false,
        ownerName: ownerRequired ? data.ownerName?.trim() : riderName,
        ownerPhone: ownerRequired ? data.ownerPhone?.trim() : undefined,
        ownerNationalId: ownerRequired
          ? data.ownerNationalId?.trim() || undefined
          : undefined,
        ownerRelationship: ownerRequired
          ? data.ownerRelationship?.trim() || undefined
          : undefined,
      });

      form.reset();
      setStep(0);
      onOpenChange(false);
    } catch {
      setError("Failed to register motorcycle. Please try again.");
    }
  };

  const handleNext = async () => {
    if (step === 0) {
      const valid = await form.trigger([
        "registrationNumber",
        "stickerNumber",
        "makeModel",
      ]);
      if (valid) setStep(1);
      return;
    }

    const valid = await form.trigger(["stageId", "riderId", "riderIsOwner"]);
    if (!valid) return;

    if (needsOwner) {
      setStep(2);
    } else {
      await form.handleSubmit(onSubmit)();
    }
  };

  const isLastStep = step === stepLabels.length - 1;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl" showCloseButton={false}>
        <DialogHeader className="-mx-4 -mt-4 rounded-t-xl border-b bg-muted/50 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[2px] bg-primary/10 text-primary">
              <Bike className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <DialogTitle>Register Motorcycle</DialogTitle>
              <DialogDescription className="mt-1">
                Register the motorcycle, assign its sticker number, and record
                who owns it.
              </DialogDescription>
            </div>
            <DialogClose asChild>
              <Button
                variant="ghost"
                size="icon-sm"
                className="shrink-0"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </Button>
            </DialogClose>
          </div>
        </DialogHeader>

        <div className="flex items-center gap-2 rounded-[2px] border border-border bg-background p-1">
          {stepLabels.map((label, index) => (
            <div
              key={label}
              className={`flex flex-1 items-center gap-2 rounded-[2px] px-2 py-1.5 text-xs font-medium ${
                index === step
                  ? "bg-primary/10 text-primary"
                  : index < step
                    ? "text-success"
                    : "text-text-muted"
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] ${
                  index <= step
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-text-muted"
                }`}
              >
                {index + 1}
              </span>
              <span className="truncate">{label}</span>
            </div>
          ))}
        </div>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
            {step === 0 && (
              <section className="space-y-3">
                <div className="flex items-center gap-2 border-b border-border pb-2">
                  <Bike className="h-4 w-4 text-primary" />
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                    Motorcycle details
                  </h3>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="registrationNumber"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Registration Number *</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Bike className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                            <Input
                              placeholder="KMD 123F"
                              className="pl-9 font-mono uppercase"
                              autoFocus
                              {...field}
                            />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="stickerNumber"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Sticker Number *</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Hash className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                            <Input
                              placeholder="BD-2026-001"
                              className="pl-9 font-mono uppercase"
                              {...field}
                            />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="makeModel"
                    render={({ field }) => (
                      <FormItem className="sm:col-span-2">
                        <FormLabel>Make and Model (Optional)</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Tag className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                            <Input
                              placeholder="Boxer 150"
                              className="pl-9"
                              {...field}
                            />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </section>
            )}

            {step === 1 && (
              <section className="space-y-3">
                <div className="flex items-center gap-2 border-b border-border pb-2">
                  <MapPin className="h-4 w-4 text-primary" />
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                    Assignment and ownership
                  </h3>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="stageId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Stage *</FormLabel>
                        <FormControl>
                          <StageCombobox
                            stages={stages}
                            value={field.value}
                            onChange={field.onChange}
                            placeholder="Select a stage"
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="riderId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Assigned Rider (Optional)</FormLabel>
                        <Select
                          onValueChange={field.onChange}
                          value={field.value || UNASSIGNED}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <span className="flex items-center gap-2 truncate">
                                <User className="h-4 w-4 shrink-0 text-text-muted" />
                                <SelectValue placeholder="Unassigned" />
                              </span>
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value={UNASSIGNED}>
                              Unassigned
                            </SelectItem>
                            {riders.map((rider) => (
                              <SelectItem key={rider.id} value={rider.id}>
                                {rider.firstName} {rider.lastName}
                                {rider.stageName ? ` — ${rider.stageName}` : ""}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                {hasRider ? (
                  <div className="flex items-start gap-3 rounded-[2px] border border-border bg-background p-3">
                    <Checkbox
                      id="rider-is-owner"
                      checked={riderIsOwner}
                      onCheckedChange={(checked) =>
                        form.setValue("riderIsOwner", checked === true)
                      }
                      className="mt-0.5"
                    />
                    <label htmlFor="rider-is-owner" className="cursor-pointer">
                      <span className="block text-sm font-medium text-text-primary">
                        The assigned rider owns this motorcycle
                      </span>
                      <span className="mt-0.5 block text-xs text-text-secondary">
                        Uncheck this if the motorcycle belongs to someone else.
                      </span>
                    </label>
                  </div>
                ) : (
                  <p className="rounded-[2px] border border-border bg-background p-3 text-xs text-text-secondary">
                    No rider is assigned. You will enter the motorcycle owner on
                    the next step.
                  </p>
                )}
              </section>
            )}

            {step === 2 && needsOwner && (
              <section className="space-y-3">
                <div className="flex items-center gap-2 border-b border-border pb-2">
                  <User className="h-4 w-4 text-primary" />
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                    Motorcycle owner
                  </h3>
                </div>

                <p className="text-xs text-text-secondary">
                  {hasRider
                    ? "The assigned rider is not the owner. Record the owner's details below."
                    : "No rider is assigned. Record the motorcycle owner below."}
                </p>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="ownerName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Owner Full Name *</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                            <Input
                              placeholder="Owner name"
                              className="pl-9"
                              autoFocus
                              {...field}
                            />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="ownerPhone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Owner Phone *</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                            <Input
                              placeholder="+254712345678"
                              className="pl-9"
                              {...field}
                            />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="ownerNationalId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Owner National ID (Optional)</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <CreditCard className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                            <Input
                              placeholder="12345678"
                              className="pl-9"
                              {...field}
                            />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="ownerRelationship"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Relationship to Rider (Optional)</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="Employer, relative, etc."
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              </section>
            )}

            {error && (
              <div className="rounded-[2px] border border-danger/20 bg-danger/10 p-3 text-sm text-danger">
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
              {step > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setStep((value) => value - 1)}
                >
                  Back
                </Button>
              )}
              {isLastStep ? (
                <Button type="submit" disabled={isLoading}>
                  {isLoading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Registering...
                    </>
                  ) : (
                    "Register Motorcycle"
                  )}
                </Button>
              ) : (
                <Button type="button" onClick={handleNext}>
                  Continue
                </Button>
              )}
            </DialogFooter>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
