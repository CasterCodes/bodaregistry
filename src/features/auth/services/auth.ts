import { ipc } from "@/shared/services/ipc";
import type {
  OrganizationType,
  Session,
  SetupStatus,
} from "@/types";

export interface AssociationRecord {
  id: string;
  name: string;
  county: string | null;
  subCounty: string | null;
  phone: string | null;
  officeLocation: string | null;
  orgType: OrganizationType;
  createdAt: string;
  updatedAt: string;
}

export interface SetupStage {
  id: string;
  associationId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface CompleteSetupInput {
  organization: {
    name: string;
    county: string;
    subCounty?: string;
    phone: string;
    officeLocation?: string;
    orgType: OrganizationType;
  };
  admin: {
    fullName: string;
    username: string;
    password: string;
  };
  stages: string[];
  rules: Array<{ name: string; amount: number }>;
  backupPrefs: {
    location: "computer" | "usb" | "network";
    remind: boolean;
    showStatus: boolean;
  };
}

export interface SetupResult {
  session: Session;
  association: AssociationRecord;
  stages: SetupStage[];
}

export const authService = {
  getSetupStatus: () => ipc<SetupStatus>("get_setup_status"),

  completeSetup: (request: CompleteSetupInput) =>
    ipc<SetupResult>("complete_setup", { request }),

  login: (username: string, password: string) =>
    ipc<Session>("login", { request: { username, password } }),

  changePassword: (currentPassword: string, newPassword: string) =>
    ipc<Session>("change_password", {
      request: { currentPassword, newPassword },
    }),

  logout: () => ipc<void>("logout"),

  getCurrentUser: () => ipc<Session | null>("get_current_user"),
};
