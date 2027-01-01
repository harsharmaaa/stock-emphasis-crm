import type { Role } from "@prisma/client";

export type LeadScopeMode = "ASSIGNED" | "CREATED";

export type LeadAccessLevel = "SELF" | "TEAM" | "ALL";

export interface LeadsSectionPermissions {
  unreadRead: boolean;
  followups: boolean;
  trials: boolean;
  clients: boolean;
  disposedLeads: boolean;
  deletedLeads: boolean;
  unallocatedLeads: boolean;
  addLead: boolean;
  hideMobile: boolean;
  hideTimeline: boolean;
  changeUser: boolean;
  clientPortal: boolean;
}

export interface LeadsModulePermissions {
  enabled: boolean;
  scopeMode: LeadScopeMode;
  accessLevel: LeadAccessLevel;
  sections: LeadsSectionPermissions;
}

export interface TrialModulePermissions {
  enabled: boolean;
  edit: boolean;
  stopRun: boolean;
  autoApproval: boolean;
  approveTrials: boolean;
}

export interface PaymentModulePermissions {
  enabled: boolean;
  add: boolean;
  edit: boolean;
  approve: boolean;
  emailMandatory: boolean;
  panMandatory: boolean;
  aadhaarMandatory: boolean;
  dobMandatory: boolean;
  agreementMandatory: boolean;
  addAnotherClientsPayment: boolean;
  viewComments: boolean;
}

export interface InvoiceModulePermissions {
  enabled: boolean;
  update: boolean;
  stopRun: boolean;
  download: boolean;
  invoiceSettings: boolean;
  approve: boolean;
  viewComments: boolean;
}

export interface LeadUpdateModulePermissions {
  enabled: boolean;
  leadFetch: boolean;
  leadDelete: boolean;
  clickToCall: boolean;
  editMobile: boolean;
}

export interface LeadUploadModulePermissions {
  enabled: boolean;
  leadSourceEnabled: boolean;
  leadSourceAddUpdate: boolean;
  leadSourceAllSource: boolean;
  leadSourceDelete: boolean;
  fetchLimitEnabled: boolean;
  fetchLimitAddUpdate: boolean;
  fetchLimitDelete: boolean;
  leadAllotment: boolean;
  autoAllotmentSetting: boolean;
  autoRecycleSetting: boolean;
}

export interface LeadOperationModulePermissions {
  enabled: boolean;
  leadTransfer: boolean;
  sourceTransfer: boolean;
  leadRecycle: boolean;
  export: boolean;
  bulkDispose: boolean;
  bulkDelete: boolean;
  deleteForever: boolean;
}

export interface ComplianceModulePermissions {
  enabled: boolean;
  agreementEnabled: boolean;
  agreementUpload: boolean;
  agreementApprove: boolean;
  rpmEnabled: boolean;
  rpmAdd: boolean;
  rpmUpdate: boolean;
  rpmDownload: boolean;
  kycEnabled: boolean;
  kycUpload: boolean;
}

export interface SmsModulePermissions {
  enabled: boolean;
  sendTemplate: boolean;
  customSms: boolean;
  smsLogs: boolean;
}

export interface EmailModulePermissions {
  enabled: boolean;
  sendTemplate: boolean;
}

export interface CallingReportModulePermissions {
  enabled: boolean;
  callMonitor: boolean;
  callingLogs: boolean;
  serverSettings: boolean;
}

export interface TipsModulePermissions {
  enabled: boolean;
  messengerEnabled: boolean;
  deleteTips: boolean;
  scriptSettings: boolean;
  smsOn: boolean;
}

export interface ReportModulePermissions {
  enabled: boolean;
  work: boolean;
  sales: boolean;
  leadSource: boolean;
  tips: boolean;
  invoice: boolean;
  gst: boolean;
  exportCsv: boolean;
}

export interface CommunicationModulePermissions {
  enabled: boolean;
  internalMailing: boolean;
  chating: boolean;
  updateNoticeboard: boolean;
  chatBroadcast: boolean;
  whatsappTemplate: boolean;
  whatsappChat: boolean;
}

export interface SettingsModulePermissions {
  enabled: boolean;
  companyDetails: boolean;
  changePermissions: boolean;
  graph: boolean;
  databaseBackup: boolean;
  productServicesEnabled: boolean;
  productServicesAddUpdate: boolean;
  productServicesDelete: boolean;
  messageTemplateEnabled: boolean;
  messageTemplateAddUpdate: boolean;
  messageTemplateDelete: boolean;
  paymentModeEnabled: boolean;
  paymentModeAddUpdate: boolean;
  paymentModeDelete: boolean;
  responseEnabled: boolean;
  responseAddUpdate: boolean;
  responseDelete: boolean;
  employeeEnabled: boolean;
  employeeAddUpdate: boolean;
  employeeDelete: boolean;
  employeeShowPassword: boolean;
  profileEnabled: boolean;
  profileAddUpdate: boolean;
  profileDelete: boolean;
  teamEnabled: boolean;
  teamAddUpdate: boolean;
  teamDelete: boolean;
  targetEnabled: boolean;
  targetAddUpdate: boolean;
}

export interface PermissionMatrix {
  leads: LeadsModulePermissions;
  trial: TrialModulePermissions;
  payment: PaymentModulePermissions;
  invoice: InvoiceModulePermissions;
  leadUpdate: LeadUpdateModulePermissions;
  leadUpload: LeadUploadModulePermissions;
  leadOperation: LeadOperationModulePermissions;
  compliance: ComplianceModulePermissions;
  sms: SmsModulePermissions;
  email: EmailModulePermissions;
  callingReport: CallingReportModulePermissions;
  tips: TipsModulePermissions;
  report: ReportModulePermissions;
  communication: CommunicationModulePermissions;
  settings: SettingsModulePermissions;
}

export interface PermissionProfileOption {
  id: string;
  name: string;
  departmentId: string;
  departmentName: string;
  isActive: boolean;
  hasCustomPermissions: boolean;
}

export interface PermissionEmployeeOption {
  id: string;
  name: string;
  email: string;
  role: Role;
  employeeProfileId: string | null;
  profileName: string | null;
  departmentName: string | null;
}

export interface EffectivePermissionsResult {
  master: PermissionMatrix;
  profile: PermissionMatrix;
  effective: PermissionMatrix;
  hasCustomPermissions: boolean;
  useRoleFallback: boolean;
  employeeProfileId: string | null;
  profileName: string | null;
}
