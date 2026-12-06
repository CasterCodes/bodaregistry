import { ipc } from "@/shared/services/ipc";

export interface UserRole {
  id: string;
  roleId: string;
  roleCode: string;
  roleName: string;
  associationId: string;
  stageId: string | null;
  stageName: string | null;
}

export interface AppUser {
  id: string;
  username: string;
  displayName: string;
  status: "active" | "inactive";
  mustChangePassword: boolean;
  isCurrentUser: boolean;
  roles: UserRole[];
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateUserInput {
  username: string;
  displayName: string;
  roleIds: string[];
}

export interface CreateUserResult {
  user: AppUser;
  temporaryPassword: string;
}

export interface ResetPasswordResult {
  user: AppUser;
  temporaryPassword: string;
}

export interface UpdateUserInput {
  displayName: string;
  status: "active" | "inactive";
}

export const usersService = {
  list: () => ipc<AppUser[]>("list_users"),
  create: (request: CreateUserInput) =>
    ipc<CreateUserResult>("create_user", { request }),
  update: (userId: string, request: UpdateUserInput) =>
    ipc<AppUser>("update_user", { userId, request }),
  deactivate: (userId: string) => ipc<AppUser>("deactivate_user", { userId }),
  resetPassword: (userId: string, currentPassword: string) =>
    ipc<ResetPasswordResult>("reset_user_password", {
      request: { userId, currentPassword },
    }),
  setRoles: (userId: string, roleIds: string[]) =>
    ipc<AppUser>("set_user_roles", { request: { userId, roleIds } }),
};
