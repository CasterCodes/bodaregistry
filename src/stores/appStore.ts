import { create } from "zustand";
import { persist } from "zustand/middleware";
import { DEFAULT_LANGUAGE, type Language } from "@/i18n/language";
import {
  Organization,
  AdminUser,
  OrganizationType,
  OrgStructure,
  DisciplineRule,
  BackupPreferences,
  Session,
  Stage,
} from "@/types";

const defaultStructure: OrgStructure = {
  countyAssociation: true,
  subCounties: false,
  wards: false,
  stages: true,
};

const defaultBackupPrefs: BackupPreferences = {
  location: "computer",
  remind: true,
  showStatus: true,
};

interface AppState {
  // Setup / organization
  setupComplete: boolean;
  orgType: OrganizationType | null;
  organization: Organization | null;
  admin: AdminUser | null;
  structure: OrgStructure;
  rules: DisciplineRule[];
  backupPrefs: BackupPreferences;
  session: Session | null;
  language: Language;

  setOrgType: (type: OrganizationType | null) => void;
  setOrganization: (organization: Organization | null) => void;
  setAdmin: (admin: AdminUser | null) => void;
  setStructure: (structure: OrgStructure) => void;
  setRules: (rules: DisciplineRule[]) => void;
  addRule: (rule: DisciplineRule) => void;
  removeRule: (id: string) => void;
  setBackupPrefs: (prefs: BackupPreferences) => void;
  completeSetup: () => void;
  setSession: (session: Session | null) => void;
  setSetupComplete: (complete: boolean) => void;
  setLanguage: (language: Language) => void;

  // Stages
  stages: Stage[];
  currentStage: Stage | null;
  setStages: (stages: Stage[]) => void;
  setCurrentStage: (stage: Stage | null) => void;
  addStage: (stage: Stage) => void;
  updateStage: (id: string, updates: Partial<Stage>) => void;
  removeStage: (id: string) => void;

  // UI State
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;

  // Actions
  reset: () => void;
  logout: () => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      setupComplete: false,
      orgType: null,
      organization: null,
      admin: null,
      structure: defaultStructure,
      rules: [],
      backupPrefs: defaultBackupPrefs,
      session: null,
      language: DEFAULT_LANGUAGE,

      setOrgType: (orgType) => set({ orgType }),
      setOrganization: (organization) => set({ organization }),
      setAdmin: (admin) => set({ admin }),
      setStructure: (structure) => set({ structure }),
      setRules: (rules) => set({ rules }),
      addRule: (rule) => set((state) => ({ rules: [...state.rules, rule] })),
      removeRule: (id) =>
        set((state) => ({ rules: state.rules.filter((r) => r.id !== id) })),
      setBackupPrefs: (backupPrefs) => set({ backupPrefs }),
      completeSetup: () => set({ setupComplete: true }),
      setSession: (session) => set({ session }),
      setSetupComplete: (setupComplete) => set({ setupComplete }),
      setLanguage: (language) => set({ language }),

      // Stages
      stages: [],
      currentStage: null,
      setStages: (stages) => set({ stages }),
      setCurrentStage: (currentStage) => set({ currentStage }),
      addStage: (stage) =>
        set((state) => ({ stages: [...state.stages, stage] })),
      updateStage: (id, updates) =>
        set((state) => ({
          stages: state.stages.map((s) =>
            s.id === id ? { ...s, ...updates } : s,
          ),
          currentStage:
            state.currentStage?.id === id
              ? { ...state.currentStage, ...updates }
              : state.currentStage,
        })),
      removeStage: (id) =>
        set((state) => ({
          stages: state.stages.filter((s) => s.id !== id),
          currentStage:
            state.currentStage?.id === id ? null : state.currentStage,
        })),

      // UI State
      sidebarCollapsed: false,
      toggleSidebar: () =>
        set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
      setSidebarCollapsed: (sidebarCollapsed) => set({ sidebarCollapsed }),

      // Reset
      reset: () =>
        set({
          setupComplete: false,
          orgType: null,
          organization: null,
          admin: null,
          structure: defaultStructure,
          rules: [],
          backupPrefs: defaultBackupPrefs,
          stages: [],
          currentStage: null,
          session: null,
          language: DEFAULT_LANGUAGE,
          sidebarCollapsed: false,
        }),
      logout: () => set({ session: null }),
    }),
    {
      name: "boda-app-storage",
      partialize: (state) => ({
        setupComplete: state.setupComplete,
        orgType: state.orgType,
        organization: state.organization,
        admin: state.admin,
        structure: state.structure,
        rules: state.rules,
        backupPrefs: state.backupPrefs,
        stages: state.stages,
        currentStage: state.currentStage,
        language: state.language,
        sidebarCollapsed: state.sidebarCollapsed,
      }),
    },
  ),
);
