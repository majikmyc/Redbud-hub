import {
  auth,
  getAccessToken,
  getBusinessSubfolderId,
  googleSignIn,
  logoutGoogle,
  initAuth,
} from './googleDriveService';
import { ClientProfile, QuoteItem, GrassType, FrequencyType, LotTier } from '../types';

export { auth, getAccessToken, googleSignIn, logoutGoogle, initAuth };

export interface RedbudSpreadsheetMeta {
  id: string;
  name: string;
  url: string;
  createdNew: boolean;
  folderId?: string;
}

export const REDBUD_SPREADSHEET_TITLE = 'RedBud Lawn Maintenance - Master Dispatch & Customer Sheet';

/**
 * Searches strictly inside RedBud's isolated 'Dispatch & Route Sheets' Drive folder for an existing
 * RedBud spreadsheet, or creates one and places it inside that business subfolder.
 */
export const findOrCreateRedbudSpreadsheet = async (): Promise<RedbudSpreadsheetMeta> => {
  const token = await getAccessToken();
  if (!token) {
    throw new Error('Please sign in with Google Workspace to access Google Sheets.');
  }

  const dispatchFolderId = await getBusinessSubfolderId(token, 'dispatch');

  // 1. Search strictly inside RedBud's isolated Dispatch subfolder
  const query = encodeURIComponent(
    `'${dispatchFolderId}' in parents and name = '${REDBUD_SPREADSHEET_TITLE}' and mimeType = 'application/vnd.google-apps.spreadsheet' and trashed = false`
  );
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name,webViewLink)`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (searchRes.ok) {
    const searchData = await searchRes.json();
    if (searchData.files && searchData.files.length > 0) {
      const existing = searchData.files[0];
      return {
        id: existing.id,
        name: existing.name,
        url: existing.webViewLink || `https://docs.google.com/spreadsheets/d/${existing.id}/edit`,
        createdNew: false,
        folderId: dispatchFolderId,
      };
    }
  }

  // 2. Create new spreadsheet with 3 organized tabs
  const createRes = await fetch('https://sheets.googleapis.com/v4/spreadsheets', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      properties: {
        title: REDBUD_SPREADSHEET_TITLE,
      },
      sheets: [
        { properties: { title: 'Customers & Invoices', gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: 'Quotes & Estimates', gridProperties: { frozenRowCount: 1 } } },
        { properties: { title: 'Field Route & Stops', gridProperties: { frozenRowCount: 1 } } },
      ],
    }),
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Failed to create Google Spreadsheet: ${errText}`);
  }

  const created = await createRes.json();
  const spreadsheetId = created.spreadsheetId as string;

  // Move spreadsheet directly inside 'Dispatch & Route Sheets' business folder
  try {
    const metaRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(spreadsheetId)}?fields=parents`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const metaData = metaRes.ok ? await metaRes.json() : { parents: [] };
    const previousParents = Array.isArray(metaData.parents) ? metaData.parents.join(',') : '';
    const removeClause = previousParents ? `&removeParents=${encodeURIComponent(previousParents)}` : '';
    await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        spreadsheetId
      )}?addParents=${encodeURIComponent(dispatchFolderId)}${removeClause}`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      }
    );
  } catch {
    // Non-fatal
  }

  const webViewLink = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`;

  return {
    id: spreadsheetId,
    name: REDBUD_SPREADSHEET_TITLE,
    url: webViewLink,
    createdNew: true,
    folderId: dispatchFolderId,
  };
};

/**
 * Pushes customers, quotes, and dispatch stops into the Google Sheet.
 */
export const syncDataToGoogleSheet = async (
  spreadsheetId: string,
  clients: ClientProfile[],
  quotes: QuoteItem[]
): Promise<{ updatedCells: number; spreadsheetUrl: string }> => {
  const token = await getAccessToken();
  if (!token) {
    throw new Error('Please sign in with Google Workspace to sync to Google Sheets.');
  }

  const clientHeader = [
    'Client Name',
    'Phone',
    'Email',
    'Address',
    'Neighborhood',
    'Gate Code',
    'Turf Type',
    'Lot Sq Ft',
    'Frequency',
    'Status',
    'Outstanding Balance ($)',
    'Lifetime Value ($)',
    'Preferred Route Day',
    'Applied Discounts',
    'Notes',
  ];

  const clientRows = clients.map((c) => [
    c.name,
    c.phone,
    c.email || '',
    c.address,
    c.neighborhood,
    c.gateCode || 'None',
    c.grassType,
    c.lotSqFt,
    c.frequency,
    c.status,
    c.outstandingBalance || 0,
    c.lifetimeValue || 0,
    c.preferredDay,
    (c.appliedDiscountIds || []).join(', ') || 'None',
    c.notes || '',
  ]);

  const quoteHeader = [
    'Quote ID',
    'Customer Name',
    'Phone',
    'Address',
    'Neighborhood',
    'Gate Code',
    'Grass Type',
    'Lot Tier',
    'Lot Sq Ft',
    'Frequency',
    'Edging (90°)',
    'Trimming',
    'Weed Spray',
    'Surge Fee',
    'Base Price ($)',
    'First Visit ($)',
    'Recurring/Cut ($)',
    'Monthly Est ($)',
    'Status',
    'Assigned Crew',
    'Preferred Day',
    'Scheduled Date',
    'Field Notes',
    'Created At',
  ];

  const quoteRows = quotes.map((q) => [
    q.id,
    q.customerName,
    q.phone,
    q.address,
    q.neighborhood,
    q.gateCode || 'None',
    q.grassType,
    q.lotTier,
    q.lotSqFt,
    q.frequency,
    q.addOns.concreteEdging ? 'YES' : 'NO',
    q.addOns.palmBushTrimming ? 'YES' : 'NO',
    q.addOns.weedMulchDetail ? 'YES' : 'NO',
    q.addOns.overgrownSurge ? 'YES' : 'NO',
    q.basePrice,
    q.firstVisitTotal,
    q.recurringPerVisit,
    q.estimatedMonthlyRevenue,
    q.status,
    q.assignedCrew,
    q.preferredDay,
    q.scheduledDate,
    q.fieldNotes || '',
    q.createdAt,
  ]);

  const routeHeader = [
    'Stop #',
    'Scheduled Date',
    'Customer Name',
    'Phone',
    'Address',
    'Gate Code',
    'Grass Type',
    'Frequency',
    'Services',
    'Status',
    'Crew',
    'Special Instructions / Field Notes',
  ];

  const routeRows = quotes.map((q, idx) => {
    const servicesList = [
      'Mow & Blow',
      q.addOns.concreteEdging ? '90° Edging' : null,
      q.addOns.palmBushTrimming ? 'Trimming' : null,
      q.addOns.weedMulchDetail ? 'Weed Spray' : null,
      q.addOns.overgrownSurge ? 'Surge Cut' : null,
    ]
      .filter(Boolean)
      .join(', ');

    return [
      idx + 1,
      q.scheduledDate,
      q.customerName,
      q.phone,
      q.address,
      q.gateCode || 'None',
      q.grassType,
      q.frequency,
      servicesList,
      q.status,
      q.assignedCrew,
      q.fieldNotes || '',
    ];
  });

  const batchRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          {
            range: "'Customers & Invoices'!A1:O" + (clientRows.length + 10),
            values: [clientHeader, ...clientRows],
          },
          {
            range: "'Quotes & Estimates'!A1:X" + (quoteRows.length + 10),
            values: [quoteHeader, ...quoteRows],
          },
          {
            range: "'Field Route & Stops'!A1:L" + (routeRows.length + 10),
            values: [routeHeader, ...routeRows],
          },
        ],
      }),
    }
  );

  if (!batchRes.ok) {
    const errText = await batchRes.text();
    throw new Error(`Google Sheets update error: ${errText}`);
  }

  const batchData = await batchRes.json();
  return {
    updatedCells: batchData.totalUpdatedCells || 0,
    spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
  };
};

/**
 * Reads back clients from Google Sheets if Jen edited customer rows in Google Sheets.
 */
export const pullClientsFromGoogleSheet = async (
  spreadsheetId: string
): Promise<ClientProfile[]> => {
  const token = await getAccessToken();
  if (!token) {
    throw new Error('Please sign in with Google Workspace to pull from Google Sheets.');
  }

  const readRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId
    )}/values/'Customers%20%26%20Invoices'!A2:O500`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    }
  );

  if (!readRes.ok) {
    const errText = await readRes.text();
    throw new Error(`Failed to read from Google Sheet: ${errText}`);
  }

  const data = await readRes.json();
  const rows: string[][] = data.values || [];

  return rows.map((r, i) => {
    const rawGrass = r[6] || '';
    const validGrass: GrassType = rawGrass.includes('Bahia')
      ? 'Bahia Turf'
      : rawGrass.includes('Zoysia')
      ? 'Zoysia'
      : rawGrass.includes('Bermuda')
      ? 'Bermuda'
      : 'St. Augustine (Floratam)';

    const rawFreq = r[8] || '';
    const validFreq: FrequencyType = rawFreq.includes('Bi-Weekly')
      ? 'Bi-Weekly (Dry Season)'
      : rawFreq.includes('One-Time')
      ? 'One-Time Cleanup'
      : 'Weekly (Wet Season)';

    const sqFt = Number(r[7]) || 7500;
    const tier: LotTier = sqFt > 14000 ? 'estate' : sqFt > 9500 ? 'large' : sqFt < 5500 ? 'small' : 'standard';

    return {
      id: `client-gsheet-${i + 1}`,
      name: r[0] || 'Unnamed Customer',
      phone: r[1] || '689-245-4248',
      email: r[2] || undefined,
      address: r[3] || 'Apopka, FL',
      neighborhood: r[4] || 'Rock Springs Ridge',
      gateCode: r[5] === 'None' ? '' : r[5] || '',
      grassType: validGrass,
      lotSqFt: sqFt,
      lotTier: tier,
      frequency: validFreq,
      status: 'Active Recurring' as const,
      outstandingBalance: Number(r[10]) || 0,
      lifetimeValue: Number(r[11]) || 0,
      preferredDay: r[12] || 'Thursday',
      appliedDiscountIds: r[13] && r[13] !== 'None' ? r[13].split(',').map((s) => s.trim()) : [],
      notes: r[14] || 'Synced from Google Sheets',
      memberSince: new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' }),
      serviceHistory: [],
    };
  });
};
