import { ipc } from "./ipc";

export interface AppInfo {
  name: string;
  version: string;
  status: "ok";
}

export const systemService = {
  /** Phase 1 scratch command: proves React can reach Rust over IPC. */
  ping: () => ipc<AppInfo>("ping"),

  /** Restarts the desktop process after a data-location switch. */
  restartApp: () => ipc<void>("restart_app"),
};
