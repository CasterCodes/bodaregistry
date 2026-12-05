import { ipc } from "./ipc";
import type { SetupStage } from "./auth";

export const stageService = {
  listStages: () => ipc<SetupStage[]>("list_stages"),
};
