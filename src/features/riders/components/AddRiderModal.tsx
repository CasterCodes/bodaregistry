import { zodResolver } from "@hookform/resolvers/zod";
import {
  Bike,
  CreditCard,
  Hash,
  Loader2,
  Mail,
  MapPin,
  Phone,
  ShieldAlert,
  Tag,
  UserPlus,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { StageCombobox } from "@/features/stages/components/StageCombobox";
import { Button } from "@/components/ui/button";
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
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { validateNationalId, validatePhone } from "@/shared/lib/utils";
import { useAppStore } from "@/shared/state/appStore";
import { useMotorcycleStore } from "@/features/motorcycles/store/motorcycleStore";
import { useRiderStore } from "@/features/riders/store/riderStore";

const riderSchema = z
  .object({
    firstName: z.string().min(2, "First name must be at least 2 characters"),
    lastName: z.string().min(2, "Last name must be at least 2 characters"),
    phone: z.string().refine(validatePhone, "Invalid phone number format"),
    nationalId: z.string().refine(validateNationalId, "Invalid national ID"),
    stageId: z.string().min(1, "Please select a stage"),
    email: z.string().email("Invalid email").optional().or(z.literal("")),
    emergencyContact: z.string().optional(),
    motorcycleRegistered: z.boolean(),
    motorcycleReg: z.string().optional(),
    registrationNumber: z.string().optional(),
    stickerNumber: z.string().optional(),
    makeModel: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.motorcycleRegistered) {
      if (!data.motorcycleReg?.trim()) {
        ctx.addIssue({
          code: "custom",
          path: ["motorcycleReg"],
          message: "Enter the existing motorcycle registration number",
        });
      }
      return;
    }

    if (!data.registrationNumber?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["registrationNumber"],
        message: "Enter the motorcycle registration number",
      });
    }
    if (!data.stickerNumber?.trim()) {
      ctx.addIssue({
        code: "custom",
        path: ["stickerNumber"],
        message: "Enter the motorcycle sticker number",
      });
    }
  });

type RiderFormData = z.infer<typeof riderSchema>;

interface AddRiderModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const INITIAL_VALUES: RiderFormData = {
  firstName: "",
  lastName: "",
  phone: "",
  nationalId: "",
  stageId: "",
  email: "",
  emergencyContact: "",
  motorcycleRegistered: true,
  motorcycleReg: "",
  registrationNumber: "",
  stickerNumber: "",
  makeModel: "",
};

export function AddRiderModal({ open, onOpenChange }: AddRiderModalProps) {
  const { stages, currentStage } = useAppStore();
  const { addRider, isLoading: isSavingRider } = useRiderStore();
  const { addMotorcycle, isLoading: isSavingMotorcycle } = useMotorcycleStore();
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(0);

  const form = useForm<RiderFormData>({
    resolver: zodResolver(riderSchema),
    defaultValues: {
      ...INITIAL_VALUES,
      stageId: currentStage?.id || "",
    },
  });

  const motorcycleRegistered = form.watch("motorcycleRegistered");
  const stepLabels = motorcycleRegistered
    ? ["Rider details", "Stage & ownership"]
    : ["Rider details", "Stage & ownership", "Register bike"];

  useEffect(() => {
    if (!open) return;
    form.reset({
      ...INITIAL_VALUES,
      stageId: currentStage?.id || "",
    });
    setError(null);
    setStep(0);
  }, [currentStage?.id, form, open]);

  const onSubmit = async (data: RiderFormData) => {
    try {
      setError(null);
      const selectedStage = stages.find((stage) => stage.id === data.stageId);
      const stageName = selectedStage?.name || "";
      const registrationNumber = data.motorcycleRegistered
        ? data.motorcycleReg?.trim().toUpperCase()
        : data.registrationNumber?.trim().toUpperCase();

      const rider = await addRider({
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone,
        nationalId: data.nationalId,
        stageId: data.stageId,
        stageName,
        email: data.email,
        emergencyContact: data.emergencyContact,
        motorcycleReg: registrationNumber,
        status: "active",
      });

      if (!data.motorcycleRegistered && registrationNumber) {
        await addMotorcycle({
          registrationNumber,
          stickerNumber: data.stickerNumber?.trim().toUpperCase() || "",
          makeModel: data.makeModel?.trim() || undefined,
          stageId: data.stageId,
          stageName,
          riderId: rider.id,
          riderName: `${rider.firstName} ${rider.lastName}`,
          riderIsOwner: true,
          ownerName: `${rider.firstName} ${rider.lastName}`,
        });
      }

      form.reset();
      setStep(0);
      onOpenChange(false);
    } catch {
      setError("Failed to add rider. Please try again.");
    }
  };

  const handleNext = async () => {
    if (step === 0) {
      const valid = await form.trigger([
        "firstName",
        "lastName",
        "phone",
        "nationalId",
        "email",
        "emergencyContact",
      ]);
      if (valid) setStep(1);
      return;
    }

    const valid = await form.trigger([
      "stageId",
      "motorcycleRegistered",
      "motorcycleReg",
    ]);
    if (!valid) return;

    if (motorcycleRegistered) {
      await form.handleSubmit(onSubmit)();
    } else {
      setStep(2);
    }
  };

  const isLastStep = step === stepLabels.length - 1;
  const isSaving = isSavingRider || isSavingMotorcycle;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl" showCloseButton={false}>
        <DialogHeader className="-mx-4 -mt-4 rounded-t-xl border-b bg-muted/50 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[2px] bg-primary/10 text-primary">
              <UserPlus className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <DialogTitle>Register New Rider</DialogTitle>
              <DialogDescription className="mt-1">
                Add rider details and record whether their motorcycle is already
                registered.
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
              <section className="space-y-4">
                <div className="flex items-center gap-2 border-b border-border pb-2">
                  <UserPlus className="h-4 w-4 text-primary" />
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                    Personal details
                  </h3>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="firstName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>First Name *</FormLabel>
                        <FormControl>
                          <Input placeholder="John" autoFocus {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="lastName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Last Name *</FormLabel>
                        <FormControl>
                          <Input placeholder="Kamau" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Phone Number *</FormLabel>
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
                    name="nationalId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>National ID *</FormLabel>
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
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email (Optional)</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                            <Input
                              type="email"
                              placeholder="john@example.com"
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
                    name="emergencyContact"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Emergency Contact (Optional)</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <ShieldAlert className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                            <Input
                              placeholder="+254..."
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
              <section className="space-y-4">
                <div className="flex items-center gap-2 border-b border-border pb-2">
                  <MapPin className="h-4 w-4 text-primary" />
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                    Stage and motorcycle ownership
                  </h3>
                </div>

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
                  name="motorcycleRegistered"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>
                        Is the rider's motorcycle already registered?
                      </FormLabel>
                      <FormControl>
                        <RadioGroup
                          value={field.value ? "yes" : "no"}
                          onValueChange={(value) =>
                            field.onChange(value === "yes")
                          }
                          className="grid gap-2 sm:grid-cols-2"
                        >
                          <label
                            htmlFor="motorcycle-registered-yes"
                            className="flex cursor-pointer items-start gap-3 rounded-[2px] border border-border bg-background p-3"
                          >
                            <RadioGroupItem
                              id="motorcycle-registered-yes"
                              value="yes"
                              className="mt-0.5"
                            />
                            <span>
                              <span className="block text-sm font-medium text-text-primary">
                                Yes, already registered
                              </span>
                              <span className="mt-0.5 block text-xs text-text-secondary">
                                Link the existing registration number.
                              </span>
                            </span>
                          </label>

                          <label
                            htmlFor="motorcycle-registered-no"
                            className="flex cursor-pointer items-start gap-3 rounded-[2px] border border-border bg-background p-3"
                          >
                            <RadioGroupItem
                              id="motorcycle-registered-no"
                              value="no"
                              className="mt-0.5"
                            />
                            <span>
                              <span className="block text-sm font-medium text-text-primary">
                                No, register it now
                              </span>
                              <span className="mt-0.5 block text-xs text-text-secondary">
                                Add the motorcycle and sticker details next.
                              </span>
                            </span>
                          </label>
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {motorcycleRegistered && (
                  <FormField
                    control={form.control}
                    name="motorcycleReg"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Existing Registration Number *</FormLabel>
                        <FormControl>
                          <div className="relative">
                            <Bike className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                            <Input
                              placeholder="KMD 123F"
                              className="pl-9 font-mono uppercase"
                              {...field}
                            />
                          </div>
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                )}
              </section>
            )}

            {step === 2 && !motorcycleRegistered && (
              <section className="space-y-4">
                <div className="flex items-center gap-2 border-b border-border pb-2">
                  <Bike className="h-4 w-4 text-primary" />
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                    New motorcycle details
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

                <p className="rounded-[2px] border border-border bg-background p-3 text-xs text-text-secondary">
                  The rider will be recorded as the motorcycle owner.
                </p>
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
                <Button type="submit" disabled={isSaving}>
                  {isSaving ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Registering...
                    </>
                  ) : (
                    "Register Rider"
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
