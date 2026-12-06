import { CheckCircle2, Copy, Loader2, UserPlus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Role } from "@/features/roles/services/roles";
import { usersService } from "@/features/users/services/users";
import { normalizeAppError } from "@/shared/services/ipc";

interface CreateUserModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  roles: Role[];
  onCreated: () => void;
}

export function CreateUserModal({
  open,
  onOpenChange,
  roles,
  onCreated,
}: CreateUserModalProps) {
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [roleIds, setRoleIds] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [temporaryPassword, setTemporaryPassword] = useState<string | null>(
    null,
  );
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) return;
    setUsername("");
    setDisplayName("");
    setRoleIds(new Set());
    setError(null);
    setTemporaryPassword(null);
    setCopied(false);
  }, [open]);

  const toggleRole = (roleId: string, checked: boolean) => {
    setRoleIds((current) => {
      const next = new Set(current);
      if (checked) next.add(roleId);
      else next.delete(roleId);
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const result = await usersService.create({
        username: username.trim(),
        displayName: displayName.trim(),
        roleIds: Array.from(roleIds),
      });
      setTemporaryPassword(result.temporaryPassword);
      toast.success("User created.");
      onCreated();
    } catch (cause) {
      setError(normalizeAppError(cause).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl" showCloseButton={false}>
        <DialogHeader className="-mx-4 -mt-4 rounded-t-xl border-b bg-muted/50 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[2px] bg-primary/10 text-primary">
              <UserPlus className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <DialogTitle>Add user</DialogTitle>
              <DialogDescription className="mt-1">
                Create a login account and assign at least one role.
              </DialogDescription>
            </div>
            <DialogClose asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Close">
                <X className="h-4 w-4" />
              </Button>
            </DialogClose>
          </div>
        </DialogHeader>

        {temporaryPassword ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-[2px] border border-success/30 bg-success/10 p-4">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" />
              <div>
                <p className="font-medium text-text-primary">
                  User account created
                </p>
                <p className="mt-1 text-xs text-text-secondary">
                  Share this temporary password with {displayName}. They must
                  change it when they sign in.
                </p>
              </div>
            </div>
            <div className="rounded-[2px] border border-border bg-background p-4">
              <p className="mb-2 text-xs text-text-muted">Temporary password</p>
              <p className="break-all font-mono text-lg tracking-wide text-text-primary">
                {temporaryPassword}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="w-full"
              onClick={async () => {
                await navigator.clipboard.writeText(temporaryPassword);
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1500);
              }}
            >
              <Copy className="mr-2 h-4 w-4" />
              {copied ? "Copied" : "Copy temporary password"}
            </Button>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="user-display-name">Full name *</Label>
                <Input
                  id="user-display-name"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  placeholder="Jane Wanjiku"
                  autoFocus
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="user-username">Username *</Label>
                <Input
                  id="user-username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  placeholder="jwanjiku"
                  autoComplete="off"
                />
              </div>
            </div>

            <div className="space-y-2">
              <div>
                <h3 className="text-sm font-medium text-text-primary">
                  Roles *
                </h3>
                <p className="text-xs text-text-muted">
                  Select the roles this user should hold in the association.
                </p>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {roles.map((role) => (
                  <div
                    key={role.id}
                    className="flex items-start gap-2 rounded-[2px] border border-border bg-background p-3"
                  >
                    <Checkbox
                      id={`create-user-role-${role.id}`}
                      checked={roleIds.has(role.id)}
                      onCheckedChange={(checked) =>
                        toggleRole(role.id, checked === true)
                      }
                      className="mt-0.5"
                    />
                    <label
                      htmlFor={`create-user-role-${role.id}`}
                      className="cursor-pointer"
                    >
                      <span className="block text-sm font-medium text-text-primary">
                        {role.name}
                      </span>
                      <span className="block text-xs text-text-muted">
                        {role.permissions.length} permissions
                      </span>
                    </label>
                  </div>
                ))}
                {roles.length === 0 && (
                  <p className="rounded-[2px] border border-border bg-background p-3 text-xs text-text-muted">
                    No roles are available yet.
                  </p>
                )}
              </div>
            </div>

            {error && (
              <div className="rounded-[2px] border border-danger/20 bg-danger/10 p-3 text-sm text-danger">
                {error}
              </div>
            )}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {temporaryPassword ? "Done" : "Cancel"}
          </Button>
          {!temporaryPassword && (
            <Button onClick={save} disabled={saving}>
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create user
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
