import { ipc } from "@/shared/services/ipc";
import type { BackupPreferences, DisciplineRule } from "@/types";

export interface AssociationSettings {
  rules: DisciplineRule[];
  backupPrefs: BackupPreferences;
}

export const settingsService = {
  getSettings: () => ipc<AssociationSettings>("get_settings"),

  updateSettings: (settings: AssociationSettings) =>
    ipc<AssociationSettings>("update_settings", { settings }),
};
