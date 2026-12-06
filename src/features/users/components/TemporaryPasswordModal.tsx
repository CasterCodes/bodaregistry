import { useState } from "react";
import { CheckCircle2, Copy, X } from "lucide-react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface TemporaryPasswordModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userName: string;
  password: string | null;
}

export function TemporaryPasswordModal({
  open,
  onOpenChange,
  userName,
  password,
}: TemporaryPasswordModalProps) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    if (!password) return;
    await navigator.clipboard.writeText(password);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setCopied(false);
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md" showCloseButton={false}>
        <DialogHeader className="-mx-4 -mt-4 rounded-t-xl border-b bg-muted/50 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[2px] bg-success/10 text-success">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <DialogTitle>Password reset</DialogTitle>
              <DialogDescription className="mt-1">
                Share this temporary password with {userName}. They must change
                it when they sign in.
              </DialogDescription>
            </div>
            <DialogClose asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Close">
                <X className="h-4 w-4" />
              </Button>
            </DialogClose>
          </div>
        </DialogHeader>

        <div className="rounded-[2px] border border-border bg-background p-4">
          <p className="mb-2 text-xs text-text-muted">Temporary password</p>
          <p className="break-all font-mono text-lg tracking-wide text-text-primary">
            {password ?? "—"}
          </p>
        </div>

        <Button type="button" variant="outline" onClick={copy}>
          <Copy className="mr-2 h-4 w-4" />
          {copied ? "Copied" : "Copy temporary password"}
        </Button>

        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
