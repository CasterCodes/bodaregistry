import type { VaultResult, VaultStatus } from "@/types";
import { ipc } from "@/shared/services/ipc";

export interface VaultSecretInput {
  password?: string;
  recoveryKey?: string;
  useWindows?: boolean;
  rememberOnWindows?: boolean;
}

export const vaultService = {
  getStatus: () => ipc<VaultStatus>("get_vault_status"),

  create: (password: string, rememberOnWindows: boolean) =>
    ipc<VaultResult>("create_vault", {
      request: { password, rememberOnWindows },
    }),

  protectExisting: (password: string, rememberOnWindows: boolean) =>
    ipc<VaultResult>("protect_existing_vault", {
      request: { password, rememberOnWindows },
    }),

  unlock: (input: VaultSecretInput) =>
    ipc<VaultResult>("unlock_vault", { request: input }),

  lock: () => ipc<void>("lock_vault"),
};
