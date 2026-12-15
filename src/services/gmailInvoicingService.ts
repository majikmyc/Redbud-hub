import { COMPANY_WORKSPACE_EMAIL } from '../data/initialData';
import { ClientInvoiceRecord, ClientProfile } from '../types';

export interface PaymentGatewayConfig {
  preferredGateway: 'google_pay_stripe' | 'square' | 'zelle' | 'venmo';
  googlePayEnabled: boolean;
  googlePayMerchantName: string;
  googlePayMerchantId: string;
  stripeEnabled: boolean;
  stripePaymentLinkUrl: string;
  squareEnabled: boolean;
  squareCheckoutUrl: string;
  zelleEnabled: boolean;
  zelleEmail: string;
  zellePhone: string;
  venmoEnabled: boolean;
  venmoHandle: string;
  autoSendReceiptOnPayment: boolean;
}

const PAYMENT_CONFIG_STORAGE_KEY = 'REDBUD_PAYMENT_GATEWAY_CONFIG_V1';

export const DEFAULT_PAYMENT_GATEWAY_CONFIG: PaymentGatewayConfig = {
  preferredGateway: 'google_pay_stripe',
  googlePayEnabled: true,
  googlePayMerchantName: 'RedBud Lawn Maintenance LLC',
  googlePayMerchantId: 'BCR2DN4T7REDBUDFL',
  stripeEnabled: true,
  stripePaymentLinkUrl: 'https://buy.stripe.com/redbud-lawn-apopka',
  squareEnabled: true,
  squareCheckoutUrl: 'https://square.link/u/redbudlawnapopka',
  zelleEnabled: true,
  zelleEmail: 'redbudmaintenancellc@gmail.com',
  zellePhone: '689-245-4248',
  venmoEnabled: true,
  venmoHandle: 'RedBudLawnApopka',
  autoSendReceiptOnPayment: true,
};

export function loadPaymentGatewayConfig(): PaymentGatewayConfig {
  try {
    const raw = localStorage.getItem(PAYMENT_CONFIG_STORAGE_KEY);
    if (raw) {
      return { ...DEFAULT_PAYMENT_GATEWAY_CONFIG, ...JSON.parse(raw) };
    }
  } catch {
    // ignore
  }
  return DEFAULT_PAYMENT_GATEWAY_CONFIG;
}

export function savePaymentGatewayConfig(config: PaymentGatewayConfig): void {
  try {
    localStorage.setItem(PAYMENT_CONFIG_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }
}

export interface GmailBillingMessageSummary {
  id: string;
  threadId: string;
  subject: string;
  from: string;
  to: string;
  date: string;
  snippet: string;
  type: 'invoice' | 'receipt' | 'payment_alert' | 'general';
}

export function buildCustomerPaymentCheckoutUrl(
  client: ClientProfile,
  amount: number,
  invoiceId: string,
  config: PaymentGatewayConfig
): string {
  const baseUrl = window.location.origin;
  const params = new URLSearchParams({
    pay_invoice: invoiceId,
    client_id: client.id,
    amount: String(amount),
    customer: client.name,
  });

  if (config.preferredGateway === 'square' && config.squareCheckoutUrl.trim()) {
    return config.squareCheckoutUrl.trim();
  }
  if (config.preferredGateway === 'google_pay_stripe' && config.stripePaymentLinkUrl.trim()) {
    return `${config.stripePaymentLinkUrl.trim()}?client_reference_id=${encodeURIComponent(invoiceId)}&prefilled_email=${encodeURIComponent(client.email || '')}`;
  }
  return `${baseUrl}/?${params.toString()}`;
}

export function buildInvoiceOrReceiptEmailContent(params: {
  mode: 'invoice' | 'receipt' | 'reminder';
  client: ClientProfile;
  invoice?: ClientInvoiceRecord;
  amount: number;
  paymentMethod?: string;
  transactionNote?: string;
  config: PaymentGatewayConfig;
}): { subject: string; plainText: string; htmlBody: string } {
  const { mode, client, invoice, amount, paymentMethod, transactionNote, config } = params;
  const invNumber = invoice?.id || `INV-${new Date().getFullYear()}-${client.id.replace(/[^0-9]/g, '') || '101'}`;
  const serviceDate = invoice?.serviceDate || new Date().toISOString().split('T')[0];
  const dueDate = invoice?.dueDate || 'Due on Receipt';
  const serviceSummary =
    invoice?.notes ||
    invoice?.serviceSummary ||
    `${client.frequency} Lawn Maintenance (${client.grassType}, ${client.lotSqFt.toLocaleString()} sq ft)`;
  const checkoutUrl = buildCustomerPaymentCheckoutUrl(client, amount, invNumber, config);
  const venmoUrl = `https://venmo.com/${config.venmoHandle.replace(/^@/, '')}?txn=pay&amount=${amount}&note=${encodeURIComponent(
    `RedBud Lawn ${invNumber} - ${client.address}`
  )}`;

  const hasMil = client.appliedDiscountIds?.includes('disc-mil');
  const hasSenior = client.appliedDiscountIds?.includes('disc-senior');
  const discountNote =
    hasMil || hasSenior
      ? `Includes 10% ${hasMil ? 'Military / Veteran' : 'Senior Citizen (65+)'} Honor Discount.`
      : '';

  if (mode === 'receipt') {
    const subject = `Payment Receipt (${invNumber}) — RedBud Lawn Maintenance LLC ($${amount.toFixed(2)} Paid)`;
    const plainText = `Hi ${client.name},

Thank you for your payment of $${amount.toFixed(2)} to RedBud Lawn Maintenance LLC!

OFFICIAL PAYMENT RECEIPT
• Receipt / Invoice #: ${invNumber}
• Property Address: ${client.address}
• Service Description: ${serviceSummary}
• Amount Paid: $${amount.toFixed(2)}
• Payment Method: ${(paymentMethod || 'Google Pay / Electronic Payment').toUpperCase()}
• Date Paid: ${new Date().toLocaleDateString()}
• Remaining Account Balance: $${Math.max(0, (client.outstandingBalance || 0)).toFixed(2)}
${transactionNote ? `• Reference Note: ${transactionNote}\n` : ''}
We appreciate the opportunity to care for your lawn in ${client.neighborhood}!

Warm regards,
Jennifer Rowley & Jesse Randolph
RedBud Lawn Maintenance LLC — Apopka, FL
Phone: 689-245-4248 | Email: redbudmaintenancellc@gmail.com`;

    const htmlBody = `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; border: 2px solid #14532d; border-radius: 16px; overflow: hidden; background-color: #ffffff; color: #1e293b;">
  <div style="background: linear-gradient(135deg, #14532d 0%, #1a472a 100%); color: #ffffff; padding: 24px;">
    <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #86efac; font-weight: 700;">Official Paid Receipt · Apopka, FL</div>
    <h2 style="margin: 6px 0 4px; font-size: 22px;">RedBud Lawn Maintenance LLC</h2>
    <div style="font-size: 13px; color: #d1fae5;">Receipt #${invNumber} · Paid in Full ($${amount.toFixed(2)})</div>
  </div>
  <div style="padding: 24px;">
    <p style="margin-top: 0; font-size: 15px;">Hi <strong>${client.name}</strong>,</p>
    <p style="font-size: 14px; line-height: 1.5; color: #334155;">Thank you for your payment! Here is your official receipt for lawn care services at <strong>${client.address}</strong>.</p>
    <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 12px; padding: 16px; margin: 20px 0;">
      <table style="width: 100%; font-size: 13px; border-collapse: collapse;">
        <tr><td style="padding: 6px 0; color: #475569;">Receipt / Invoice #:</td><td style="padding: 6px 0; text-align: right; font-weight: 700;">${invNumber}</td></tr>
        <tr><td style="padding: 6px 0; color: #475569;">Service Date:</td><td style="padding: 6px 0; text-align: right;">${serviceDate}</td></tr>
        <tr><td style="padding: 6px 0; color: #475569;">Service Summary:</td><td style="padding: 6px 0; text-align: right;">${serviceSummary}</td></tr>
        <tr><td style="padding: 6px 0; color: #475569;">Payment Method:</td><td style="padding: 6px 0; text-align: right; font-weight: 700; text-transform: uppercase;">${paymentMethod || 'Google Pay / Card'}</td></tr>
        ${transactionNote ? `<tr><td style="padding: 6px 0; color: #475569;">Reference:</td><td style="padding: 6px 0; text-align: right;">${transactionNote}</td></tr>` : ''}
        <tr style="border-top: 1px solid #bbf7d0;"><td style="padding: 10px 0 4px; font-size: 15px; font-weight: 700; color: #14532d;">Amount Paid:</td><td style="padding: 10px 0 4px; text-align: right; font-size: 18px; font-weight: 800; color: #14532d;">$${amount.toFixed(2)}</td></tr>
      </table>
    </div>
    <p style="font-size: 12px; color: #64748b; margin-top: 20px;">Questions about your service or schedule? Reply directly to this email or call/text us at <strong>689-245-4248</strong>.</p>
  </div>
</div>`;

    return { subject, plainText, htmlBody };
  }

  const isReminder = mode === 'reminder';
  const subject = isReminder
    ? `Friendly Payment Reminder: Invoice ${invNumber} ($${amount.toFixed(2)}) — RedBud Lawn Maintenance`
    : `Invoice ${invNumber} ($${amount.toFixed(2)}) from RedBud Lawn Maintenance LLC`;

  const plainText = `Hi ${client.name},

${
  isReminder
    ? `This is a friendly reminder from Jen & Jesse at RedBud Lawn Maintenance LLC regarding Invoice ${invNumber} for $${amount.toFixed(2)}.`
    : `Thank you for choosing RedBud Lawn Maintenance LLC! Here is your invoice ${invNumber} for lawn maintenance at ${client.address}.`
}

INVOICE SUMMARY
• Invoice #: ${invNumber}
• Property Address: ${client.address} (${client.neighborhood})
• Service Date: ${serviceDate} | Due Date: ${dueDate}
• Service Scope: ${serviceSummary}
${discountNote ? `• Discount Applied: ${discountNote}\n` : ''}• Total Amount Due: $${amount.toFixed(2)}

EASY WAYS TO PAY:
1. Google Pay, Apple Pay, or Credit/Debit Card (Stripe / Square):
   ${checkoutUrl}
${
  config.squareEnabled && config.squareCheckoutUrl
    ? `2. Square Online Checkout (Google Pay & Card):\n   ${config.squareCheckoutUrl}\n`
    : ''
}${
  config.zelleEnabled
    ? `3. Zelle (Zero-Fee Instant Bank Transfer):\n   Send $${amount.toFixed(2)} to ${config.zelleEmail} or ${config.zellePhone}\n`
    : ''
}${
  config.venmoEnabled
    ? `4. Venmo:\n   @${config.venmoHandle.replace(/^@/, '')} (${venmoUrl})\n`
    : ''
}
Once your payment is received, we will automatically email your official paid receipt. Thank you!

Warm regards,
Jennifer Rowley & Jesse Randolph
RedBud Lawn Maintenance LLC — Apopka, FL
689-245-4248 | redbudmaintenancellc@gmail.com`;

  const htmlBody = `
<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; border: 2px solid #14532d; border-radius: 16px; overflow: hidden; background-color: #ffffff; color: #1e293b;">
  <div style="background: linear-gradient(135deg, #14532d 0%, #1a472a 100%); color: #ffffff; padding: 24px;">
    <div style="font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #fde047; font-weight: 700;">${
      isReminder ? 'Friendly Payment Reminder' : 'Customer Lawn Care Invoice'
    }</div>
    <h2 style="margin: 6px 0 4px; font-size: 22px;">RedBud Lawn Maintenance LLC</h2>
    <div style="font-size: 13px; color: #d1fae5;">Invoice #${invNumber} · ${client.address}</div>
  </div>
  <div style="padding: 24px;">
    <p style="margin-top: 0; font-size: 15px;">Hi <strong>${client.name}</strong>,</p>
    <p style="font-size: 14px; line-height: 1.5; color: #334155;">
      ${
        isReminder
          ? `Friendly reminder that Invoice <strong>${invNumber}</strong> for lawn maintenance at <strong>${client.address}</strong> is ready for payment.`
          : `Thank you for trusting RedBud Lawn Maintenance with your property at <strong>${client.address}</strong>! Below is your invoice summary and 1-click payment options.`
      }
    </p>
    <div style="background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 12px; padding: 16px; margin: 18px 0;">
      <table style="width: 100%; font-size: 13px; border-collapse: collapse;">
        <tr><td style="padding: 6px 0; color: #475569;">Invoice #:</td><td style="padding: 6px 0; text-align: right; font-weight: 700;">${invNumber}</td></tr>
        <tr><td style="padding: 6px 0; color: #475569;">Service Date:</td><td style="padding: 6px 0; text-align: right;">${serviceDate}</td></tr>
        <tr><td style="padding: 6px 0; color: #475569;">Due Date:</td><td style="padding: 6px 0; text-align: right; font-weight: 600;">${dueDate}</td></tr>
        <tr><td style="padding: 6px 0; color: #475569;">Service Scope:</td><td style="padding: 6px 0; text-align: right;">${serviceSummary}</td></tr>
        ${
          discountNote
            ? `<tr><td style="padding: 6px 0; color: #b91c1c; font-weight: 600;">Honor Discount:</td><td style="padding: 6px 0; text-align: right; color: #b91c1c; font-weight: 600;">${discountNote}</td></tr>`
            : ''
        }
        <tr style="border-top: 2px solid #cbd5e1;"><td style="padding: 12px 0 4px; font-size: 15px; font-weight: 700; color: #0f172a;">Total Amount Due:</td><td style="padding: 12px 0 4px; text-align: right; font-size: 20px; font-weight: 800; color: #b91c1c;">$${amount.toFixed(2)}</td></tr>
      </table>
    </div>

    <div style="margin: 22px 0; text-align: center;">
      <a href="${checkoutUrl}" style="display: inline-block; background-color: #14532d; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 13px 24px; border-radius: 10px;">
        💳 Pay $${amount.toFixed(2)} with Google Pay / Card (Stripe & Square)
      </a>
    </div>

    <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 10px; padding: 14px; font-size: 12px; color: #166534; line-height: 1.6;">
      <strong>Additional Payment Options:</strong><br/>
      ${
        config.zelleEnabled
          ? `• <strong>Zelle ($0 Fee):</strong> Send <strong>$${amount.toFixed(2)}</strong> to <strong>${config.zelleEmail}</strong> (or ${config.zellePhone})<br/>`
          : ''
      }
      ${
        config.squareEnabled
          ? `• <strong>Square Checkout (Google Pay / Apple Pay):</strong> <a href="${config.squareCheckoutUrl}" style="color: #14532d;">${config.squareCheckoutUrl}</a><br/>`
          : ''
      }
      ${
        config.venmoEnabled
          ? `• <strong>Venmo:</strong> <a href="${venmoUrl}" style="color: #14532d;">@${config.venmoHandle.replace(/^@/, '')}</a>`
          : ''
      }
    </div>

    <p style="font-size: 12px; color: #64748b; margin-top: 20px;">
      Thank you for supporting local Apopka lawn care! Reply to this email or call/text <strong>689-245-4248</strong> anytime.
    </p>
  </div>
</div>`;

  return { subject, plainText, htmlBody };
}

function encodeBase64Url(str: string): string {
  const utf8Bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < utf8Bytes.byteLength; i++) {
    binary += String.fromCharCode(utf8Bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Sends a multipart HTML + plain-text email directly via the user's authenticated Gmail account,
 * setting Reply-To to the RedBud company email address so replies stay in company inbox.
 */
export async function sendGmailMessage(
  accessToken: string,
  params: {
    to: string;
    subject: string;
    plainText: string;
    htmlBody: string;
    replyTo?: string;
  }
): Promise<{ id: string; threadId: string }> {
  const boundary = `redbud_mime_${Date.now()}`;
  const cleanTo = params.to.replace(/[\r\n]/g, '').trim();
  const cleanReplyTo = (params.replyTo || COMPANY_WORKSPACE_EMAIL).replace(/[\r\n]/g, '').trim();
  const cleanSubject = params.subject.replace(/[\r\n]/g, ' ');

  const rawMime = [
    `To: ${cleanTo}`,
    `Reply-To: ${cleanReplyTo}`,
    `Subject: =?UTF-8?B?${btoa(unescape(encodeURIComponent(cleanSubject)))}?=`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 7bit',
    '',
    params.plainText,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: 7bit',
    '',
    params.htmlBody,
    '',
    `--${boundary}--`,
  ].join('\r\n');

  const rawEncoded = encodeBase64Url(rawMime);

  const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ raw: rawEncoded }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gmail API send failed (${res.status}): ${errText}`);
  }

  return await res.json();
}

/**
 * Fetches recent RedBud-specific business billing, invoice, or receipt emails from Gmail.
 * Excludes unrelated personal bank/Stripe/Zelle correspondence.
 */
export async function fetchRecentBillingEmails(
  accessToken: string
): Promise<GmailBillingMessageSummary[]> {
  const query = encodeURIComponent(
    `("RedBud" OR to:${COMPANY_WORKSPACE_EMAIL} OR from:${COMPANY_WORKSPACE_EMAIL})`
  );
  const listRes = await fetch(
    `https://gmail.googleapis.com/gmail/v1/users/me/messages?q=${query}&maxResults=8`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!listRes.ok) {
    throw new Error(`Failed to read Gmail messages (${listRes.status})`);
  }

  const listData = await listRes.json();
  const messages: Array<{ id: string; threadId: string }> = listData.messages || [];
  if (messages.length === 0) return [];

  const summaries = await Promise.all(
    messages.slice(0, 6).map(async (msg) => {
      try {
        const detailRes = await fetch(
          `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msg.id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Date`,
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          }
        );
        if (!detailRes.ok) return null;
        const detail = await detailRes.json();
        const headers: Array<{ name: string; value: string }> = detail.payload?.headers || [];
        const getHeader = (name: string) =>
          headers.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';

        const subject = getHeader('Subject') || '(No Subject)';
        const from = getHeader('From');
        const to = getHeader('To');
        const date = getHeader('Date');
        const snippet = detail.snippet || '';

        const lower = `${subject} ${snippet}`.toLowerCase();
        let type: GmailBillingMessageSummary['type'] = 'general';
        if (lower.includes('receipt') || lower.includes('paid')) type = 'receipt';
        else if (lower.includes('zelle') || lower.includes('stripe') || lower.includes('square'))
          type = 'payment_alert';
        else if (lower.includes('invoice') || lower.includes('due')) type = 'invoice';

        return {
          id: msg.id,
          threadId: msg.threadId,
          subject,
          from,
          to,
          date,
          snippet,
          type,
        };
      } catch {
        return null;
      }
    })
  );

  return summaries.filter((item): item is GmailBillingMessageSummary => item !== null);
}

/**
 * Triggers native browser Google Pay / W3C PaymentRequest sheet when supported on Android Chrome
 */
export async function triggerNativeGooglePaySheet(params: {
  amount: number;
  customerName: string;
  invoiceId: string;
  config: PaymentGatewayConfig;
}): Promise<{ completed: boolean; methodLabel: string; referenceId: string }> {
  const { amount, invoiceId, config } = params;

  if (typeof window !== 'undefined' && 'PaymentRequest' in window) {
    try {
      const supportedInstruments: PaymentMethodData[] = [
        {
          supportedMethods: 'https://google.com/pay',
          data: {
            environment: 'TEST',
            apiVersion: 2,
            apiVersionMinor: 0,
            merchantInfo: {
              merchantId: config.googlePayMerchantId || 'BCR2DN4T7REDBUDFL',
              merchantName: config.googlePayMerchantName || 'RedBud Lawn Maintenance LLC',
            },
            allowedPaymentMethods: [
              {
                type: 'CARD',
                parameters: {
                  allowedAuthMethods: ['PAN_ONLY', 'CRYPTOGRAM_3DS'],
                  allowedCardNetworks: ['VISA', 'MASTERCARD', 'AMEX', 'DISCOVER'],
                },
                tokenizationSpecification: {
                  type: 'PAYMENT_GATEWAY',
                  parameters: {
                    gateway: 'stripe',
                    'stripe:version': '2020-08-27',
                    'stripe:publishableKey': 'pk_test_redbud_apopka',
                  },
                },
              },
            ],
          },
        },
      ];

      const details: PaymentDetailsInit = {
        total: {
          label: `RedBud Lawn Maintenance (${invoiceId})`,
          amount: {
            currency: 'USD',
            value: amount.toFixed(2),
          },
        },
      };

      const request = new PaymentRequest(supportedInstruments, details);
      const canMakePayment = await request.canMakePayment().catch(() => false);
      if (canMakePayment) {
        const response = await request.show();
        await response.complete('success');
        return {
          completed: true,
          methodLabel: 'Google Pay (G Pay)',
          referenceId: `GPAY-${Date.now().toString().slice(-6)}`,
        };
      }
    } catch {
      // Fall through to simulated/hosted Google Pay checkout confirmation
    }
  }

  return {
    completed: false,
    methodLabel: 'Google Pay / Stripe Checkout',
    referenceId: `GPAY-${Date.now().toString().slice(-6)}`,
  };
}
