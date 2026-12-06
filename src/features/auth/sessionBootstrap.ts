import { associationService } from "@/features/associations/services/associations";
import { settingsService } from "@/features/settings/services/settings";
import { stageService } from "@/features/stages/services/stages";
import i18n from "@/i18n";
import { useAppStore } from "@/shared/state/appStore";
import type { Session, Stage } from "@/types";

export async function hydrateSession(session: Session) {
  const state = useAppStore.getState();
  state.setSession(session);
  const roleLabels = Array.from(
    new Set(
      session.roles.map((role) =>
        role.stageName ? `${role.name} · ${role.stageName}` : role.name,
      ),
    ),
  );
  state.setAdmin({
    id: session.user.id,
    fullName: session.user.displayName,
    username: session.user.username,
    role: roleLabels.join(", ") || i18n.t("common.systemAdministrator"),
    createdAt: new Date().toISOString(),
  });

  if (session.mustChangePassword) return;

  const [association, stages, settings] = await Promise.all([
    associationService.getAssociation().catch(() => null),
    stageService.listStages().catch(() => []),
    settingsService.getSettings().catch(() => null),
  ]);

  if (association) {
    state.setOrgType(association.orgType);
    state.setOrganization({
      id: association.id,
      name: association.name,
      county: association.county ?? "",
      subCounty: association.subCounty ?? undefined,
      phone: association.phone ?? "",
      officeLocation: association.officeLocation ?? undefined,
      type: association.orgType,
      createdAt: association.createdAt,
    });
  } else {
    state.setOrganization({
      id: session.association.id,
      name: session.association.name,
      county: "",
      phone: "",
      type: "new",
      createdAt: new Date().toISOString(),
    });
  }

  const localStages: Stage[] = stages.map((stage) => ({
    id: stage.id,
    name: stage.name,
    centerId: stage.associationId,
    riderCount: 0,
    createdAt: stage.createdAt,
    updatedAt: stage.updatedAt,
  }));
  state.setStages(localStages);
  state.setCurrentStage(localStages[0] ?? null);

  if (settings) {
    state.setRules(settings.rules);
    state.setBackupPrefs(settings.backupPrefs);
  }
}
