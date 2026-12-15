export type NavigationTab = 'glasses' | 'quote' | 'hub' | 'tasks' | 'clients' | 'marketing' | 'sync';

export type YardTag =
  | 'Front Yard'
  | 'Back Yard'
  | 'Concrete Edging'
  | 'Palm & Shrubs'
  | 'Overgrown Surge'
  | 'Gate / Hazard';

export type GrassType =
  | 'St. Augustine (Floratam)'
  | 'Bahia Turf'
  | 'Zoysia'
  | 'Bermuda'
  | 'Mixed Florida Turf';

export type LotTier = 'small' | 'standard' | 'large' | 'estate';

export type FrequencyType =
  | 'Weekly (Wet Season)'
  | 'Bi-Weekly (Dry Season)'
  | 'Every Other Weekend'
  | 'Every Other Week (Bi-Weekly)'
  | 'Monthly Maintenance'
  | 'One-Time Cleanup';

export const ALL_ROUTE_DAYS: Array<{ value: string; label: string; isWeekend?: boolean }> = [
  { value: 'Monday', label: 'Monday Route' },
  { value: 'Tuesday', label: 'Tuesday Route' },
  { value: 'Wednesday', label: 'Wednesday Route' },
  { value: 'Thursday', label: 'Thursday Route' },
  { value: 'Friday', label: 'Friday Route' },
  { value: 'Saturday', label: 'Saturday Route (Weekend)', isWeekend: true },
  { value: 'Sunday', label: 'Sunday Route (Weekend)', isWeekend: true },
  { value: 'Every Other Weekend', label: 'Every Other Weekend (Sat / Sun)', isWeekend: true },
  { value: 'Every Other Saturday', label: 'Every Other Saturday (Bi-Weekly Weekend)', isWeekend: true },
  { value: 'Every Other Sunday', label: 'Every Other Sunday (Bi-Weekly Weekend)', isWeekend: true },
];

export const ALL_FREQUENCIES: FrequencyType[] = [
  'Weekly (Wet Season)',
  'Bi-Weekly (Dry Season)',
  'Every Other Weekend',
  'Every Other Week (Bi-Weekly)',
  'Monthly Maintenance',
  'One-Time Cleanup',
];

export type QuoteStatus = 'Pending' | 'Approved' | 'Scheduled' | 'Completed';

export interface YardCapture {
  id: string;
  url: string;
  type: 'photo' | 'video' | 'audio';
  tag: YardTag;
  caption: string;
  timestamp: string;
  durationSec?: number;
  gpsLabel: string;
}

export interface QuoteAddOns {
  concreteEdging: boolean;
  palmBushTrimming: boolean; // Trimming hedges, bushes & minor tree trimming (extension ladder only)
  roundupWeedSpray?: boolean; // Roundup / weed killer spraying (driveways, walkways, paver cracks & bed perimeters)
  weedMulchDetail: boolean; // Landscape bed weed & leaf cleanup
  overgrownSurge: boolean; // Property & turf cleanup / overgrown surge
  greenWasteHaul: boolean;
}

export interface CustomerSignature {
  dataUrl: string;
  signerName: string;
  signedAt: string;
}

export interface DiscountRule {
  id: string;
  name: string;
  type: 'percent' | 'flat';
  value: number;
  description: string;
  active: boolean;
}

export interface PricingConfig {
  lotTiers: {
    small: number;
    standard: number;
    large: number;
    estate: number;
  };
  addOns: {
    concreteEdging: number;
    palmBushTrimming: number;
    roundupWeedSpray?: number;
    weedMulchDetail: number;
    overgrownSurge: number;
    greenWasteHaul: number;
  };
  discounts: DiscountRule[];
}

export interface QuoteItem {
  id: string;
  customerName: string;
  phone: string;
  address: string;
  neighborhood: string;
  gateCode: string;
  grassType: GrassType;
  lotTier: LotTier;
  lotSqFt: number;
  frequency: FrequencyType;
  addOns: QuoteAddOns;
  manualBump: number;
  basePrice: number;
  recurringPerVisit: number;
  firstVisitTotal: number;
  estimatedMonthlyRevenue: number;
  assignedCrew: string;
  preferredDay: string;
  scheduledDate: string;
  status: QuoteStatus;
  fieldNotes: string;
  captureIds: string[];
  createdAt: string;
  customerSignature?: CustomerSignature;
  appliedDiscounts?: string[];
  appliedDiscountIds?: string[];
  discountTotal?: number;
}

export interface ClientServiceRecord {
  id: string;
  quoteId?: string;
  date: string;
  serviceSummary: string;
  amount: number;
  status: QuoteStatus;
}

export interface ClientInvoiceRecord {
  id: string;
  quoteId?: string;
  invoiceNumber?: string;
  serviceDate: string;
  dueDate: string;
  amount: number;
  paidAmount?: number;
  status: 'paid' | 'pending' | 'overdue';
  serviceSummary?: string;
  isPaid?: boolean;
  paidAt?: string;
  paymentMethod?: string;
  paidMethod?: 'Zelle' | 'Venmo' | 'Cash' | 'Check' | 'Card' | string;
  agingDays?: number;
  isOverdue?: boolean;
  notes?: string;
}

export interface ClientStandingDocument {
  id: string;
  title: string;
  docType:
    | 'Signed Service Agreement'
    | 'Paper Invoice / Receipt'
    | 'Standing Instructions'
    | 'Property & Gate Sheet';
  createdAt: string;
  summary: string;
  extractedText: string;
  agreedRecurringPrice?: number;
  frequency?: FrequencyType;
  specialInstructions?: string;
  imagePreviewDataUrl?: string;
  googleDocUrl?: string;
}

export interface PropertyGroundingLink {
  title: string;
  uri: string;
  sourceType: 'zillow' | 'redfin' | 'realtor' | 'assessor' | 'google-maps' | 'web';
}

export interface PropertyParcelLookupResult {
  formattedAddress: string;
  neighborhood: string;
  totalLotAcres: number;
  totalLotSqFt: number;
  buildingFootprintSqFt: number;
  hardscapeAndCanopySqFt: number;
  mowableTurfSqFt: number;
  lotTier: LotTier;
  grassType: GrassType;
  suggestedPerCutPrice: number;
  recommendedDay: string;
  lat: number;
  lng: number;
  parcelId?: string;
  recordedOwnerName?: string;
  yearBuilt?: number;
  hasPool?: boolean;
  satelliteImageUrl: string;
  googleMapsSatelliteUrl: string;
  zillowSearchUrl: string;
  redfinSearchUrl: string;
  propertyAppraiserUrl: string;
  groundingLinks: PropertyGroundingLink[];
  dataSourceSummary: string;
  lotTierExplanation: string;
  propertyNotes: string;
}

export interface ClientProfile {
  id: string;
  name: string;
  phone: string;
  email?: string;
  address: string;
  neighborhood: string;
  gateCode: string;
  grassType: GrassType;
  lotSqFt: number;
  totalLotAcres?: number;
  totalLotSqFt?: number;
  buildingFootprintSqFt?: number;
  hardscapeAndCanopySqFt?: number;
  parcelId?: string;
  satelliteImageUrl?: string;
  lotTier: LotTier;
  preferredDay: string;
  frequency: FrequencyType;
  status: 'Active Recurring' | 'Pending Lead' | 'Seasonal' | 'Past' | 'Archived';
  previousStatus?: 'Active Recurring' | 'Pending Lead' | 'Seasonal' | 'Past';
  archivedAt?: string;
  archivedReason?: string;
  isSamplePlaceholder?: boolean;
  lifetimeValue: number;
  outstandingBalance?: number;
  invoices?: ClientInvoiceRecord[];
  standingDocuments?: ClientStandingDocument[];
  memberSince: string;
  notes: string;
  appliedDiscountIds?: string[];
  serviceHistory: ClientServiceRecord[];
}

export interface AdvisorMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  attachedCaptureUrl?: string;
  source?: 'gemini' | 'rule-engine';
}

export interface WalkthroughStep {
  title: string;
  spokenText: string;
  tip: string;
}

export interface VoiceWalkthrough {
  id: string;
  title: string;
  subtitle: string;
  durationLabel: string;
  steps: WalkthroughStep[];
}

export type OperatorId = 'jesse-s26' | 'jen-office' | 'jesse-pixel' | 'it-support';

export type OperatorRole = 'field_lead' | 'office_billing' | 'it_support';

export interface OperatorProfile {
  id: OperatorId;
  name: string;
  shortName: string;
  role: OperatorRole;
  roleTitle: string;
  email: string;
  device: string;
  avatarEmoji: string;
  avatarColor: string;
  badgeText: string;
  description: string;
  primaryResponsibilities: string[];
}

export type TaskCategory = 'billing' | 'quotes' | 'field_service' | 'supplies' | 'follow_up' | 'it_systems';
export type TaskPriority = 'high' | 'medium' | 'low';

export interface OperatorTask {
  id: string;
  title: string;
  description: string;
  assignedTo: 'jesse' | 'jen' | 'it' | 'both' | 'all';
  category: TaskCategory;
  priority: TaskPriority;
  dueDate: string; // YYYY-MM-DD
  reminderTime?: string; // HH:MM
  isCompleted: boolean;
  completedAt?: string;
  completedBy?: string;
  linkedCustomerId?: string;
  linkedCustomerName?: string;
  linkedQuoteId?: string;
  linkedAmount?: number;
  notes?: string;
  emailAction?: {
    recipientEmail: string;
    recipientName: string;
    subject: string;
    templateType: 'invoice_reminder' | 'quote_followup' | 'welcome_schedule';
    body: string;
  };
  createdAt: string;
  createdByName: string;
}

export interface CustomerInvoicingPreference {
  customerId: string;
  preferredDelivery: 'email' | 'sms' | 'door_hanger';
  paymentTerms: 'due_on_receipt' | 'net_15' | 'monthly_auto';
  billingEmail?: string;
  taxExempt?: boolean;
}

export interface TeamChatMessage {
  id: string;
  senderId: OperatorId | 'bud';
  senderName: string;
  senderRole: string;
  senderAvatar: string;
  senderColor: string;
  text: string;
  timestamp: string;
  categoryTag?: 'general' | 'field' | 'billing' | 'it_alert' | 'gate_code';
  linkedCustomerName?: string;
  linkedQuoteId?: string;
  readBy: string[];
}

export interface DeviceSyncRecord {
  operatorId: OperatorId;
  deviceName: string;
  operatorName: string;
  appVersion: string;
  buildCode: number;
  lastSyncedAt: string;
  apkInstalled: boolean;
  status: 'synced' | 'update_pending';
}

export interface AppCloudState {
  quotes: QuoteItem[];
  captures: YardCapture[];
  cloudWebhookUrl: string;
  autoSyncEnabled: boolean;
  lastSyncedAt: string | null;
  activeOperator: 'Jesse Randolph (Field S26 Ultra)' | 'Jennifer Rowley (Office Dispatch)' | string;
  activeOperatorId?: OperatorId;
  pricingConfig?: PricingConfig;
  clients?: ClientProfile[];
  tasks?: OperatorTask[];
  invoicingPreferences?: CustomerInvoicingPreference[];
  teamMessages?: TeamChatMessage[];
  appVersion?: string;
  buildCode?: number;
  deviceSyncRegistry?: Record<OperatorId, DeviceSyncRecord>;
}

export type RainDelayLevel = 'clear' | 'advisory' | 'delay';

export interface HourlyWeatherSlot {
  time: string;
  temp: number;
  rainProbability: number;
  precipitationInches: number;
  isRainy: boolean;
}

export interface WeatherCondition {
  location: string;
  temperature: number;
  apparentTemperature: number;
  humidity: number;
  precipitationChance: number;
  precipitationAmount: number;
  windSpeed: number;
  windGusts: number;
  weatherCode: number;
  conditionText: string;
  rainDelayStatus: RainDelayLevel;
  rainDelayHeadline: string;
  turfAdvice: string;
  hourlyForecast: HourlyWeatherSlot[];
  updatedAt: string;
  isLive: boolean;
}

// Glasses HUD Real-Time Text Recognition (OCR) Types
export interface OcrDetectedItem {
  id: string;
  type: 'gateCode' | 'streetAddress' | 'houseNumber' | 'keypadNote' | 'hazard';
  text: string;
  confidence: number;
  boundingBox?: { x: number; y: number; width: number; height: number };
}

export interface FieldOcrResult {
  gateCode?: string;
  streetName?: string;
  houseNumber?: string;
  fullAddress?: string;
  detectedItems?: OcrDetectedItem[];
  detectedTextBlocks?: Array<{ text: string; type: string; confidence: number }>;
  rawText?: string;
  confidence?: 'high' | 'medium' | 'low';
  rawNotes?: string;
  scannedAt?: string;
}

// Crew Pay & Job Costing Types
export type CrewPayStructure = 'jointSplit' | 'hourlyWages' | 'taskRate';

export interface CrewPayConfig {
  structure: CrewPayStructure;
  jesseHourlyRate: number; // e.g. $35.00/hr field lead
  jenHourlyRate: number; // e.g. $25.00/hr office & dispatch
  jointSplitRatio: number; // e.g. 50 (50/50 split of net revenue)
  mowerFuelPricePerGal: number; // e.g. $3.50/gal
  twoCycleOilMixPerVisit: number; // e.g. $1.80
  roundupChemicalPerVisit: number; // e.g. $2.20
  equipmentWearBuffer: number; // e.g. $3.50
  targetProfitMarginPct: number; // e.g. 55%
}

export interface JobCostBreakdown {
  mowingMinutes: number;
  edgingMinutes: number;
  roundupMinutes: number;
  trimmingMinutes: number;
  blowerCleanupMinutes: number;
  totalJobMinutes: number;
  totalLaborHours: number;
  laborCost: number;
  jesseShare: number;
  jenShare: number;
  fuelCost: number;
  materialsCost: number;
  equipmentWearCost: number;
  totalDirectCost: number;
  targetMarginPct: number;
  suggestedRecurringPrice: number;
  suggestedFirstCutPrice: number;
  netProfitDollar: number;
  totalEstimatedMinutes?: number;
  estimatedMowingMinutes?: number;
  hedgeTrimMinutes?: number;
  laborCostTotal?: number;
  materialCostTotal?: number;
  jessePayAmount?: number;
  jenPayAmount?: number;
  targetMarginPercent?: number;
}

// Scope of Work Agreement Types
export interface ScopeOfWorkItem {
  id: string;
  title: string;
  description: string;
  included: boolean;
  customNotes?: string;
}

export interface ServiceScopeAgreement {
  id: string;
  quoteId: string;
  customerName: string;
  serviceAddress: string;
  phone: string;
  recurringPrice: number;
  billingFrequency: string;
  firstVisitTotal: number;
  appliedDiscountName?: string;
  scopeItems: ScopeOfWorkItem[];
  customTerms: string[];
  signature?: CustomerSignature;
  agreementDate: string;
}

// Staged Marketing & Social Ads Campaign Types
export type SocialPlatform = 'facebook' | 'instagram' | 'google' | 'nextdoor' | 'tiktok';

export interface StagedAdCampaign {
  id: string;
  platform: SocialPlatform;
  title: string;
  tagline: string;
  objective: 'Leads' | 'Phone Calls' | 'Local Brand Awareness' | 'Neighbor Retargeting';
  status: 'staged' | 'ready' | 'active' | 'paused';
  suggestedBudgetPerDay: number;
  targetArea: string; // e.g. "Apopka, FL 32712 (Rock Springs, Wekiva Run, Kelly Park)"
  headline: string;
  adCopy: string;
  callToAction: string;
  leadsGenerated: number;
  costSpent: number;
  estimatedRevenue: number;
  simulatedImpressions: number;
  setupGuideSteps: string[];
}

export interface AdSourceAttribution {
  id: string;
  channelName: string;
  platform: 'doorHanger' | 'nextdoor' | 'facebook' | 'google' | 'referral' | 'vanSignage';
  status: 'active' | 'staged' | 'paused';
  totalLeads: number;
  convertedClients: number;
  totalRevenue: number;
  totalCost: number;
  cac: number; // Customer acquisition cost
  badgeLabel: string;
}

export interface JesseEasyGuideStep {
  id: string;
  stepNumber: number;
  title: string;
  tagline: string;
  actionButtonLabel: string;
  targetTab: NavigationTab;
  explanation: string;
  completed: boolean;
  tips: string[];
}

export interface GpsBoundaryPoint {
  lat: number;
  lng: number;
  accuracyMeters?: number;
  timestamp: number;
}

export interface AcreageMeasurementResult {
  acres: number;
  sqFt: number;
  perimeterFeet: number;
  lotTier: LotTier;
  source: 'gps_walk' | 'dimensions' | 'direct_acres' | 'optical_estimate';
  pointCount?: number;
  widthFeet?: number;
  depthFeet?: number;
  measuredAt: string;
}

export type BudDraftKind = 'quote' | 'invoice' | 'message' | 'client_note' | 'task';

export interface BudQuoteDraftPayload {
  customerName: string;
  phone: string;
  address: string;
  neighborhood: string;
  gateCode: string;
  grassType: GrassType;
  lotTier: LotTier;
  lotSqFt: number;
  measuredAcres: number;
  perimeterFeet?: number;
  measurementSource?: string;
  frequency: FrequencyType;
  addOns: QuoteAddOns;
  appliedDiscountIds: string[];
  manualOverridePrice?: number;
  recurringPerVisit: number;
  firstVisitTotal: number;
  preferredDay: string;
  fieldNotes: string;
  customInstructionsApplied?: string;
}

export interface BudInvoiceDraftPayload {
  clientId?: string;
  clientName: string;
  recipientEmail?: string;
  phone?: string;
  amount: number;
  dueDate: string;
  serviceSummary: string;
  paymentMethods: string;
  emailSubject: string;
  emailBody: string;
  customInstructionsApplied?: string;
}

export interface BudMessageDraftPayload {
  recipientName: string;
  phone?: string;
  email?: string;
  channel: 'sms' | 'email';
  subject?: string;
  body: string;
  customInstructionsApplied?: string;
}

export interface BudPendingDraft {
  id: string;
  kind: BudDraftKind;
  status: 'needs_verification' | 'ready_for_approval' | 'approved' | 'rejected';
  title: string;
  summary: string;
  requestedBy: string;
  createdAt: string;
  verificationQuestions: string[];
  overrideApplied?: string;
  quoteDraft?: BudQuoteDraftPayload;
  invoiceDraft?: BudInvoiceDraftPayload;
  messageDraft?: BudMessageDraftPayload;
  taskDraft?: {
    title: string;
    description: string;
    assignedTo: 'jesse' | 'jen' | 'it' | 'both' | 'all';
    priority: TaskPriority;
    dueDate: string;
  };
  clientNoteDraft?: {
    clientName: string;
    noteText: string;
  };
}

export interface DeviceBindingRecord {
  deviceId: string;
  deviceLabel: string;
  platform: string;
  boundEmail: string;
  boundOperatorId: OperatorId;
  boundDisplayName: string;
  workspaceConnected: boolean;
  lastSignedInAt: string;
}

export interface BusinessWorkspaceManifest {
  companyEmail: string;
  rootFolderName: string;
  calendarName: string;
  authorizedTeamEmails: string[];
}


