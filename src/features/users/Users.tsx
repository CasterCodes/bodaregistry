import {
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  Power,
  ShieldCheck,
  Trash2,
  UserCog,
  UserPlus,
  Users as UsersIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RoleEditorModal } from "@/features/roles/components/RoleEditorModal";
import {
  type Permission,
  type Role,
  rolesService,
} from "@/features/roles/services/roles";
import { CreateUserModal } from "@/features/users/components/CreateUserModal";
import { ManageUserRolesModal } from "@/features/users/components/ManageUserRolesModal";
import { ResetPasswordModal } from "@/features/users/components/ResetPasswordModal";
import { TemporaryPasswordModal } from "@/features/users/components/TemporaryPasswordModal";
import {
  type AppUser,
  type ResetPasswordResult,
  usersService,
} from "@/features/users/services/users";
import { normalizeAppError } from "@/shared/services/ipc";
import { useAppStore } from "@/shared/state/appStore";

export default function Users() {
  const session = useAppStore((state) => state.session);
  const can = (permission: string) =>
    session?.permissions.includes(permission) ?? false;

  const [tab, setTab] = useState("users");
  const [users, setUsers] = useState<AppUser[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [manageUser, setManageUser] = useState<AppUser | null>(null);
  const [roleEditorOpen, setRoleEditorOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [resettingUser, setResettingUser] = useState<AppUser | null>(null);
  const [resetResult, setResetResult] = useState<{
    userName: string;
    password: string;
  } | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextUsers, nextRoles, nextPermissions] = await Promise.all([
        usersService.list(),
        rolesService.list(),
        rolesService.permissions(),
      ]);
      setUsers(nextUsers);
      setRoles(nextRoles);
      setPermissions(nextPermissions);
    } catch (cause) {
      setError(normalizeAppError(cause).message);
    } finally {
      setLoading(false);
    }
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: load runs once on mount
  useEffect(() => {
    void load();
  }, []);

  const openCreateRole = () => {
    setEditingRole(null);
    setRoleEditorOpen(true);
  };

  const openEditRole = (role: Role) => {
    setEditingRole(role);
    setRoleEditorOpen(true);
  };

  const toggleUserStatus = async (user: AppUser) => {
    setBusyUserId(user.id);
    try {
      if (user.status === "active") {
        await usersService.deactivate(user.id);
        toast.success(`${user.displayName} deactivated.`);
      } else {
        await usersService.update(user.id, {
          displayName: user.displayName,
          status: "active",
        });
        toast.success(`${user.displayName} activated.`);
      }
      await load();
    } catch (cause) {
      toast.error(normalizeAppError(cause).message);
    } finally {
      setBusyUserId(null);
    }
  };

  const handlePasswordReset = async (result: ResetPasswordResult) => {
    setResetResult({
      userName: result.user.displayName,
      password: result.temporaryPassword,
    });
    await load();
  };

  const deleteRole = async (role: Role) => {
    if (!confirm(`Delete the role "${role.name}"?`)) return;
    try {
      await rolesService.remove(role.id);
      toast.success("Role deleted.");
      await load();
    } catch (cause) {
      toast.error(normalizeAppError(cause).message);
    }
  };

  const activeUsers = users.filter((user) => user.status === "active").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">
            Users and permissions
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            {users.length} accounts, {activeUsers} active. Permissions are fixed
            by the app; roles are configurable.
          </p>
        </div>
        <div className="flex gap-2">
          {tab === "users"
            ? can("user:create") && (
                <Button onClick={() => setCreateUserOpen(true)}>
                  <UserPlus className="mr-2 h-4 w-4" />
                  Add user
                </Button>
              )
            : can("role:manage") && (
                <Button onClick={openCreateRole}>
                  <Plus className="mr-2 h-4 w-4" />
                  Create role
                </Button>
              )}
        </div>
      </div>

      {error && (
        <div className="rounded-[2px] border border-danger/20 bg-danger/10 p-3 text-sm text-danger">
          {error}
        </div>
      )}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="users">
            <UsersIcon className="mr-1.5 h-4 w-4" />
            Users
          </TabsTrigger>
          <TabsTrigger value="roles">
            <ShieldCheck className="mr-1.5 h-4 w-4" />
            Roles
          </TabsTrigger>
        </TabsList>

        <TabsContent value="users" className="mt-4">
          <Card className="py-0">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>User</TableHead>
                    <TableHead>Roles</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Last login</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={5} className="py-12 text-center">
                        <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
                      </TableCell>
                    </TableRow>
                  ) : users.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="py-12 text-center">
                        <UserCog className="mx-auto mb-2 h-8 w-8 text-text-muted" />
                        <p className="text-sm text-text-secondary">
                          No user accounts yet.
                        </p>
                      </TableCell>
                    </TableRow>
                  ) : (
                    users.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell>
                          <div className="flex items-center gap-3">
                            <div className="flex h-9 w-9 items-center justify-center rounded-[2px] bg-primary/10 text-primary">
                              <UserCog className="h-4 w-4" />
                            </div>
                            <div>
                              <p className="font-medium text-text-primary">
                                {user.displayName}
                                {user.isCurrentUser && (
                                  <Badge
                                    variant="outline"
                                    className="ml-2 text-[10px]"
                                  >
                                    You
                                  </Badge>
                                )}
                              </p>
                              <p className="text-xs text-text-muted">
                                @{user.username}
                              </p>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {user.roles.length === 0 ? (
                              <span className="text-xs text-text-muted">
                                No roles
                              </span>
                            ) : (
                              user.roles.map((role) => (
                                <Badge
                                  key={role.id}
                                  variant="outline"
                                  className="text-[10px]"
                                >
                                  {role.roleName}
                                  {role.stageName ? ` · ${role.stageName}` : ""}
                                </Badge>
                              ))
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              user.status === "active"
                                ? "border-success text-success"
                                : "border-border text-text-muted"
                            }
                          >
                            {user.status}
                          </Badge>
                          {user.mustChangePassword && (
                            <Badge
                              variant="outline"
                              className="ml-1 border-warning/40 text-warning"
                            >
                              Temporary password
                            </Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-xs text-text-secondary">
                          {user.lastLoginAt
                            ? new Date(user.lastLoginAt).toLocaleString()
                            : "Never"}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={user.isCurrentUser}
                              onClick={() => setResettingUser(user)}
                            >
                              <KeyRound className="mr-1 h-3.5 w-3.5" />
                              Reset password
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={user.isCurrentUser}
                              onClick={() => setManageUser(user)}
                            >
                              <ShieldCheck className="mr-1 h-3.5 w-3.5" />
                              Roles
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={
                                user.isCurrentUser || busyUserId === user.id
                              }
                              onClick={() => toggleUserStatus(user)}
                            >
                              {busyUserId === user.id ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Power className="mr-1 h-3.5 w-3.5" />
                              )}
                              {user.status === "active"
                                ? "Deactivate"
                                : "Activate"}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="roles" className="mt-4">
          <Card className="py-0">
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Role</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Permissions</TableHead>
                    <TableHead>Users</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-12 text-center">
                        <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
                      </TableCell>
                    </TableRow>
                  ) : roles.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="py-12 text-center">
                        <ShieldCheck className="mx-auto mb-2 h-8 w-8 text-text-muted" />
                        <p className="text-sm text-text-secondary">
                          No roles available.
                        </p>
                      </TableCell>
                    </TableRow>
                  ) : (
                    roles.map((role) => (
                      <TableRow key={role.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium text-text-primary">
                              {role.name}
                            </p>
                            {role.description && (
                              <p className="max-w-md truncate text-xs text-text-muted">
                                {role.description}
                              </p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-xs text-text-secondary">
                          {role.code}
                        </TableCell>
                        <TableCell>{role.permissions.length}</TableCell>
                        <TableCell>{role.userCount}</TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className={
                              role.isBuiltin
                                ? "border-primary/40 text-primary"
                                : "border-border text-text-muted"
                            }
                          >
                            {role.isBuiltin ? "Built-in" : "Custom"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={role.isBuiltin || !can("role:manage")}
                              onClick={() => openEditRole(role)}
                            >
                              <Pencil className="mr-1 h-3.5 w-3.5" />
                              Edit
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={role.isBuiltin || !can("role:manage")}
                              onClick={() => deleteRole(role)}
                            >
                              <Trash2 className="mr-1 h-3.5 w-3.5 text-danger" />
                              Delete
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <CreateUserModal
        open={createUserOpen}
        onOpenChange={setCreateUserOpen}
        roles={roles}
        onCreated={load}
      />
      <ManageUserRolesModal
        open={Boolean(manageUser)}
        onOpenChange={(open) => {
          if (!open) setManageUser(null);
        }}
        user={manageUser}
        roles={roles}
        onSaved={load}
      />
      <RoleEditorModal
        open={roleEditorOpen}
        onOpenChange={setRoleEditorOpen}
        role={editingRole}
        permissions={permissions}
        onSaved={load}
      />
      <ResetPasswordModal
        open={Boolean(resettingUser)}
        onOpenChange={(open) => {
          if (!open) setResettingUser(null);
        }}
        user={resettingUser}
        onReset={handlePasswordReset}
      />
      <TemporaryPasswordModal
        open={Boolean(resetResult)}
        onOpenChange={(open) => {
          if (!open) setResetResult(null);
        }}
        userName={resetResult?.userName ?? ""}
        password={resetResult?.password ?? null}
      />
    </div>
  );
}
