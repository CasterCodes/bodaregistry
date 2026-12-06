export type OrganizationType = "new" | "existing" | "stage";

export interface Organization {
  id: string;
  name: string;
  county: string;
  subCounty?: string;
  phone: string;
  officeLocation?: string;
  type: OrganizationType;
  createdAt: string;
}

export interface AdminUser {
  id: string;
  fullName: string;
  username: string;
  role: string;
  createdAt: string;
}

export interface SessionUser {
  id: string;
  username: string;
  displayName: string;
}

export interface SessionAssociation {
  id: string;
  name: string;
}

export interface SessionRole {
  code: string;
  name: string;
  stageId: string | null;
  stageName: string | null;
}

export interface Session {
  user: SessionUser;
  association: SessionAssociation;
  permissions: string[];
  roles: SessionRole[];
  mustChangePassword: boolean;
}

export interface SetupStatus {
  complete: boolean;
  associationName?: string | null;
}

export type VaultState =
  | "needsSetup"
  | "plaintext"
  | "locked"
  | "unlocked"
  | "missingDatabase"
  | "missingKeystore"
  | "keystoreInvalid";

export interface VaultStatus {
  state: VaultState;
  databaseExists: boolean;
  databasePath: string;
  keystoreExists: boolean;
  keystorePath: string;
  windowsKeyAvailable: boolean;
  windowsKeyEnabled: boolean;
}

export interface VaultResult {
  state: VaultState;
  recoveryKey?: string | null;
  windowsKeyEnabled: boolean;
  warning?: string | null;
}

export interface OrgStructure {
  countyAssociation: boolean;
  subCounties: boolean;
  wards: boolean;
  stages: boolean;
}

export interface DisciplineRule {
  id: string;
  name: string;
  amount: number;
}

export interface BackupPreferences {
  location: "computer" | "usb" | "network";
  remind: boolean;
  showStatus: boolean;
}

export interface WelfareCase {
  id: string;
  riderId: string;
  riderName: string;
  incident: string;
  amountCollected: number;
  contributors: number;
  status: "open" | "closed";
  openedAt: string;
}

export interface Stage {
  id: string;
  name: string;
  location?: string;
  centerId: string;
  riderCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Rider {
  id: string;
  firstName: string;
  lastName: string;
  phone: string;
  nationalId: string;
  stageId: string;
  stageName?: string;
  joinedAt: string;
  status: "active" | "suspended" | "inactive";
  totalFines: number;
  paidFines: number;
  avatar?: string;
  email?: string;
  address?: string;
  emergencyContact?: string;
  motorcycleReg?: string;
}

export interface Motorcycle {
  id: string;
  registrationNumber: string;
  stickerNumber: string;
  makeModel?: string;
  stageId: string;
  stageName?: string;
  riderId?: string;
  riderName?: string;
  riderIsOwner: boolean;
  ownerName?: string;
  ownerPhone?: string;
  ownerNationalId?: string;
  ownerRelationship?: string;
  status: "active" | "inactive";
  registeredAt: string;
}

export interface Fine {
  id: string;
  riderId: string;
  riderName?: string;
  amount: number;
  reason: string;
  issuedAt: string;
  dueDate: string;
  status: "pending" | "paid" | "waived";
  paidAt?: string;
  issuedBy: string;
  notes?: string;
}

export interface Payment {
  id: string;
  fineId: string;
  amount: number;
  paidAt: string;
  receivedBy: string;
  paymentMethod: "cash" | "mpesa";
  reference?: string;
  notes?: string;
}

export interface DashboardStats {
  totalRiders: number;
  activeRiders: number;
  suspendedRiders: number;
  totalFinesIssued: number;
  totalFinesCollected: number;
  pendingFines: number;
  collectionRate: number;
  recentFines: Fine[];
  ridersByStage: { stageId: string; stageName: string; count: number }[];
  finesByMonth: { month: string; issued: number; collected: number }[];
}

export interface ReportFilters {
  dateRange: "today" | "week" | "month" | "year" | "custom";
  startDate?: string;
  endDate?: string;
  stageId?: string;
  type: "fines" | "riders" | "payments" | "summary";
  format: "pdf" | "csv" | "excel";
}
