import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, ShieldCheck, X } from "lucide-react";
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
import { Checkbox } from "@/components/ui/checkbox";
import { normalizeAppError } from "@/shared/services/ipc";
import { type Role } from "@/features/roles/services/roles";
import { type AppUser, usersService } from "@/features/users/services/users";

interface ManageUserRolesModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: AppUser | null;
  roles: Role[];
  onSaved: () => void;
}

export function ManageUserRolesModal({
  open,
  onOpenChange,
  user,
  roles,
  onSaved,
}: ManageUserRolesModalProps) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !user) return;
    setSelected(new Set(user.roles.map((role) => role.roleId)));
    setError(null);
  }, [open, user]);

  const toggleRole = (roleId: string, checked: boolean) => {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(roleId);
      else next.delete(roleId);
      return next;
    });
  };

  const save = async () => {
    if (!user) return;
    setSaving(true);
    setError(null);
    try {
      await usersService.setRoles(user.id, Array.from(selected));
      toast.success("Role assignments updated.");
      onSaved();
      onOpenChange(false);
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
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <DialogTitle>Manage roles</DialogTitle>
              <DialogDescription className="mt-1">
                {user
                  ? `Choose the association roles for ${user.displayName}.`
                  : "Choose roles."}
              </DialogDescription>
            </div>
            <DialogClose asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Close">
                <X className="h-4 w-4" />
              </Button>
            </DialogClose>
          </div>
        </DialogHeader>

        <div className="space-y-2">
          {roles.map((role) => (
            <div
              key={role.id}
              className="flex items-start gap-2 rounded-[2px] border border-border bg-background p-3"
            >
              <Checkbox
                id={`manage-role-${role.id}`}
                checked={selected.has(role.id)}
                onCheckedChange={(checked) =>
                  toggleRole(role.id, checked === true)
                }
                className="mt-0.5"
              />
              <label
                htmlFor={`manage-role-${role.id}`}
                className="cursor-pointer"
              >
                <span className="block text-sm font-medium text-text-primary">
                  {role.name}
                  {role.isBuiltin && (
                    <span className="ml-2 text-[10px] font-normal uppercase tracking-wide text-text-muted">
                      built-in
                    </span>
                  )}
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

        {error && (
          <div className="rounded-[2px] border border-danger/20 bg-danger/10 p-3 text-sm text-danger">
            {error}
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving || selected.size === 0}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save roles
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
