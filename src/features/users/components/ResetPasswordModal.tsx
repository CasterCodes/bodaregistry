import { KeyRound, Loader2, ShieldAlert, X } from "lucide-react";
import { useEffect, useState } from "react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  type AppUser,
  type ResetPasswordResult,
  usersService,
} from "@/features/users/services/users";
import { normalizeAppError } from "@/shared/services/ipc";

interface ResetPasswordModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: AppUser | null;
  onReset: (result: ResetPasswordResult) => void;
}

export function ResetPasswordModal({
  open,
  onOpenChange,
  user,
  onReset,
}: ResetPasswordModalProps) {
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setPassword("");
    setError(null);
  }, [open]);

  const submit = async () => {
    if (!user || !password) {
      setError("Enter your administrator password.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const result = await usersService.resetPassword(user.id, password);
      onReset(result);
      onOpenChange(false);
    } catch (cause) {
      setError(normalizeAppError(cause).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" showCloseButton={false}>
        <DialogHeader className="-mx-4 -mt-4 rounded-t-xl border-b bg-muted/50 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[2px] bg-warning/10 text-warning">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <DialogTitle>Confirm password reset</DialogTitle>
              <DialogDescription className="mt-1">
                Enter your own administrator password before resetting{" "}
                {user?.displayName ?? "this user"}'s password.
              </DialogDescription>
            </div>
            <DialogClose asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Close">
                <X className="h-4 w-4" />
              </Button>
            </DialogClose>
          </div>
        </DialogHeader>

        <div className="space-y-1.5">
          <Label htmlFor="admin-current-password">Your current password</Label>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <Input
              id="admin-current-password"
              type="password"
              autoComplete="current-password"
              autoFocus
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") void submit();
              }}
              className="pl-9"
            />
          </div>
          <p className="text-xs text-text-muted">
            This confirms that the password reset was authorised by an
            administrator.
          </p>
        </div>

        {error && (
          <div className="rounded-[2px] border border-danger/20 bg-danger/10 p-3 text-sm text-danger">
            {error}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={saving || !password}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Reset password
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
