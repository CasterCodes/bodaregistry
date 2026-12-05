export const APP_NAME = "Boda Registry";
export const APP_TAGLINE = "Manage your boda boda association.";
export const APP_VERSION = "1.0.0";

export const ORG_TYPES = [
  {
    value: "new",
    labelKey: "setup.orgType.options.new.label",
    descriptionKey: "setup.orgType.options.new.description",
    recommended: true,
  },
  {
    value: "existing",
    labelKey: "setup.orgType.options.existing.label",
    descriptionKey: "setup.orgType.options.existing.description",
    recommended: false,
  },
  {
    value: "stage",
    labelKey: "setup.orgType.options.stage.label",
    descriptionKey: "setup.orgType.options.stage.description",
    recommended: false,
  },
] as const;

export const OFFICIAL_ROLES = [
  "System administrator",
  "Association chairman",
  "Secretary",
  "Treasurer",
  "Stage chairman",
  "Discipline officer",
  "Welfare officer",
] as const;

export const STRUCTURE_LEVELS = [
  {
    key: "countyAssociation",
    labelKey: "setup.structure.levels.countyAssociation.label",
    descriptionKey: "setup.structure.levels.countyAssociation.description",
  },
  {
    key: "subCounties",
    labelKey: "setup.structure.levels.subCounties.label",
    descriptionKey: "setup.structure.levels.subCounties.description",
  },
  {
    key: "wards",
    labelKey: "setup.structure.levels.wards.label",
    descriptionKey: "setup.structure.levels.wards.description",
  },
  {
    key: "stages",
    labelKey: "setup.structure.levels.stages.label",
    descriptionKey: "setup.structure.levels.stages.description",
  },
] as const;

export const DEFAULT_RULES = [
  { nameKey: "setup.defaultRules.meeting", amount: 100 },
  { nameKey: "setup.defaultRules.fighting", amount: 500 },
] as const;

export const FINE_REASONS = [
  "Missing reflector",
  "No helmet",
  "Expired insurance",
  "No driving license",
  "Overloading",
  "Dangerous driving",
  "No uniform",
  "Expired inspection",
  "Failure to attend a required meeting",
  "Fighting at the stage",
  "Other",
] as const;

export const PAYMENT_METHODS = [
  { value: "cash", label: "Cash" },
  { value: "mpesa", label: "M-Pesa" },
] as const;

export const RIDER_STATUS = [
  { value: "active", label: "Active", color: "success" },
  { value: "suspended", label: "Suspended", color: "warning" },
  { value: "inactive", label: "Inactive", color: "muted" },
] as const;

export const FINE_STATUS = [
  { value: "pending", label: "Pending", color: "warning" },
  { value: "paid", label: "Paid", color: "success" },
  { value: "waived", label: "Waived", color: "muted" },
] as const;

export const DATE_RANGES = [
  { value: "today", label: "Today" },
  { value: "week", label: "This Week" },
  { value: "month", label: "This Month" },
  { value: "year", label: "This Year" },
  { value: "custom", label: "Custom Range" },
] as const;

export const REPORT_FORMATS = [
  { value: "pdf", label: "PDF Document" },
  { value: "csv", label: "CSV Spreadsheet" },
  { value: "excel", label: "Excel Workbook" },
] as const;

export const KENYAN_COUNTIES = [
  "Baringo",
  "Bomet",
  "Bungoma",
  "Busia",
  "Elgeyo Marakwet",
  "Embu",
  "Garissa",
  "Homa Bay",
  "Isiolo",
  "Kajiado",
  "Kakamega",
  "Kericho",
  "Kiambu",
  "Kilifi",
  "Kirinyaga",
  "Kisii",
  "Kisumu",
  "Kitui",
  "Kwale",
  "Laikipia",
  "Lamu",
  "Machakos",
  "Makueni",
  "Mandera",
  "Marsabit",
  "Meru",
  "Migori",
  "Mombasa",
  "Muranga",
  "Nairobi",
  "Nakuru",
  "Nandi",
  "Narok",
  "Nyamira",
  "Nyandarua",
  "Nyeri",
  "Samburu",
  "Siaya",
  "Taita Taveta",
  "Tana River",
  "Tharaka Nithi",
  "Trans Nzoia",
  "Turkana",
  "Uasin Gishu",
  "Vihiga",
  "Wajir",
  "West Pokot",
] as const;
