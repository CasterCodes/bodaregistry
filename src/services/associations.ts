import { ipc } from "./ipc";
import type { AssociationRecord } from "./auth";

export const associationService = {
  getAssociation: () => ipc<AssociationRecord>("get_association"),
};
