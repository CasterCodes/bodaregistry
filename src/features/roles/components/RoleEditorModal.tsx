import { Loader2, ShieldCheck, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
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
import { Textarea } from "@/components/ui/textarea";
import {
  type Permission,
  type Role,
  rolesService,
} from "@/features/roles/services/roles";
import { normalizeAppError } from "@/shared/services/ipc";

interface RoleEditorModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: Role | null;
  permissions: Permission[];
  onSaved: () => void;
}

export function RoleEditorModal({
  open,
  onOpenChange,
  role,
  permissions,
  onSaved,
}: RoleEditorModalProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(role?.name ?? "");
    setDescription(role?.description ?? "");
    setSelected(new Set(role?.permissions ?? []));
    setError(null);
  }, [open, role]);

  const grouped = useMemo(() => {
    const groups = new Map<string, Permission[]>();
    for (const permission of permissions) {
      const values = groups.get(permission.group) ?? [];
      values.push(permission);
      groups.set(permission.group, values);
    }
    return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [permissions]);

  const allSelected =
    permissions.length > 0 && selected.size === permissions.length;

  const togglePermission = (code: string, checked: boolean) => {
    setSelected((current) => {
      const next = new Set(current);
      if (checked) next.add(code);
      else next.delete(code);
      return next;
    });
  };

  const toggleGroup = (values: Permission[], checked: boolean) => {
    setSelected((current) => {
      const next = new Set(current);
      for (const permission of values) {
        if (checked) next.add(permission.code);
        else next.delete(permission.code);
      }
      return next;
    });
  };

  const save = async () => {
    if (!name.trim()) {
      setError("Enter a role name.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const request = {
        name: name.trim(),
        description: description.trim() || null,
        permissions: Array.from(selected).sort(),
      };
      if (role) {
        await rolesService.update(role.id, request);
        toast.success("Role updated.");
      } else {
        await rolesService.create(request);
        toast.success("Role created.");
      }
      onSaved();
      onOpenChange(false);
    } catch (cause) {
      const appError = normalizeAppError(cause);
      setError(appError.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex max-h-[90vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl"
        showCloseButton={false}
      >
        <DialogHeader className="shrink-0 rounded-t-xl border-b bg-muted/50 px-4 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[2px] bg-primary/10 text-primary">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <DialogTitle>{role ? "Edit role" : "Create role"}</DialogTitle>
              <DialogDescription className="mt-1">
                {role
                  ? `Update ${role.name} and its permission set.`
                  : "Create a custom role from the fixed permission catalog."}
              </DialogDescription>
            </div>
            <DialogClose asChild>
              <Button variant="ghost" size="icon-sm" aria-label="Close">
                <X className="h-4 w-4" />
              </Button>
            </DialogClose>
          </div>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="role-name">Role name *</Label>
              <Input
                id="role-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Treasurer"
                autoFocus
              />
              {role && (
                <p className="text-xs text-text-muted">
                  Code: <span className="font-mono">{role.code}</span>
                </p>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="role-description">Description</Label>
              <Textarea
                id="role-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What this role is responsible for"
                rows={2}
                className="resize-none"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-medium text-text-primary">
                  Permissions
                </h3>
                <p className="text-xs text-text-muted">
                  {selected.size} of {permissions.length} selected
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setSelected(
                      allSelected
                        ? new Set()
                        : new Set(
                            permissions.map((permission) => permission.code),
                          ),
                    )
                  }
                >
                  {allSelected ? "Clear all" : "Select all"}
                </Button>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {grouped.map(([group, values]) => {
                const selectedInGroup = values.filter((permission) =>
                  selected.has(permission.code),
                ).length;
                const groupAll = selectedInGroup === values.length;
                return (
                  <div
                    key={group}
                    className="rounded-[2px] border border-border bg-background p-3"
                  >
                    <div className="mb-2 flex items-center justify-between gap-2 border-b border-border pb-2">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                          {group}
                        </span>
                        <Badge variant="outline" className="text-[10px]">
                          {selectedInGroup}/{values.length}
                        </Badge>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => toggleGroup(values, !groupAll)}
                      >
                        {groupAll ? "Clear" : "All"}
                      </Button>
                    </div>
                    <div className="space-y-1.5">
                      {values.map((permission) => (
                        <div
                          key={permission.code}
                          className="flex items-start gap-2"
                        >
                          <Checkbox
                            id={`permission-${permission.code}`}
                            checked={selected.has(permission.code)}
                            onCheckedChange={(checked) =>
                              togglePermission(
                                permission.code,
                                checked === true,
                              )
                            }
                            className="mt-0.5"
                          />
                          <label
                            htmlFor={`permission-${permission.code}`}
                            className="cursor-pointer text-sm leading-5 text-text-secondary"
                          >
                            {permission.label}
                            <span className="ml-1 font-mono text-[10px] text-text-muted">
                              {permission.code}
                            </span>
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="rounded-[2px] border border-danger/20 bg-danger/10 p-3 text-sm text-danger">
              {error}
            </div>
          )}
        </div>

        <DialogFooter className="mx-0 mb-0 shrink-0 rounded-b-xl border-t px-4 py-4">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {role ? "Save role" : "Create role"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
