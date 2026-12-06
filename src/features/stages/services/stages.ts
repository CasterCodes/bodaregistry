import { ipc } from "@/shared/services/ipc";
import type { SetupStage } from "@/features/auth/services/auth";

export const stageService = {
  listStages: () => ipc<SetupStage[]>("list_stages"),
};
