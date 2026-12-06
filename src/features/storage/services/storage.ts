import { ipc } from "@/shared/services/ipc";

export interface StorageInfo {
  databasePath: string;
  databaseExists: boolean;
  databaseSizeBytes: number;
  walSizeBytes: number;
  shmSizeBytes: number;
  modifiedAt: string | null;
  dataDirectory: string;
  defaultDirectory: string;
  locationFile: string;
  locationFileExists: boolean;
  isCustom: boolean;
  sqliteVersion: string;
  journalMode: string;
  pageSize: number;
  pageCount: number;
  freelistCount: number;
  tableCount: number;
  migrationCount: number;
  latestMigration: string | null;
  associationCount: number;
  userCount: number;
  stageCount: number;
  auditCount: number;
}

export interface SwitchDataLocationResult {
  dataDirectory: string;
  databasePath: string;
  restartRequired: boolean;
  backupPath: string | null;
}

export const storageService = {
  getInfo: () => ipc<StorageInfo>("get_storage_info"),

  switchLocation: (targetDirectory: string) =>
    ipc<SwitchDataLocationResult>("switch_data_location", {
      request: { targetDirectory },
    }),
};
