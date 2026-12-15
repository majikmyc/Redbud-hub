import {
  AdSourceAttribution,
  ClientProfile,
  CustomerInvoicingPreference,
  JesseEasyGuideStep,
  OperatorProfile,
  OperatorTask,
  PricingConfig,
  QuoteItem,
  StagedAdCampaign,
  TeamChatMessage,
  VoiceWalkthrough,
  YardCapture,
} from '../types';

export const GENERATED_YARD_IMAGES = {
  frontStAugustine: '/src/assets/images/florida_st_augustine_lawn_1794064526404.jpg',
  overgrownBahia: '/src/assets/images/overgrown_bahia_backyard_1794064526545.jpg',
  manicuredCurb: '/src/assets/images/trimmed_palm_curb_appeal_1794064527116.jpg',
};

export const INITIAL_CAPTURES: YardCapture[] = [
  {
    id: 'cap-101',
    url: GENERATED_YARD_IMAGES.frontStAugustine,
    type: 'photo',
    tag: 'Front Yard',
    caption: 'Glossia V06 POV — St. Augustine front turf & 85ft concrete sidewalk needing crisp blade edge.',
    timestamp: 'Today · 08:14 AM',
    gpsLabel: 'Apopka, FL 32712 · Rock Springs Ridge',
  },
  {
    id: 'cap-102',
    url: GENERATED_YARD_IMAGES.overgrownBahia,
    type: 'photo',
    tag: 'Overgrown Surge',
    caption: 'Backyard fence line — knee-high Bahia turf + hibiscus & sabal palm fronds over fence.',
    timestamp: 'Today · 08:17 AM',
    gpsLabel: 'Apopka, FL 32712 · Rock Springs Ridge',
  },
  {
    id: 'cap-103',
    url: GENERATED_YARD_IMAGES.manicuredCurb,
    type: 'photo',
    tag: 'Palm & Shrubs',
    caption: 'Completed showcase cut — 90-degree curb edge, striped St. Augustine, queen palm ring detail.',
    timestamp: 'Yesterday · 02:40 PM',
    gpsLabel: 'Apopka, FL 32703 · Wekiva Run',
  },
];

export const INITIAL_QUOTES: QuoteItem[] = [
  {
    id: 'RB-2041',
    customerName: 'Marcus & Elena Vance',
    phone: '(407) 555-0194',
    address: '1428 Wekiva Springs Rd, Apopka, FL 32712',
    neighborhood: 'Rock Springs Ridge',
    gateCode: '#4821',
    grassType: 'St. Augustine (Floratam)',
    lotTier: 'large',
    lotSqFt: 12400,
    frequency: 'Weekly (Wet Season)',
    addOns: {
      concreteEdging: true,
      roundupWeedSpray: true,
      palmBushTrimming: true,
      overgrownSurge: true,
      weedMulchDetail: false,
      greenWasteHaul: true,
    },
    manualBump: 10,
    basePrice: 95,
    recurringPerVisit: 171,
    firstVisitTotal: 276,
    estimatedMonthlyRevenue: 684,
    assignedCrew: 'Crew A — Jesse (Owner)',
    preferredDay: 'Thursday',
    scheduledDate: '2026-11-12',
    status: 'Pending',
    fieldNotes: 'Walked with Glossia V06 glasses. Marcus is a retired US Navy veteran (applied 10% Military Honor discount). Driveway cracks need Roundup weed spraying. Hedge & minor palm/tree trimming under 16 ft using extension ladder.',
    captureIds: ['cap-101', 'cap-102'],
    createdAt: '2026-11-07T08:20:00-05:00',
    appliedDiscounts: ['disc-mil'],
    appliedDiscountIds: ['disc-mil'],
    discountTotal: 19,
  },
  {
    id: 'RB-2040',
    customerName: 'Patricia Holbrook',
    phone: '(407) 555-0148',
    address: '619 Sweetwater Club Blvd, Apopka, FL 32703',
    neighborhood: 'Wekiva Run',
    gateCode: 'Unlocked (Dog inside)',
    grassType: 'St. Augustine (Floratam)',
    lotTier: 'standard',
    lotSqFt: 7800,
    frequency: 'Weekly (Wet Season)',
    addOns: {
      concreteEdging: true,
      roundupWeedSpray: true,
      palmBushTrimming: false,
      overgrownSurge: false,
      weedMulchDetail: true,
      greenWasteHaul: false,
    },
    manualBump: 0,
    basePrice: 65,
    recurringPerVisit: 121,
    firstVisitTotal: 121,
    estimatedMonthlyRevenue: 484,
    assignedCrew: 'Crew A — Jesse (Owner)',
    preferredDay: 'Tuesday',
    scheduledDate: '2026-11-10',
    status: 'Scheduled',
    fieldNotes: 'Senior citizen discount (10% off) applied. Keep mower deck at 4.0 inches for Floratam shade tolerance. Roundup spot spraying on paver driveway and landscape bed weed cleanup.',
    captureIds: ['cap-103'],
    createdAt: '2026-11-06T14:45:00-05:00',
    appliedDiscounts: ['disc-senior'],
    appliedDiscountIds: ['disc-senior'],
    discountTotal: 14,
  },
  {
    id: 'RB-2039',
    customerName: 'Devon & Carla Sterling',
    phone: '(321) 555-0182',
    address: '2810 Plymouth Sorrento Rd, Apopka, FL 32712',
    neighborhood: 'Kelly Park Hills',
    gateCode: '#1990',
    grassType: 'Bahia Turf',
    lotTier: 'estate',
    lotSqFt: 22500,
    frequency: 'Bi-Weekly (Dry Season)',
    addOns: {
      concreteEdging: true,
      roundupWeedSpray: false,
      palmBushTrimming: true,
      overgrownSurge: false,
      weedMulchDetail: true,
      greenWasteHaul: false,
    },
    manualBump: 15,
    basePrice: 155,
    recurringPerVisit: 260,
    firstVisitTotal: 260,
    estimatedMonthlyRevenue: 520,
    assignedCrew: 'Crew A — Jesse (Owner)',
    preferredDay: 'Friday',
    scheduledDate: '2026-11-13',
    status: 'Approved',
    fieldNotes: 'Half-acre corner lot near Kelly Park. Heavy sand along driveway curb—run steel edger blade at 90 degrees. Hedge & minor tree trimming along fence with extension ladder.',
    captureIds: ['cap-101'],
    createdAt: '2026-11-05T11:15:00-05:00',
    appliedDiscounts: [],
    appliedDiscountIds: [],
    discountTotal: 0,
  },
  {
    id: 'RB-2038',
    customerName: 'Oakmont Dental Group (Dr. Nguyen)',
    phone: '(407) 555-0119',
    address: '405 E Main St, Apopka, FL 32703',
    neighborhood: 'Downtown Apopka Commercial',
    gateCode: 'Open Lot',
    grassType: 'Zoysia',
    lotTier: 'standard',
    lotSqFt: 8400,
    frequency: 'Weekly (Wet Season)',
    addOns: {
      concreteEdging: true,
      roundupWeedSpray: false,
      palmBushTrimming: true,
      overgrownSurge: false,
      weedMulchDetail: true,
      greenWasteHaul: true,
    },
    manualBump: 0,
    basePrice: 65,
    recurringPerVisit: 195,
    firstVisitTotal: 195,
    estimatedMonthlyRevenue: 780,
    assignedCrew: 'Crew A — Jesse (Owner)',
    preferredDay: 'Wednesday',
    scheduledDate: '2026-11-04',
    status: 'Completed',
    fieldNotes: 'Commercial frontage. Must finish before 7:45 AM patient arrivals. Jen sends monthly invoice on the 1st.',
    captureIds: ['cap-103'],
    createdAt: '2026-11-01T07:50:00-05:00',
    appliedDiscounts: [],
    appliedDiscountIds: [],
    discountTotal: 0,
  },
];

export const VOICE_WALKTHROUGHS: VoiceWalkthrough[] = [
  {
    id: 'wt-glasses',
    title: '01. Glossia V06 Glasses + Galaxy S26 Ultra Field Setup',
    subtitle: 'Bluetooth HFP/A2DP audio routing, temple camera controls & HUD workflow',
    durationLabel: '1 min 45 sec',
    steps: [
      {
        title: 'Pair Audio via Galaxy S26 Ultra Settings',
        spokenText:
          'Step 1: On Jesse’s Samsung Galaxy S26 Ultra, open Android Settings, tap Connections, then Bluetooth. Hold the right temple button on the Glossia V06 Smart Glasses for 4 seconds until the LED flashes blue and red, then tap Glossia V06 to pair Calls and Audio.',
        tip: 'Standard Bluetooth audio (HFP microphone dictation & A2DP open-ear speakers) pairs at the Android OS level rather than inside a browser popup.',
      },
      {
        title: 'Launch RedBud Glasses Viewport in Chrome',
        spokenText:
          'Step 2: Open the RedBud Lawn Hub PWA from your S26 Ultra home screen. In Tab 1, tap Start Live Optics or Voice Dictation. Chrome automatically routes voice dictation through the Glossia V06 open-ear beam microphone.',
        tip: 'Keep the phone slipped in your pocket or belt holster while speaking yard observations aloud.',
      },
      {
        title: 'Tag Yard Zones & Sync to Jen',
        spokenText:
          'Step 3: Select a Florida yard tag like Overgrown Surge or Palm and Shrubs, snap a photo or record a 15-second walkthrough clip, and tap Attach to Quote Builder. Jen will see the tagged photo and notes in the office immediately.',
        tip: 'Every capture stamps the time and Apopka neighborhood tag for customer proof.',
      },
    ],
  },
  {
    id: 'wt-quoting',
    title: '02. Gloved Instant Quoting for Central Florida Lawns',
    subtitle: 'St. Augustine vs Bahia pricing, wet-season surge fees & +/- bump buttons',
    durationLabel: '1 min 30 sec',
    steps: [
      {
        title: 'Select Turf Type & Lot Tier',
        spokenText:
          'Step 1: In the Quote Builder tab, tap the turf type—such as St. Augustine Floratam or Bahia—and pick the lot size tier. The base rate automatically adjusts for Apopka residential or estate acreage.',
        tip: 'St. Augustine requires a 3.5 to 4 inch cut height; Bahia requires heavier blade torque in wet season.',
      },
      {
        title: 'Toggle Florida Add-Ons & Surge Charges',
        spokenText:
          'Step 2: Toggle concrete curb blade edging, palm frond trimming under 12 feet, or the Overgrown First-Cut Surge fee if the grass is knee-high from summer storms.',
        tip: 'One-time charges like Overgrown Surge and Green Waste Haul are added to the First Visit Total while keeping the recurring price clean.',
      },
      {
        title: 'Use Gloved +/- Bump Buttons & Save',
        spokenText:
          'Step 3: Need to bump the price up 10 dollars for a tight gate or extra corner sidewalk? Tap the oversized plus 10 or minus 5 bump buttons without taking off your work gloves, then tap Save and Sync Quote to Hub.',
        tip: 'All bump buttons are 48 pixels tall for zero mis-taps outdoors.',
      },
    ],
  },
  {
    id: 'wt-cloudsync',
    title: '03. Free 2-Phone Cloud Sync (Jesse Field to Jen Office)',
    subtitle: 'Built-in server sync + CORS-safe Google Sheets Apps Script bridge',
    durationLabel: '1 min 20 sec',
    steps: [
      {
        title: 'Built-In Instant Cloud Sync',
        spokenText:
          'Step 1: Out of the box, RedBud Lawn Hub automatically syncs quotes and yard captures through its built-in server endpoint whenever Jesse saves a quote in the field or Jen updates a job status in the office.',
        tip: 'Look at the top bar status timestamp to confirm when the last sync completed.',
      },
      {
        title: 'Optional Google Sheets Apps Script Backup',
        spokenText:
          'Step 2: To mirror all data into your redbudmaintenancellc@gmail.com Google Drive, open Tab 5, copy the updated CORS-safe Apps Script snippet, paste it into Extensions then Apps Script in a blank Google Sheet, and deploy as a Web App with access set to Anyone.',
        tip: 'Our built-in server proxy follows Google’s 302 redirect automatically so browser CORS errors never block your sync.',
      },
    ],
  },
  {
    id: 'wt-pricing-setup',
    title: '04. Pricing Rates & Customer Discounts Configuration',
    subtitle: 'Walk through setting base lot prices, add-on rates, and custom discounts',
    durationLabel: '1 min 40 sec',
    steps: [
      {
        title: 'Review & Adjust Lot Tier Base Rates',
        spokenText:
          'Step 1: Open Pricing & Discounts settings from the Quote Builder. Review base rates for Small, Standard, Large, and Estate acreage properties in Apopka. Adjust dollar amounts to match your current fuel and labor overhead.',
        tip: 'Rates update instantly across Jesse’s Galaxy S26 Ultra field pricer and Jen’s office dispatch hub.',
      },
      {
        title: 'Configure Add-On Service Surcharges',
        spokenText:
          'Step 2: Set your standard rates for 90-degree concrete blade edging, palm and shrub trimming under 12 feet, mulch bed weed detailing, first-cut overgrown surge charges, and green waste haul-away.',
        tip: 'Overgrown surge covers double-pass mowing and high-lift blade wear during Florida summer storms.',
      },
      {
        title: 'Activate Route & Customer Discounts',
        spokenText:
          'Step 3: Toggle or customize percentage or flat dollar discounts—such as the 10 percent Military discount, Senior discount, or Neighbor Cluster route density discount—so they automatically calculate on customer quotes.',
        tip: 'Discounts are itemized cleanly on printed door hangers and customer authorization letters.',
      },
    ],
  },
];

export const DEFAULT_PRICING_CONFIG: PricingConfig = {
  lotTiers: {
    small: 45,
    standard: 65,
    large: 95,
    estate: 155,
  },
  addOns: {
    concreteEdging: 15,
    roundupWeedSpray: 25,
    palmBushTrimming: 45,
    weedMulchDetail: 30,
    overgrownSurge: 65,
    greenWasteHaul: 40,
  },
  discounts: [
    {
      id: 'disc-mil',
      name: 'Military & First Responder',
      type: 'percent',
      value: 10,
      description: '10% recurring discount for active service members, veterans, and first responders',
      active: true,
    },
    {
      id: 'disc-senior',
      name: 'Senior Citizen Discount',
      type: 'percent',
      value: 10,
      description: '10% discount on recurring mowing services for seniors 65+',
      active: true,
    },
    {
      id: 'disc-neighbor',
      name: 'Route Density / Neighbor Cluster',
      type: 'flat',
      value: 10,
      description: '$10 off per visit when 2 or more adjoining neighbors on the same street book weekly service',
      active: true,
    },
    {
      id: 'disc-prepay',
      name: 'Seasonal Full-Season Prepay',
      type: 'flat',
      value: 15,
      description: '$15 off monthly invoice when paying 3+ months upfront',
      active: false,
    },
  ],
};

export const INITIAL_CLIENTS: ClientProfile[] = [
  {
    id: 'cli-001',
    name: 'Marcus & Elena Vance',
    phone: '(407) 555-0194',
    email: 'marcus.vance@gmail.com',
    address: '1428 Wekiva Springs Rd, Apopka, FL 32712',
    neighborhood: 'Rock Springs Ridge',
    gateCode: '#4821',
    grassType: 'St. Augustine (Floratam)',
    lotSqFt: 12400,
    totalLotAcres: 0.41,
    totalLotSqFt: 17860,
    lotTier: 'large',
    preferredDay: 'Thursday',
    frequency: 'Weekly (Wet Season)',
    status: 'Active Recurring',
    isSamplePlaceholder: true,
    lifetimeValue: 2480,
    memberSince: 'March 2025',
    notes: 'Marcus is a retired US Navy veteran (10% Military Honor discount). Prefers Thursday morning mowing before noon heat. High-maintenance Floratam lawn.',
    appliedDiscountIds: ['disc-mil'],
    outstandingBalance: 0,
    standingDocuments: [
      {
        id: 'sdoc-101',
        title: '2026 Standing Service Agreement — Vance Property',
        docType: 'Signed Service Agreement',
        createdAt: '2026-03-14',
        summary: 'Weekly wet-season mow, 90° concrete blade edging, Roundup paver weed control & ladder shrub trim ($171/visit with 10% Navy Veteran discount).',
        extractedText: 'REDBUD LAWN MAINTENANCE LLC — STANDING SERVICE AGREEMENT\nCustomer: Marcus & Elena Vance\nAddress: 1428 Wekiva Springs Rd, Apopka, FL 32712\nParcel: 0.41 Acres (~12,400 sq ft mowable Floratam turf)\nGate Code: #4821\nStanding Rate: $171.00 / visit (includes 10% Military Veteran Honor Discount)',
        agreedRecurringPrice: 171,
        frequency: 'Weekly (Wet Season)',
        specialInstructions: 'Mow Thursday mornings before noon. Keep gate #4821 locked.',
      },
    ],
    invoices: [
      {
        id: 'inv-1001',
        quoteId: 'RB-2041',
        serviceDate: '2026-11-05',
        dueDate: '2026-11-12',
        amount: 171,
        paidAmount: 171,
        status: 'paid',
        paidAt: '2026-11-06T10:14:00',
        paymentMethod: 'zelle',
        notes: 'Paid via Zelle — full amount received.',
      },
      {
        id: 'inv-1002',
        serviceDate: '2026-10-29',
        dueDate: '2026-11-05',
        amount: 110,
        paidAmount: 110,
        status: 'paid',
        paidAt: '2026-10-30T16:22:00',
        paymentMethod: 'cash',
        notes: 'Cash envelope handed to Jesse in field.',
      },
    ],
    serviceHistory: [
      {
        id: 'rec-001',
        quoteId: 'RB-2041',
        date: '2026-11-05',
        serviceSummary: 'Weekly Mow, 90° Edge, Roundup Spray, Hedge & Tree Trim (Ladder)',
        amount: 171,
        status: 'Scheduled',
      },
      {
        id: 'rec-002',
        date: '2026-10-29',
        serviceSummary: 'Weekly Mow, Edge & Lanai Blow',
        amount: 110,
        status: 'Completed',
      },
      {
        id: 'rec-003',
        date: '2026-10-15',
        serviceSummary: 'Fall Property Cleanup, Palm Trim & Heavy Branch Haul',
        amount: 276,
        status: 'Completed',
      },
    ],
  },
  {
    id: 'cli-002',
    name: 'Patricia Holbrook',
    phone: '(407) 555-0148',
    email: 'patricia.holbrook@cfl.rr.com',
    address: '619 Sweetwater Club Blvd, Apopka, FL 32703',
    neighborhood: 'Wekiva Run',
    gateCode: 'Unlocked (Dog inside)',
    grassType: 'St. Augustine (Floratam)',
    lotSqFt: 7800,
    totalLotAcres: 0.26,
    totalLotSqFt: 11325,
    lotTier: 'standard',
    preferredDay: 'Tuesday',
    frequency: 'Weekly (Wet Season)',
    status: 'Active Recurring',
    isSamplePlaceholder: true,
    lifetimeValue: 1860,
    memberSince: 'June 2025',
    notes: 'Senior citizen discount (10% off). Keep back gate latched securely. Blow off screened lanai patio.',
    appliedDiscountIds: ['disc-senior'],
    outstandingBalance: 121,
    standingDocuments: [
      {
        id: 'sdoc-102',
        title: 'Digitized Paper Invoice & Standing Gate Sheet — Holbrook',
        docType: 'Paper Invoice / Receipt',
        createdAt: '2026-06-10',
        summary: 'Standard Floratam lawn care + paver weed spray ($121/visit with 10% Senior Citizen discount). Indoor dog safety rule.',
        extractedText: 'Customer Card: Patricia Holbrook · 619 Sweetwater Club Blvd, Apopka FL 32703.\nLot: 0.26 Acres (~7,800 sq ft mowable). Tuesday Route.\nStanding Instructions: Keep back gate latched securely (dog inside). Blow off screened lanai.',
        agreedRecurringPrice: 121,
        frequency: 'Weekly (Wet Season)',
        specialInstructions: 'Keep back gate latched securely. Blow off screened lanai patio.',
      },
    ],
    invoices: [
      {
        id: 'inv-1003',
        quoteId: 'RB-2040',
        serviceDate: '2026-11-03',
        dueDate: '2026-11-10',
        amount: 121,
        paidAmount: 0,
        status: 'pending',
        notes: 'November bi-weekly service invoice sent by Jen.',
      },
    ],
    serviceHistory: [
      {
        id: 'rec-004',
        quoteId: 'RB-2040',
        date: '2026-11-03',
        serviceSummary: 'Weekly Mow, Concrete Edging, Bed Cleanup, Roundup Paver Spray',
        amount: 121,
        status: 'Scheduled',
      },
      {
        id: 'rec-005',
        date: '2026-10-27',
        serviceSummary: 'Standard Mow & Blow',
        amount: 85,
        status: 'Completed',
      },
    ],
  },
  {
    id: 'cli-003',
    name: 'Devon & Carla Sterling',
    phone: '(321) 555-0182',
    email: 'sterling.devon@outlook.com',
    address: '2810 Plymouth Sorrento Rd, Apopka, FL 32712',
    neighborhood: 'Kelly Park Hills',
    gateCode: '#1990',
    grassType: 'Bahia Turf',
    lotSqFt: 22500,
    totalLotAcres: 0.74,
    totalLotSqFt: 32234,
    lotTier: 'estate',
    preferredDay: 'Friday',
    frequency: 'Bi-Weekly (Dry Season)',
    status: 'Active Recurring',
    isSamplePlaceholder: true,
    lifetimeValue: 3640,
    memberSince: 'January 2025',
    notes: 'Half-acre corner estate. Heavy sand along driveway curb; requires sharp edger blades. Extension ladder trimming along fence.',
    appliedDiscountIds: [],
    outstandingBalance: 260,
    invoices: [
      {
        id: 'inv-1004',
        quoteId: 'RB-2039',
        serviceDate: '2026-10-31',
        dueDate: '2026-11-05',
        amount: 260,
        paidAmount: 0,
        status: 'overdue',
        notes: 'Overdue by 2 days. Scope: Estate cut & ladder hedge trimming.',
      },
    ],
    serviceHistory: [
      {
        id: 'rec-006',
        quoteId: 'RB-2039',
        date: '2026-10-31',
        serviceSummary: 'Estate Cut, Hedge & Tree Trim (Ladder), Bed Weeding',
        amount: 260,
        status: 'Approved',
      },
    ],
  },
  {
    id: 'cli-004',
    name: 'Oakmont Dental Group (Dr. Nguyen)',
    phone: '(407) 555-0119',
    email: 'office@oakmontdentalfl.com',
    address: '405 E Main St, Apopka, FL 32703',
    neighborhood: 'Downtown Apopka Commercial',
    gateCode: 'Open Lot',
    grassType: 'Zoysia',
    lotSqFt: 8400,
    totalLotAcres: 0.29,
    totalLotSqFt: 12632,
    lotTier: 'standard',
    preferredDay: 'Wednesday',
    frequency: 'Weekly (Wet Season)',
    status: 'Active Recurring',
    isSamplePlaceholder: true,
    lifetimeValue: 4290,
    memberSince: 'November 2024',
    notes: 'Commercial frontage. Service strictly before 7:45 AM before patients arrive. Invoice monthly to office manager.',
    appliedDiscountIds: [],
    outstandingBalance: 0,
    invoices: [
      {
        id: 'inv-1005',
        quoteId: 'RB-2038',
        serviceDate: '2026-11-04',
        dueDate: '2026-11-15',
        amount: 195,
        paidAmount: 195,
        status: 'paid',
        paidAt: '2026-11-05T09:00:00',
        paymentMethod: 'check',
        notes: 'Corporate check #4891 deposited.',
      },
    ],
    serviceHistory: [
      {
        id: 'rec-007',
        quoteId: 'RB-2038',
        date: '2026-11-04',
        serviceSummary: 'Commercial Zoysia Cut, 90° Edge, Bed Detailing, Branch Haul',
        amount: 195,
        status: 'Completed',
      },
    ],
  },
  {
    id: 'cli-005',
    name: 'Mark Davis',
    phone: '(407) 555-0211',
    email: 'mdavis.vet@gmail.com',
    address: '1845 Wekiwa Springs Rd, Apopka, FL 32712',
    neighborhood: 'Apopka Central',
    gateCode: '#3301',
    grassType: 'St. Augustine (Floratam)',
    lotSqFt: 8500,
    totalLotAcres: 0.28,
    totalLotSqFt: 12196,
    lotTier: 'standard',
    preferredDay: 'Thursday',
    frequency: 'Weekly (Wet Season)',
    status: 'Pending Lead',
    isSamplePlaceholder: true,
    lifetimeValue: 850,
    memberSince: 'October 2026',
    notes: 'Air Force veteran (10% Military Discount). Requested Roundup weed spraying for brick pavers and hedge trimming with extension ladder.',
    appliedDiscountIds: ['disc-mil'],
    outstandingBalance: 0,
    invoices: [],
    serviceHistory: [],
  },
];

export const FIXED_GOOGLE_APPS_SCRIPT_CODE = `// RedBud Lawn Maintenance LLC — Free Multi-Phone Cloud Sync (Google Apps Script)
// Account: redbudmaintenancellc@gmail.com
// Deployment Settings: Execute as "Me" | Who has access: "Anyone"
//
// CORS NOTE: Google Apps Script ContentService automatically sends
// Access-Control-Allow-Origin: * on GET and CORS-safelisted POST requests.
// Send POST from the browser with Content-Type: text/plain;charset=utf-8
// (avoids blocked OPTIONS preflight) and redirect: 'follow'.

var STATE_META_KEY = 'REDBUD_STATE_META';
var STATE_CHUNK_PREFIX = 'REDBUD_STATE_CHUNK_';
var LEGACY_STATE_KEY = 'REDBUD_STATE';
var CHUNK_SIZE = 8000;

function buildJsonOutput(payload, callbackName) {
  var json = JSON.stringify(payload);
  if (callbackName && /^[a-zA-Z_$][0-9a-zA-Z_$.]*$/.test(callbackName)) {
    return ContentService.createTextOutput(callbackName + '(' + json + ');')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }
  return ContentService.createTextOutput(json)
    .setMimeType(ContentService.MimeType.JSON);
}

function readStoredState() {
  var props = PropertiesService.getScriptProperties();
  var metaRaw = props.getProperty(STATE_META_KEY);
  if (metaRaw) {
    try {
      var meta = JSON.parse(metaRaw);
      var count = Number(meta.chunkCount) || 0;
      if (count > 0) {
        var parts = [];
        for (var i = 0; i < count; i++) {
          var part = props.getProperty(STATE_CHUNK_PREFIX + i);
          if (part === null) throw new Error('Missing state chunk ' + i);
          parts.push(part);
        }
        return { raw: parts.join(''), syncedAt: meta.syncedAt || null, chunks: count };
      }
    } catch (err) {}
  }
  var legacyRaw = props.getProperty(LEGACY_STATE_KEY);
  return { raw: legacyRaw || '{}', syncedAt: null, chunks: legacyRaw ? 1 : 0 };
}

function writeStoredState(serializedJson, syncedAtIso) {
  var props = PropertiesService.getScriptProperties();
  var previousCount = 0;
  try {
    previousCount = Number(JSON.parse(props.getProperty(STATE_META_KEY) || '{}').chunkCount) || 0;
  } catch (err) {}

  var chunkCount = Math.max(1, Math.ceil(serializedJson.length / CHUNK_SIZE));
  var batch = {};
  for (var i = 0; i < chunkCount; i++) {
    batch[STATE_CHUNK_PREFIX + i] = serializedJson.substring(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
  }
  batch[STATE_META_KEY] = JSON.stringify({
    chunkCount: chunkCount,
    byteLength: serializedJson.length,
    syncedAt: syncedAtIso
  });
  props.setProperties(batch, false);

  for (var j = chunkCount; j < previousCount; j++) {
    props.deleteProperty(STATE_CHUNK_PREFIX + j);
  }
  return chunkCount;
}

function doGet(e) {
  var callback = e && e.parameter ? e.parameter.callback : '';
  var action = e && e.parameter ? e.parameter.action : '';
  if (action === 'ping') {
    return buildJsonOutput({ status: 'ok', service: 'RedBud Hub Sync', timestamp: new Date().toISOString() }, callback);
  }
  try {
    var stored = readStoredState();
    var parsed = JSON.parse(stored.raw || '{}');
    return buildJsonOutput({ status: 'ok', syncedAt: stored.syncedAt || parsed.updatedAt || null, chunks: stored.chunks, data: parsed }, callback);
  } catch (err) {
    return buildJsonOutput({ status: 'error', error: String(err && err.message ? err.message : err) }, callback);
  }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var rawBody = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var parsedBody = JSON.parse(rawBody);

    if (parsedBody && parsedBody.action === 'pull') {
      var stored = readStoredState();
      return buildJsonOutput({ status: 'ok', syncedAt: stored.syncedAt, data: JSON.parse(stored.raw || '{}') });
    }

    var stateToStore = parsedBody && parsedBody.payload && typeof parsedBody.payload === 'object' ? parsedBody.payload : parsedBody;
    var syncedAt = new Date().toISOString();
    var serialized = JSON.stringify(stateToStore);
    var chunksWritten = writeStoredState(serialized, syncedAt);
    return buildJsonOutput({ status: 'ok', syncedAt: syncedAt, chunks: chunksWritten, bytes: serialized.length });
  } catch (err) {
    return buildJsonOutput({ status: 'error', error: String(err && err.message ? err.message : err) });
  } finally {
    try { lock.releaseLock(); } catch (releaseErr) {}
  }
}
`;

export const INITIAL_STAGED_CAMPAIGNS: StagedAdCampaign[] = [
  {
    id: 'camp-001',
    platform: 'facebook',
    title: 'Apopka Neighborhood Cluster Discount',
    tagline: 'Targeting Rock Springs Ridge, Wekiva Run & Kelly Park',
    objective: 'Neighbor Retargeting',
    status: 'staged',
    suggestedBudgetPerDay: 7,
    targetArea: 'Apopka, FL 32712 (5-mile radius around Rock Springs Rd)',
    headline: 'Save $10/Mow When You & Your Neighbor Book Together',
    adCopy:
      'Tired of missed cuts and scalped St. Augustine turf? RedBud Lawn Maintenance is route-clustering in Apopka. When you and an adjoining neighbor book weekly mowing, both homes save $10 per visit. 90-degree steel blade edging, paver weed treatment & lanai blowout included. Owned & operated by Jesse & Jen.',
    callToAction: 'Claim Neighbor Cluster Quote (689-245-4248)',
    leadsGenerated: 0,
    costSpent: 0,
    estimatedRevenue: 1360,
    simulatedImpressions: 4200,
    setupGuideSteps: [
      'Open Meta Business Suite (facebook.com/adsmanager) when ready to launch.',
      'Select Objective: "Leads" and set Geo-radius to Apopka 32712 (+5 miles).',
      'Paste the pre-written headline, copy, and set budget to $5 to $7/day.',
      'Link calls directly to Jesse at 689-245-4248 or redbudmaintenancellc@gmail.com.',
    ],
  },
  {
    id: 'camp-002',
    platform: 'nextdoor',
    title: 'Nextdoor Sponsored Local Deal — 10% Military & Senior Care',
    tagline: 'Recommended in Rock Springs Ridge & Sweetwater Club',
    objective: 'Local Brand Awareness',
    status: 'staged',
    suggestedBudgetPerDay: 5,
    targetArea: 'Rock Springs Ridge, Sweetwater, Errol Estate Nextdoor Feeds',
    headline: '10% Honor Discount on Weekly Lawn Care for Veterans & Seniors',
    adCopy:
      'Proud to serve Central Florida homeowners! RedBud Lawn Maintenance LLC offers a recurring 10% honor discount for US Military veterans, first responders, and senior citizens (65+). We cut at 3.75" to 4.0" to protect Floratam turf roots and spot-spray pavers for weeds. Clean screen porches guaranteed.',
    callToAction: 'Book Free On-Site Field Assessment',
    leadsGenerated: 0,
    costSpent: 0,
    estimatedRevenue: 2480,
    simulatedImpressions: 2900,
    setupGuideSteps: [
      'Log into Nextdoor for Business (business.nextdoor.com).',
      'Choose "Local Deals" targeting your home subdivisions in Apopka.',
      'Toggle the deal to "10% Honor Discount" and set budget cap to $35/month.',
      'Incoming Nextdoor recommendations will funnel straight into your Clients Hub.',
    ],
  },
  {
    id: 'camp-003',
    platform: 'google',
    title: 'Google Local Services Ads — "Apopka Lawn Mowing Near Me"',
    tagline: 'Top-of-Search Google Screened Badge for Apopka 32703 & 32712',
    objective: 'Phone Calls',
    status: 'staged',
    suggestedBudgetPerDay: 10,
    targetArea: 'Apopka, Hunt Club, Plymouth, Zellwood, Longwood borders',
    headline: 'Reliable Weekly Lawn Care in Apopka · Call RedBud Directly',
    adCopy:
      'Top-rated Apopka residential lawn service. Weekly mowing, weed trimming, mechanical curb edging, and extension ladder hedge shaping. Licensed Florida LLC. Transparent door hanger estimates and Zelle online payments.',
    callToAction: 'Call Direct: 689-245-4248',
    leadsGenerated: 0,
    costSpent: 0,
    estimatedRevenue: 3800,
    simulatedImpressions: 5600,
    setupGuideSteps: [
      'Visit ads.google.com/local-services-ads.',
      'Submit RedBud Lawn Maintenance LLC business registration & insurance.',
      'Set pay-per-lead phone calls with a weekly limit of $40 to $70.',
      'Calls ring Jesse’s S26 Ultra directly while in the field.',
    ],
  },
  {
    id: 'camp-004',
    platform: 'tiktok',
    title: 'TikTok Local Reels — Satisfying Florida Lawn Transformations',
    tagline: 'Short video clips of overgrown Bahia & St. Augustine edge striping',
    objective: 'Local Brand Awareness',
    status: 'staged',
    suggestedBudgetPerDay: 0,
    targetArea: 'Central Florida / Orlando North Suburbs',
    headline: 'Watch Knee-High Bahia Get Tamed in Rock Springs',
    adCopy:
      'Glossia V06 Smart Glasses POV walkthrough of Florida summer grass surge. Watch crisp 90-degree steel blade curb edging and lanai patio leaf cleanup. DM or call for estimate.',
    callToAction: 'Watch Full Cut & Request Quote',
    leadsGenerated: 0,
    costSpent: 0,
    estimatedRevenue: 980,
    simulatedImpressions: 8900,
    setupGuideSteps: [
      'Capture 15-second POV clips using Glossia V06 Smart Glasses.',
      'Post natively to TikTok/Instagram Reels with tags #Apopka #LawnCare #FloridaTurf.',
      'Promote locally only when scaling crew routes.',
    ],
  },
];

export const INITIAL_AD_ATTRIBUTIONS: AdSourceAttribution[] = [
  {
    id: 'attr-001',
    channelName: 'Vistaprint Door Hangers (3.75"×8.75")',
    platform: 'doorHanger',
    status: 'active',
    totalLeads: 24,
    convertedClients: 11,
    totalRevenue: 2840,
    totalCost: 65,
    cac: 5.91,
    badgeLabel: 'Most Cost Effective',
  },
  {
    id: 'attr-002',
    channelName: 'Nextdoor Organic Recommendations',
    platform: 'nextdoor',
    status: 'active',
    totalLeads: 14,
    convertedClients: 7,
    totalRevenue: 2480,
    totalCost: 0,
    cac: 0,
    badgeLabel: '100% Free Word of Mouth',
  },
  {
    id: 'attr-003',
    channelName: 'Neighbor-to-Neighbor Referrals',
    platform: 'referral',
    status: 'active',
    totalLeads: 16,
    convertedClients: 10,
    totalRevenue: 3640,
    totalCost: 0,
    cac: 0,
    badgeLabel: 'Highest Close Rate',
  },
  {
    id: 'attr-004',
    channelName: 'Google Local Services Ads',
    platform: 'google',
    status: 'staged',
    totalLeads: 0,
    convertedClients: 0,
    totalRevenue: 0,
    totalCost: 0,
    cac: 0,
    badgeLabel: 'Staged for Scale',
  },
  {
    id: 'attr-005',
    channelName: 'Facebook & Instagram Local Ads',
    platform: 'facebook',
    status: 'staged',
    totalLeads: 0,
    convertedClients: 0,
    totalRevenue: 0,
    totalCost: 0,
    cac: 0,
    badgeLabel: 'Staged for Scale',
  },
];

export const JESSE_EASY_STEPS: JesseEasyGuideStep[] = [
  {
    id: 'step-weather-route',
    stepNumber: 1,
    title: "1. Today's Driving Route & Florida Rain Alert",
    tagline: 'See which Apopka lawns you cut first today and if thunderstorms are coming',
    actionButtonLabel: "Open Today's Route",
    targetTab: 'hub',
    explanation:
      'No complicated maps! This screen automatically arranges your Apopka scheduled houses in the fastest driving order so you do not waste gas. The top bar tells you if rain will delay your route.',
    completed: true,
    tips: [
      'Look at the top bar for Apopka rain delays before heading out.',
      'Tap "Optimize Order" to arrange houses from Rock Springs to Wekiva.',
    ],
  },
  {
    id: 'step-glasses-ocr',
    stepNumber: 2,
    title: '2. Smart Glasses Camera & Gate Code Scanner',
    tagline: 'Hands-free camera reads gate pad numbers and street signs for you',
    actionButtonLabel: 'Open Glasses Camera',
    targetTab: 'glasses',
    explanation:
      'Keep your gloves on! Put on your Glossia V06 glasses or use your S26 phone. Tap "Scan Gate Code & Street OCR" and it will read gate keypads and street numbers out loud and copy them right into your quote.',
    completed: true,
    tips: [
      'Glasses microphone lets you dictate notes hands-free.',
      'Tap "Insert Code" to add gate combinations automatically.',
    ],
  },
  {
    id: 'step-quote-calc',
    stepNumber: 3,
    title: '3. Fast 3-Tap Price Quote & Door Hanger',
    tagline: 'Tap lot size, tap grass type, and print or text your customer estimate',
    actionButtonLabel: 'Open Price Quoter',
    targetTab: 'quote',
    explanation:
      'You do not have to do math on scratch paper. Just tap Small, Standard, or Large lot, tap St. Augustine or Bahia, and tap "Job Costing & Crew Pay" to make sure both you and Jen make a fair profit.',
    completed: false,
    tips: [
      'Big +$10 bump buttons work even when wearing thick landscaping gloves.',
      'Tap "Print Door Hanger" to leave a clean card on the front door.',
    ],
  },
  {
    id: 'step-owing-bills',
    stepNumber: 4,
    title: '4. Check Who Owes Money & Send 1-Tap Text',
    tagline: 'See customer unpaid balances and tap one button to text them your Zelle info',
    actionButtonLabel: 'Check Who Owes Money',
    targetTab: 'clients',
    explanation:
      'Never wonder who paid you! Open the "Who Owes & Unpaid Invoices" tab. If Devon or Patricia owes money, tap "SMS Reminder" to send a polite pre-written text with your Zelle info.',
    completed: false,
    tips: [
      'Red badges show who is past due.',
      'Tap "Record Payment" as soon as cash or Zelle comes in.',
    ],
  },
  {
    id: 'step-bud-leaf',
    stepNumber: 5,
    title: '5. Ask Bud the Leaf Anything Aloud',
    tagline: 'Bud is your single RedBud assistant for voice help, turf advice, quotes & navigation',
    actionButtonLabel: 'Open Bud Assistant',
    targetTab: 'hub',
    explanation:
      'Bud is the single built-in assistant for the entire RedBud app. Tap his floating red leaf to toggle Voice Mode on or off, drag him out of the way, or toggle his floating avatar on/off anytime from the top bar.',
    completed: true,
    tips: [
      'Tap Bud’s leaf to toggle Voice Mode ON/OFF, or say "Stop listening".',
      'Even if you hide Bud’s floating leaf avatar, tap "Ask Bud" in the top bar anytime.',
    ],
  },
];

export const COMPANY_WORKSPACE_EMAIL = 'redbudmaintenancellc@gmail.com';
export const AUTHORIZED_REDBUD_TEAM_EMAILS = [
  'redbudmaintenancellc@gmail.com',
  'jesse.redbudlawn@gmail.com',
  'jesse@redbudlawn.com',
  'jen@redbudlawn.com',
  'majikmyc@gmail.com',
];

export const REGISTERED_OPERATORS: OperatorProfile[] = [
  {
    id: 'jesse-s26',
    name: 'Jesse Randolph',
    shortName: 'Jesse',
    role: 'field_lead',
    roleTitle: 'Owner / Field Operations Lead',
    email: 'jesse.redbudlawn@gmail.com',
    device: 'Samsung Galaxy S26 Ultra (Primary Field Device)',
    avatarEmoji: '🚜',
    avatarColor: 'bg-[#1a472a]',
    badgeText: 'Primary Field Lead',
    description: 'On-site yard walkthroughs, smart glasses OCR captures, mowing route execution & gate codes',
    primaryResponsibilities: [
      'Field yard inspections & smart glasses captures',
      'Turf sizing & on-site quote estimates',
      'Mower blade & equipment readiness',
      'Gate codes & customer yard access',
    ],
  },
  {
    id: 'jen-office',
    name: 'Jennifer Rowley',
    shortName: 'Jen',
    role: 'office_billing',
    roleTitle: 'Co-Owner / Dispatch & Billing Hub',
    email: 'redbudmaintenancellc@gmail.com',
    device: 'Office Computer & Dispatch Mobile',
    avatarEmoji: '📋',
    avatarColor: 'bg-[#b91c1c]',
    badgeText: 'Office Billing & Dispatch',
    description: 'Customer billing, invoice follow-ups, Google Sheets master sync, scheduling agreements',
    primaryResponsibilities: [
      'Customer billing & overdue invoice collection',
      'Google Sheets master workbook reconciliation',
      'Customer scheduling agreements & follow-up SMS/Email',
      'Door hanger printing & customer ledger scans',
    ],
  },
  {
    id: 'jesse-pixel',
    name: 'Jesse Randolph (Backup Phone)',
    shortName: 'Jesse',
    role: 'field_lead',
    roleTitle: 'Field Backup Device / Truck Safe Mode',
    email: 'jesse.redbudlawn@gmail.com',
    device: 'Google Pixel 8 Pro (Truck Glovebox Backup)',
    avatarEmoji: '📱',
    avatarColor: 'bg-emerald-800',
    badgeText: 'Truck Backup Device',
    description: 'Secondary field device for emergency gate code lookup, backup camera, and offline truck queue',
    primaryResponsibilities: [
      'Emergency field quote creation & gate code lookup',
      'No-signal truck safe mode outbox sync',
      'Secondary camera captures when main phone is charging',
    ],
  },
  {
    id: 'it-support',
    name: 'Andrew "Drew" Alexander',
    shortName: 'Drew',
    role: 'it_support',
    roleTitle: 'IT Systems Architect & Tech Support',
    email: 'majikmyc@gmail.com',
    device: 'IT Management Console & Mobile',
    avatarEmoji: '💻',
    avatarColor: 'bg-indigo-900',
    badgeText: 'IT Support / Admin',
    description: 'Drew provides IT systems support, Google Sheets/Firebase integration, and Free-Lane zero-credit monitoring for Jesse & Jen.',
    primaryResponsibilities: [
      'Free-Tier Lane credit protection & zero-cost monitoring',
      'Google Sheets & Firebase Firestore database connectivity',
      'System troubleshooting & tech support for Jesse & Jen',
      'Offline truck queue synchronization & recovery',
    ],
  },
];

export const INITIAL_TASKS: OperatorTask[] = [
  // Jen's Priority Tasks (Billing & Office)
  {
    id: 'task-jen-1',
    title: 'Follow up with Patricia Holbrook on $121 Overdue Invoice',
    description: 'Invoice #INV-2026-088 for spot-spraying paver weeds and weekly Floratam mowing is past due. Send friendly Zelle payment reminder to patricia.holbrook@gmail.com.',
    assignedTo: 'jen',
    category: 'billing',
    priority: 'high',
    dueDate: '2026-11-08',
    reminderTime: '10:00 AM',
    isCompleted: false,
    linkedCustomerId: 'cli-101',
    linkedCustomerName: 'Patricia Holbrook',
    linkedAmount: 121,
    notes: 'Senior citizen discount (10%) applied. Dog is usually inside backyard.',
    emailAction: {
      recipientEmail: 'patricia.holbrook@gmail.com',
      recipientName: 'Patricia Holbrook',
      subject: 'RedBud Lawn Maintenance — Friendly Reminder for Invoice #INV-2026-088 ($121.00)',
      templateType: 'invoice_reminder',
      body: `Hi Patricia,\n\nThis is Jennifer Rowley from RedBud Lawn Maintenance LLC here in Apopka.\n\nWe wanted to send a quick friendly reminder regarding invoice #INV-2026-088 for $121.00 for your recent lawn service (including your 10% Senior Honor discount).\n\nYou can easily settle this via Zelle using our business number: 689-245-4248 (RedBud Lawn Maintenance LLC) or by check at our next visit.\n\nThank you for showing your lawn you care!\n\nWarmly,\nJennifer Rowley\nRedBud Lawn Maintenance LLC\nApopka, FL · 689-245-4248`,
    },
    createdAt: '2026-11-07T09:00:00-05:00',
    createdByName: 'System Invoicing Automation',
  },
  {
    id: 'task-jen-2',
    title: 'Google Sheets Master Workbook 2-Way Sync & Reconciliation',
    description: 'Verify 4 new quote rows created by Jesse in the truck sync cleanly into the master Google Sheet without duplicate entries.',
    assignedTo: 'jen',
    category: 'billing',
    priority: 'medium',
    dueDate: '2026-11-09',
    reminderTime: '02:00 PM',
    isCompleted: false,
    linkedCustomerId: 'cli-102',
    linkedCustomerName: 'Marcus Vance',
    notes: 'Ensure military 10% discount column is itemized for tax records.',
    createdAt: '2026-11-07T09:30:00-05:00',
    createdByName: 'Jennifer Rowley',
  },
  {
    id: 'task-jen-3',
    title: 'Print Physical Door Hangers for Rock Springs Ridge Leads',
    description: 'Generate and print 15 official Vistaprint door hangers with cutout knob slits for Marcus Vance and neighboring properties.',
    assignedTo: 'jen',
    category: 'quotes',
    priority: 'medium',
    dueDate: '2026-11-09',
    isCompleted: false,
    notes: 'Jesse will distribute them on Thursday route.',
    createdAt: '2026-11-07T11:00:00-05:00',
    createdByName: 'Jennifer Rowley',
  },

  // Jesse's Priority Tasks (Quotes & Field)
  {
    id: 'task-jesse-1',
    title: 'Walk & Quote 1428 Wekiva Springs Rd (Marcus & Elena Vance)',
    description: 'Inspect 12,400 sq ft corner lot with Glossia V06 glasses. Scan keypad code on left post, inspect knee-high Bahia in back, and confirm 10% Navy veteran discount.',
    assignedTo: 'jesse',
    category: 'quotes',
    priority: 'high',
    dueDate: '2026-11-08',
    reminderTime: '08:30 AM',
    isCompleted: false,
    linkedCustomerId: 'cli-102',
    linkedCustomerName: 'Marcus Vance',
    linkedQuoteId: 'RB-2041',
    linkedAmount: 171,
    notes: 'Gate Code: #4821. Two-pass cut required on first visit.',
    emailAction: {
      recipientEmail: 'marcus.vance@gmail.com',
      recipientName: 'Marcus & Elena Vance',
      subject: 'RedBud Lawn Maintenance — Your Lawn Care Estimate ($171/visit with 10% Military Discount)',
      templateType: 'quote_followup',
      body: `Hi Marcus & Elena,\n\nThis is Jesse Randolph from RedBud Lawn Maintenance LLC.\n\nI personally walked your property at 1428 Wekiva Springs Rd today. With your 12,400 sq ft turf, concrete edging, and hedge trimming, your regular rate is $171/visit including your 10% Military Honor discount.\n\nWe have you slotted for our Thursday Apopka route starting next week! Let us know if you would like me to lock this in.\n\nThank you for your service,\nJesse Randolph\nOwner / Operator, RedBud Lawn Maintenance LLC\n689-245-4248`,
    },
    createdAt: '2026-11-07T08:15:00-05:00',
    createdByName: 'Jesse Randolph',
  },
  {
    id: 'task-jesse-2',
    title: 'Verify Gate Code for Sweetwater Club (#4291 or Unlocked)',
    description: 'Homeowner mentioned dog is kept inside on mowing days; double-check side latch to ensure zero pet escape risk.',
    assignedTo: 'jesse',
    category: 'field_service',
    priority: 'high',
    dueDate: '2026-11-08',
    isCompleted: false,
    linkedCustomerId: 'cli-101',
    linkedCustomerName: 'Patricia Holbrook',
    notes: 'Keypad is on left post. Latch has safety clip.',
    createdAt: '2026-11-07T08:45:00-05:00',
    createdByName: 'Jesse Randolph',
  },
  {
    id: 'task-jesse-3',
    title: 'Equipment Maintenance: Sharpen Rotary Blades for Wet Bahia Route',
    description: 'High moisture surge causes ragged cuts if blades are dull. Swap blades on 52" commercial deck for Thursday route.',
    assignedTo: 'jesse',
    category: 'supplies',
    priority: 'medium',
    dueDate: '2026-11-10',
    isCompleted: false,
    notes: 'Keep spare blade set in truck bed.',
    createdAt: '2026-11-07T12:00:00-05:00',
    createdByName: 'Jesse Randolph',
  },

  // Shared / Both Tasks
  {
    id: 'task-both-1',
    title: 'Review Thursday & Friday Route Optimization (Rock Springs / Hunt Club)',
    description: 'Review the 2-Opt shortest driving sequence between Central Depot and the 8 confirmed stops to minimize fuel and driving time.',
    assignedTo: 'both',
    category: 'field_service',
    priority: 'medium',
    dueDate: '2026-11-11',
    isCompleted: false,
    notes: 'Jen confirms customer keys & Jesse locks navigation into Android Auto.',
    createdAt: '2026-11-07T14:00:00-05:00',
    createdByName: 'Jennifer & Jesse',
  },

  // Drew's IT Support & System Maintenance Tasks
  {
    id: 'task-it-1',
    title: 'Verify Free-Tier Lane $0.00 Developer Credit Protection',
    description: 'Audit server endpoints to ensure Gemini 3.8 Flash model calls remain guarded with minimal token consumption and zero credit charge.',
    assignedTo: 'it',
    category: 'it_systems',
    priority: 'high',
    dueDate: '2026-11-08',
    reminderTime: '09:00 AM',
    isCompleted: false,
    notes: 'Free Tier Lane active. Model: gemini-3.8-flash (thinkingLevel: LOW).',
    createdAt: '2026-11-07T08:00:00-05:00',
    createdByName: 'Drew (IT Support)',
  },
  {
    id: 'task-it-2',
    title: 'Audit Google Sheets & Gmail OAuth Scopes Connectivity',
    description: 'Confirm client OAuth tokens for Sheets and Gmail remain active for automated customer reminders and 2-way sync.',
    assignedTo: 'it',
    category: 'it_systems',
    priority: 'medium',
    dueDate: '2026-11-09',
    reminderTime: '11:00 AM',
    isCompleted: false,
    notes: 'Client ID: 16125802582. Drive and Gmail scopes authorized.',
    createdAt: '2026-11-07T08:30:00-05:00',
    createdByName: 'Drew (IT Support)',
  },
];

export const INITIAL_INVOICING_PREFERENCES: CustomerInvoicingPreference[] = [
  {
    customerId: 'cli-101',
    preferredDelivery: 'email',
    paymentTerms: 'due_on_receipt',
    billingEmail: 'patricia.holbrook@gmail.com',
  },
  {
    customerId: 'cli-102',
    preferredDelivery: 'sms',
    paymentTerms: 'net_15',
    billingEmail: 'marcus.vance@gmail.com',
  },
  {
    customerId: 'cli-103',
    preferredDelivery: 'door_hanger',
    paymentTerms: 'due_on_receipt',
  },
];

export const INITIAL_TEAM_MESSAGES: TeamChatMessage[] = [
  {
    id: 'msg-1',
    senderId: 'it-support',
    senderName: 'Drew',
    senderRole: 'IT Support & Systems Architect',
    senderAvatar: '💻',
    senderColor: 'bg-indigo-900',
    text: "Hey Jesse & Jen! Drew here. I just audited the app setup: both your Galaxy S26 Ultra and the backup Pixel are provisioned with Google Sheets, and the Zero-Cost Free Tier Lane is locked in ($0.00). Let me know if you run into any connection hiccups in the field!",
    timestamp: 'Today · 8:15 AM',
    categoryTag: 'it_alert',
    readBy: ['jesse-s26', 'jen-office'],
  },
  {
    id: 'msg-2',
    senderId: 'jesse-s26',
    senderName: 'Jesse Randolph',
    senderRole: 'Owner / Field Operations Lead',
    senderAvatar: '🚜',
    senderColor: 'bg-[#1a472a]',
    text: "Thanks Drew! Rock Springs Ridge quote for Marcus Vance went through great on the glasses. Gate keypad is #4821. Heading to Sweetwater Club next.",
    timestamp: 'Today · 9:20 AM',
    categoryTag: 'field',
    linkedCustomerName: 'Marcus Vance',
    linkedQuoteId: 'RB-2041',
    readBy: ['jen-office', 'it-support'],
  },
  {
    id: 'msg-3',
    senderId: 'jen-office',
    senderName: 'Jennifer Rowley',
    senderRole: 'Office Dispatch & Billing',
    senderAvatar: '📋',
    senderColor: 'bg-[#b91c1c]',
    text: "Got the Vance quote, Jesse! I generated his physical door hanger estimate and included his 10% military discount. Also checking Patricia Holbrook's $121 overdue invoice next.",
    timestamp: 'Today · 9:35 AM',
    categoryTag: 'billing',
    linkedCustomerName: 'Patricia Holbrook',
    readBy: ['jesse-s26', 'it-support'],
  },
  {
    id: 'msg-4',
    senderId: 'it-support',
    senderName: 'Drew',
    senderRole: 'IT Support & Systems Architect',
    senderAvatar: '💻',
    senderColor: 'bg-indigo-900',
    text: "Jen, I also set up a 1-tap Gmail payment reminder button inside your billing task queue for Patricia. You can preview the polite reminder and send it in 2 seconds.",
    timestamp: 'Today · 10:02 AM',
    categoryTag: 'it_alert',
    readBy: ['jen-office'],
  },
  {
    id: 'msg-5',
    senderId: 'bud',
    senderName: 'Bud the Leaf',
    senderRole: 'Automated RedBud Dispatch AI',
    senderAvatar: '🌱',
    senderColor: 'bg-[#b91c1c]',
    text: "Weather alert for Central Florida: Apopka conditions are clear with 0% rain probability this afternoon. Optimal deck mowing conditions on St. Augustine turf.",
    timestamp: 'Today · 10:15 AM',
    categoryTag: 'general',
    readBy: ['jesse-s26', 'jen-office', 'it-support'],
  },
];


