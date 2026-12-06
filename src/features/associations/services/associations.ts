import { ipc } from "@/shared/services/ipc";
import type { AssociationRecord } from "@/features/auth/services/auth";

export const associationService = {
  getAssociation: () => ipc<AssociationRecord>("get_association"),
};
