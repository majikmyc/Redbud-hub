import { ClientProfile, OperatorTask, QuoteItem } from '../types';
import { AUTHORIZED_REDBUD_TEAM_EMAILS } from '../data/initialData';
import {
  auth,
  getBusinessSubfolderId,
  getWorkspaceTokenOwnerEmail,
} from './googleDriveService';

export const REDBUD_BUSINESS_CALENDAR_SUMMARY = 'RedBud Lawn Maintenance — Dispatch & Routes';

let cachedBusinessCalendarId: string | null = null;
let cachedBusinessCalendarOwner: string | null = null;

export interface CalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  location?: string;
  start: {
    dateTime?: string;
    date?: string;
  };
  end: {
    dateTime?: string;
    date?: string;
  };
  htmlLink?: string;
  status?: string;
}

export interface GoogleDocSummary {
  id: string;
  name: string;
  modifiedTime?: string;
  webViewLink?: string;
}

/**
 * Finds or creates a dedicated secondary Google Calendar strictly for RedBud Lawn Maintenance business stops.
 * Personal calendars and personal calendar events are never read or modified.
 */
export async function getOrCreateRedBudBusinessCalendar(accessToken: string): Promise<string> {
  const owner =
    getWorkspaceTokenOwnerEmail() || (auth.currentUser?.email || '').trim().toLowerCase() || 'active';

  if (cachedBusinessCalendarId && cachedBusinessCalendarOwner === owner) {
    return cachedBusinessCalendarId;
  }

  // 1. Search the user's calendar list for the dedicated RedBud Dispatch calendar
  const listRes = await fetch(
    'https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=writer',
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (listRes.ok) {
    const listData = await listRes.json();
    const items: Array<{ id?: string; summary?: string }> = Array.isArray(listData.items)
      ? listData.items
      : [];
    const match = items.find((c) => c.summary === REDBUD_BUSINESS_CALENDAR_SUMMARY && c.id);
    if (match?.id) {
      cachedBusinessCalendarId = match.id;
      cachedBusinessCalendarOwner = owner;
      return match.id;
    }
  }

  // 2. Create the dedicated secondary business calendar if not present
  const createRes = await fetch('https://www.googleapis.com/calendar/v3/calendars', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      summary: REDBUD_BUSINESS_CALENDAR_SUMMARY,
      description:
        'Dedicated business dispatch & lawn maintenance schedule for RedBud Lawn Maintenance LLC (Jesse, Jen & Drew). Personal calendars remain private.',
      timeZone: 'America/New_York',
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Failed to provision RedBud Business Calendar (${createRes.status}): ${errText}`);
  }

  const created = await createRes.json();
  cachedBusinessCalendarId = created.id as string;
  cachedBusinessCalendarOwner = owner;
  return created.id as string;
}

/**
 * Shares ONLY the dedicated RedBud Business Calendar with authorized team emails (never 'primary').
 * Caller MUST obtain explicit UI confirmation before invoking.
 */
export async function shareRedBudBusinessCalendarWithTeam(
  accessToken: string,
  calendarId: string,
  recipientEmails: string[] = AUTHORIZED_REDBUD_TEAM_EMAILS
): Promise<{ sharedWith: string[]; skipped: string[] }> {
  const allowedSet = new Set(AUTHORIZED_REDBUD_TEAM_EMAILS.map((e) => e.toLowerCase()));
  const currentOwner = (
    getWorkspaceTokenOwnerEmail() || auth.currentUser?.email || ''
  )
    .trim()
    .toLowerCase();

  const targets = Array.from(
    new Set(
      recipientEmails
        .map((e) => e.trim().toLowerCase())
        .filter((e) => e && allowedSet.has(e) && e !== currentOwner)
    )
  );

  const sharedWith: string[] = [];
  const skipped: string[] = [];

  for (const email of targets) {
    try {
      const res = await fetch(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/acl?sendNotifications=false`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            role: 'writer',
            scope: {
              type: 'user',
              value: email,
            },
          }),
        }
      );
      if (res.ok) {
        sharedWith.push(email);
      } else {
        skipped.push(email);
      }
    } catch {
      skipped.push(email);
    }
  }

  return { sharedWith, skipped };
}

/**
 * Fetches upcoming business events strictly from the dedicated RedBud Dispatch & Routes Calendar
 */
export async function listUpcomingCalendarEvents(
  accessToken: string,
  maxResults = 15
): Promise<CalendarEventItem[]> {
  const calendarId = await getOrCreateRedBudBusinessCalendar(accessToken);
  const timeMin = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
    calendarId
  )}/events?timeMin=${encodeURIComponent(
    timeMin
  )}&maxResults=${maxResults}&singleEvents=true&orderBy=startTime`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`RedBud Calendar API error (${res.status}): ${errText}`);
  }

  const data = await res.json();
  return Array.isArray(data.items) ? data.items : [];
}

/**
 * Computes the next occurrence YYYY-MM-DD for a preferred route day (Monday-Sunday & Every Other Weekend)
 */
export function getNextRouteDateIso(preferredDay?: string, existingDate?: string): string {
  if (existingDate && /^\d{4}-\d{2}-\d{2}$/.test(existingDate)) {
    return existingDate;
  }
  const dayMap: Record<string, number> = {
    Sunday: 0,
    Monday: 1,
    Tuesday: 2,
    Wednesday: 3,
    Thursday: 4,
    Friday: 5,
    Saturday: 6,
    'Every Other Weekend': 6,
    'Every Other Saturday': 6,
    'Every Other Sunday': 0,
  };
  const targetDay = dayMap[preferredDay || 'Tuesday'] ?? 2;
  const now = new Date();
  const currentDay = now.getDay();
  let daysAhead = (targetDay - currentDay + 7) % 7;
  if (daysAhead === 0) daysAhead = 1;
  const targetDate = new Date(now);
  targetDate.setDate(now.getDate() + daysAhead);
  return targetDate.toISOString().split('T')[0];
}

/**
 * Creates an event strictly on the dedicated RedBud Business Calendar for a customer quote / route stop.
 * NOTE: Caller MUST obtain explicit user confirmation before invoking this mutating API call.
 */
export async function createQuoteCalendarEvent(
  accessToken: string,
  quote: QuoteItem,
  options?: {
    dateIso?: string;
    startHour?: number;
    durationMinutes?: number;
  }
): Promise<CalendarEventItem> {
  const calendarId = await getOrCreateRedBudBusinessCalendar(accessToken);
  const dateStr = options?.dateIso || getNextRouteDateIso(quote.preferredDay, quote.scheduledDate);
  const startHour = options?.startHour ?? 9;
  const durationMinutes = options?.durationMinutes ?? 60;

  const startDate = new Date(`${dateStr}T${String(startHour).padStart(2, '0')}:00:00`);
  const endDate = new Date(startDate.getTime() + durationMinutes * 60 * 1000);

  const addOnLabels: string[] = [];
  if (quote.addOns?.concreteEdging) addOnLabels.push('90° Steel Blade Concrete Edging');
  if (quote.addOns?.palmBushTrimming) addOnLabels.push('Hedge & Ornamental Trimming');
  if (quote.addOns?.weedMulchDetail) addOnLabels.push('Driveway & Bed Weed Spray');
  if (quote.addOns?.overgrownSurge) addOnLabels.push('Overgrown First-Cut Surge');
  if (quote.addOns?.greenWasteHaul) addOnLabels.push('Green Waste Haul-Away');

  const descriptionLines = [
    `RedBud Lawn Maintenance LLC — Scheduled Route Stop`,
    `Customer: ${quote.customerName} (${quote.phone})`,
    `Address: ${quote.address}`,
    `Gate Code: ${quote.gateCode || 'None'}`,
    `Turf & Lot: ${quote.grassType} · ${quote.lotSqFt.toLocaleString()} sq ft (${quote.lotTier})`,
    `Frequency: ${quote.frequency} (${quote.preferredDay} Route)`,
    `Visit Rate: $${quote.recurringPerVisit}/visit (First Visit: $${quote.firstVisitTotal})`,
    addOnLabels.length > 0 ? `Included Services: ${addOnLabels.join(', ')}` : 'Included Services: Standard Mow, Trim & Blow',
    quote.fieldNotes ? `Field Notes: ${quote.fieldNotes}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const eventBody = {
    summary: `RedBud Mow: ${quote.customerName} ($${quote.recurringPerVisit}) — Gate ${quote.gateCode || 'None'}`,
    location: quote.address,
    description: descriptionLines,
    start: {
      dateTime: startDate.toISOString(),
      timeZone: 'America/New_York',
    },
    end: {
      dateTime: endDate.toISOString(),
      timeZone: 'America/New_York',
    },
    reminders: {
      useDefault: false,
      overrides: [
        { method: 'popup', minutes: 30 },
      ],
    },
  };

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(eventBody),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to create RedBud Calendar event (${res.status}): ${errText}`);
  }

  return await res.json();
}

/**
 * Creates a business event strictly on the RedBud Business Calendar from an OperatorTask.
 * NOTE: Caller MUST obtain explicit user confirmation before invoking this mutating API call.
 */
export async function createTaskCalendarEvent(
  accessToken: string,
  task: OperatorTask
): Promise<CalendarEventItem> {
  const calendarId = await getOrCreateRedBudBusinessCalendar(accessToken);
  const dateStr =
    task.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(task.dueDate)
      ? task.dueDate
      : new Date().toISOString().split('T')[0];

  const startDate = new Date(`${dateStr}T09:00:00`);
  const endDate = new Date(startDate.getTime() + 45 * 60 * 1000);

  const eventBody = {
    summary: `RedBud Task [${task.priority.toUpperCase()}]: ${task.title}`,
    description: `${task.description}\nAssigned To: ${task.assignedTo.toUpperCase()}\nCreated By: ${task.createdByName}${
      task.linkedCustomerName ? `\nCustomer: ${task.linkedCustomerName}` : ''
    }`,
    start: {
      dateTime: startDate.toISOString(),
      timeZone: 'America/New_York',
    },
    end: {
      dateTime: endDate.toISOString(),
      timeZone: 'America/New_York',
    },
  };

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendarId)}/events`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(eventBody),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to create task event (${res.status}): ${errText}`);
  }

  return await res.json();
}

/**
 * Deletes an event strictly from the RedBud Business Calendar.
 * NOTE: Caller MUST obtain explicit user confirmation before invoking this mutating API call.
 */
export async function deleteCalendarEvent(
  accessToken: string,
  eventId: string
): Promise<void> {
  const calendarId = await getOrCreateRedBudBusinessCalendar(accessToken);
  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
      calendarId
    )}/events/${encodeURIComponent(eventId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!res.ok && res.status !== 204) {
    const errText = await res.text();
    throw new Error(`Failed to delete RedBud Calendar event (${res.status}): ${errText}`);
  }
}

/**
 * Lists Google Docs strictly stored inside the isolated RedBud 'Customer Agreements & Docs' business folder.
 */
export async function listRecentGoogleDocs(
  accessToken: string,
  maxResults = 12
): Promise<GoogleDocSummary[]> {
  const agreementsFolderId = await getBusinessSubfolderId(accessToken, 'agreements');
  const q = encodeURIComponent(
    `'${agreementsFolderId}' in parents and mimeType = 'application/vnd.google-apps.document' and trashed = false`
  );
  const url = `https://www.googleapis.com/drive/v3/files?q=${q}&pageSize=${maxResults}&orderBy=modifiedTime desc&fields=files(id,name,modifiedTime,webViewLink)`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`RedBud Docs folder list error (${res.status}): ${errText}`);
  }

  const data = await res.json();
  return Array.isArray(data.files) ? data.files : [];
}

/**
 * Reads the plain text content of a Google Doc via the Google Docs v1 API
 */
export async function readGoogleDocText(
  accessToken: string,
  documentId: string
): Promise<{ title: string; text: string; documentId: string }> {
  const res = await fetch(`https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Google Docs read error (${res.status}): ${errText}`);
  }

  const doc = await res.json();
  const content = doc.body?.content || [];
  const paragraphs: string[] = [];

  for (const structuralElement of content) {
    if (structuralElement.paragraph?.elements) {
      let line = '';
      for (const el of structuralElement.paragraph.elements) {
        if (el.textRun?.content) {
          line += el.textRun.content;
        }
      }
      if (line) paragraphs.push(line);
    }
  }

  return {
    documentId: doc.documentId || documentId,
    title: doc.title || 'Untitled Document',
    text: paragraphs.join(''),
  };
}

/**
 * Creates a formatted Google Doc containing a Customer Lawn Service Proposal & Written Agreement,
 * populated via Docs API and filed cleanly into RedBud's 'Customer Agreements & Docs' business subfolder.
 * NOTE: Caller MUST obtain explicit user confirmation before invoking this mutating API call.
 */
export async function createCustomerProposalGoogleDoc(
  accessToken: string,
  quote: QuoteItem,
  client?: ClientProfile | null
): Promise<{ documentId: string; title: string; webViewLink: string }> {
  const docTitle = `RedBud Lawn Service Agreement & Estimate — ${quote.customerName} (${new Date().toLocaleDateString()})`;
  const agreementsFolderId = await getBusinessSubfolderId(accessToken, 'agreements');

  // 1. Create blank Google Doc
  const createRes = await fetch('https://docs.googleapis.com/v1/documents', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ title: docTitle }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Failed to create Google Doc (${createRes.status}): ${errText}`);
  }

  const createdDoc = await createRes.json();
  const documentId = createdDoc.documentId as string;

  // Move doc into isolated business agreements subfolder
  try {
    const metaRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(documentId)}?fields=parents`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    const metaData = metaRes.ok ? await metaRes.json() : { parents: [] };
    const previousParents = Array.isArray(metaData.parents) ? metaData.parents.join(',') : '';
    const removeClause = previousParents ? `&removeParents=${encodeURIComponent(previousParents)}` : '';
    await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        documentId
      )}?addParents=${encodeURIComponent(agreementsFolderId)}${removeClause}`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
  } catch {
    // Non-fatal if already placed or restricted
  }

  const hasMilDiscount = quote.appliedDiscountIds?.includes('disc-mil');
  const hasSeniorDiscount = quote.appliedDiscountIds?.includes('disc-senior');

  const agreementText = [
    `REDBUD LAWN MAINTENANCE LLC — OFFICIAL CUSTOMER ESTIMATE & SERVICE AGREEMENT`,
    `Apopka, FL 32703 / 32712 · Phone: 689-245-4248 · Email: redbudmaintenancellc@gmail.com`,
    `================================================================================`,
    ``,
    `DATE ISSUED: ${new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}`,
    `QUOTE / AGREEMENT ID: ${quote.id}`,
    `STATUS: ${quote.status.toUpperCase()}`,
    ``,
    `1. CUSTOMER & PROPERTY INFORMATION`,
    `--------------------------------------------------------------------------------`,
    `• Customer Name: ${quote.customerName}`,
    `• Service Address: ${quote.address}`,
    `• Neighborhood: ${quote.neighborhood || 'Apopka / Rock Springs'}`,
    `• Phone Number: ${quote.phone}`,
    `• Email Address: ${client?.email || 'On File'}`,
    `• Gate / Entry Code: ${quote.gateCode || 'None Required'}`,
    `• Turfgrass Variety: ${quote.grassType}`,
    `• Measured Lot Size: ${quote.lotSqFt.toLocaleString()} sq ft (${quote.lotTier.toUpperCase()} Tier)`,
    ``,
    `2. SCHEDULE & INCLUDED LAWN MAINTENANCE SERVICES`,
    `--------------------------------------------------------------------------------`,
    `• Service Frequency: ${quote.frequency} (Weekly May–October Wet Season / Bi-Weekly Nov–April Dry Season)`,
    `• Assigned Route Day: ${quote.preferredDay}`,
    `• Precision Turf Mowing: Commercial rotary deck set to optimal Central Florida turf height (3.5"–4.0" for St. Augustine Floratam).`,
    `• String Trimming & Hard-Surface Blowing: All fence lines, trees, beds, driveways, patios, and walkways blown clean after every visit.`,
    `• 90° Steel-Blade Concrete Edging: ${quote.addOns?.concreteEdging ? 'INCLUDED' : 'Optional (+$15/visit)'}`,
    `• Shrub, Hedge & Minor Palm Trimming (Up to 16 ft Extension Ladder): ${quote.addOns?.palmBushTrimming ? 'INCLUDED' : 'Optional (+$45/visit)'}`,
    `• Driveway & Bed Post-Emergent Weed Spraying: ${quote.addOns?.weedMulchDetail ? 'INCLUDED' : 'Optional (+$25/visit)'}`,
    `• Overgrown First-Cut Recovery Surcharge: ${quote.addOns?.overgrownSurge ? 'APPLIED ON FIRST VISIT' : 'Not Required'}`,
    `• Green Waste Haul-Away: ${quote.addOns?.greenWasteHaul ? 'INCLUDED' : 'Curbside Bagging'}`,
    ``,
    `3. TRANSPARENT PRICING & COMMUNITY DISCOUNTS`,
    `--------------------------------------------------------------------------------`,
    `• Base Mowing Rate: $${quote.basePrice.toFixed(2)} / visit`,
    `• Community Discounts Applied: ${
      hasMilDiscount && hasSeniorDiscount
        ? '10% Military Veteran + 10% Senior Citizen Discount'
        : hasMilDiscount
        ? '10% Military / Veteran / First Responder Discount'
        : hasSeniorDiscount
        ? '10% Senior Citizen (65+) Discount'
        : 'Standard Neighborhood Rate'
    }`,
    `• RECURRING PER-VISIT TOTAL: $${quote.recurringPerVisit.toFixed(2)} / visit`,
    `• FIRST VISIT TOTAL: $${quote.firstVisitTotal.toFixed(2)}`,
    `• ESTIMATED MONTHLY INVESTMENT: $${quote.estimatedMonthlyRevenue.toFixed(2)} / month`,
    ``,
    `4. FIELD NOTES & SPECIAL PROPERTY INSTRUCTIONS`,
    `--------------------------------------------------------------------------------`,
    `${quote.fieldNotes || 'Keep side gate latched after mowing. Blow all clippings clear of driveway and AC pad.'}`,
    ``,
    `5. PAYMENT METHODS & AUTHORIZATION`,
    `--------------------------------------------------------------------------------`,
    `• Zelle (Zero Fee): 689-245-4248 or redbudmaintenancellc@gmail.com`,
    `• Venmo: @RedBudLawnApopka`,
    `• Google Pay / Credit Card / Cash / Check accepted upon completion.`,
    ``,
    `Customer Signature: ____________________________________   Date: _______________`,
    ``,
    `RedBud Operator: Jesse Randolph & Jennifer Rowley — RedBud Lawn Maintenance LLC`,
    ``,
  ].join('\n');

  // 2. Populate the document body via Docs batchUpdate
  const batchRes = await fetch(
    `https://docs.googleapis.com/v1/documents/${encodeURIComponent(documentId)}:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        requests: [
          {
            insertText: {
              location: { index: 1 },
              text: agreementText,
            },
          },
        ],
      }),
    }
  );

  if (!batchRes.ok) {
    const errText = await batchRes.text();
    throw new Error(`Failed to write content to Google Doc (${batchRes.status}): ${errText}`);
  }

  return {
    documentId,
    title: docTitle,
    webViewLink: `https://docs.google.com/document/d/${documentId}/edit`,
  };
}
