import { ipc } from "@/shared/services/ipc";

export interface Role {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isBuiltin: boolean;
  permissions: string[];
  userCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Permission {
  code: string;
  group: string;
  label: string;
  description: string;
}

export interface RoleInput {
  name: string;
  description?: string | null;
  permissions: string[];
}

export const rolesService = {
  list: () => ipc<Role[]>("list_roles"),
  permissions: () => ipc<Permission[]>("list_permissions"),
  create: (request: RoleInput) => ipc<Role>("create_role", { request }),
  update: (roleId: string, request: RoleInput) =>
    ipc<Role>("update_role", { roleId, request }),
  remove: (roleId: string) => ipc<void>("delete_role", { roleId }),
};
