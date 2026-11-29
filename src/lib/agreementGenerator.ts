/**
 * Generates a printable Ghana Partnership Agreement letter for a Cartsy partner institution.
 * Follows plain-English, 2-3 page formal layout with numbered clauses, fee/split table,
 * signature & witness blocks, page-bottom initials, and "Items to confirm before signing".
 */

export interface AgreementInput {
  name: string;
  contact_email?: string | null;
  agreed_amount?: number | string | null;
  cartsy_pct?: number | null;
  revenue_split_pct: number; // Institution's %
  contract_notes?: string | null;
  created_at?: string;
  school_address?: string | null;
  head_name?: string | null;
  head_title?: string | null;
  programme_name?: string | null;
  fee_collector?: string | null;
  payment_days?: number | string | null;
  payment_event?: string | null;
}

function fmtGHS(n: number): string {
  return `GHS ${n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function generateAgreementText(input: AgreementInput): string {
  const schoolName = input.name?.trim() || '[SCHOOL NAME]';
  const schoolAddress = input.school_address?.trim() || '[SCHOOL ADDRESS]';
  const headName = input.head_name?.trim() || "[HEAD'S NAME]";
  const headTitle = input.head_title?.trim() || '[TITLE]';
  const programmeName = input.programme_name?.trim() || '[CAKE MAKING / CATERING / COOKING]';
  const feeCollector = input.fee_collector?.trim() || '[INSTITUTION / PROVIDER]';
  const hasPayDays = input.payment_days != null && String(input.payment_days).trim() !== '';
  const paymentDays = hasPayDays ? String(input.payment_days).trim() : '[NUMBER]';
  const paymentEvent = input.payment_event?.trim() || '[EVENT, e.g. each graduation]';

  const schoolPct = Number(input.revenue_split_pct ?? 55);
  const cartsyPct = input.cartsy_pct != null ? Number(input.cartsy_pct) : 100 - schoolPct;

  const hasFee = input.agreed_amount != null && Number(input.agreed_amount) > 0;
  const feeNum = hasFee ? Number(input.agreed_amount) : null;
  const feeStr = feeNum != null ? fmtGHS(feeNum) : '[GHS AMOUNT]';
  const cartsyAmtStr = feeNum != null ? fmtGHS((feeNum * cartsyPct) / 100) : '[CARTSY AMOUNT IN GHS]';
  const schoolAmtStr = feeNum != null ? fmtGHS((feeNum * schoolPct) / 100) : '[INSTITUTION AMOUNT IN GHS]';

  const dateStr = input.created_at
    ? new Date(input.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : '[DATE]';

  const emailLine = input.contact_email?.trim() ? ` (Email: ${input.contact_email.trim()})` : '';
  const notesLine = input.contract_notes?.trim()
    ? `\nAdditional Agreed Notes: ${input.contract_notes.trim()}\n`
    : '';

  const blanks: string[] = [
    ...(schoolName === '[SCHOOL NAME]' ? ['[SCHOOL NAME] — Official registered name of the Institution'] : []),
    '[DATE] — Date of signing (if different from draft date)',
    ...(schoolAddress === '[SCHOOL ADDRESS]' ? ['[SCHOOL ADDRESS] — Physical and postal address of the Institution'] : []),
    ...(headName === "[HEAD'S NAME]" ? ["[HEAD'S NAME] — Full name of the Institution's authorised representative"] : []),
    ...(headTitle === '[TITLE]' ? ['[TITLE] — Official title/role of the Institution representative (e.g. Principal, Director)'] : []),
    ...(programmeName === '[CAKE MAKING / CATERING / COOKING]' ? ['[CAKE MAKING / CATERING / COOKING] — Specific programme(s) covered under this agreement'] : []),
    ...(feeNum == null ? ['[GHS AMOUNT] — Fee per graduate for the 6-month sponsored store'] : []),
    ...(feeCollector === '[INSTITUTION / PROVIDER]' ? ['[INSTITUTION / PROVIDER] — Party responsible for collecting the graduate fee'] : []),
    ...(!hasPayDays || paymentEvent === '[EVENT, e.g. each graduation]'
      ? [`${paymentDays} days before ${paymentEvent} — Payment settlement deadline and trigger event`]
      : []),
    '[MOBILE MONEY / BANK TRANSFER] — Agreed payment method and account details',
    '[1 YEAR] — Initial duration of the agreement',
    '[30] days — Written notice period to terminate the agreement',
    '[14] days — Amicable dispute resolution period',
    '[MEDIATION / THE COURTS OF GHANA] — Formal dispute resolution forum',
    'Witness 1 & Witness 2 — Full names, signatures, and dates',
  ];

  return `PARTNERSHIP AGREEMENT
(Graduate Sponsored Store Programme — Ghana)

Date: ${dateStr}

1. PARTIES
This Partnership Agreement ("this Agreement") is made between:
1.1 Cartsy, represented by Prince Henry, Founder (usecartsy.me), hereinafter referred to as "the Provider"; and
1.2 ${schoolName}, of ${schoolAddress}${emailLine}, represented by ${headName}, ${headTitle}, hereinafter referred to as "the Institution".
(Each a "Party" and together "the Parties".)

2. BACKGROUND
Cartsy is an online store platform for small sellers. Customers browse a store, enter their name and delivery location, and send their order to the seller on WhatsApp. Sellers share their store link on social media such as Instagram, TikTok, and Snapchat. The Institution wishes to give each graduate of its ${programmeName} programme a sponsored Cartsy store to help them start and grow their business.

3. NUMBERED CLAUSES

1. Service
Each graduate receives a sponsored Cartsy store for six (6) months, starting on the date the graduate redeems their access code. The service includes store creation, a product catalogue, a shareable store link, order notifications, and technical support.

2. Access Codes and Graduate Intake Link
Once the agreed payment has been received, the Provider will send the Institution a dedicated graduate intake link to share with its graduates. Each graduate must complete the form on that link with their name and details to claim their one (1) single-use access code within seven (7) days of the link being sent.

3. Fee
The fee is ${feeStr} per graduate for the 6-month sponsored store period, included in the Institution's graduation or course fees.${notesLine}

4. Revenue Split
For each graduate fee, the Provider receives ${cartsyPct}% and the Institution receives ${schoolPct}%.

   FEE AND REVENUE SPLIT SUMMARY (PER GRADUATE)
   +-----------------------------------+--------------+------------------+
   | Item                              | Share (%)    | Amount (GHS)     |
   +-----------------------------------+--------------+------------------+
   | Total Fee per Graduate (6 months) | 100%         | ${feeStr.padEnd(16)} |
   | Provider (Cartsy) Share           | ${String(cartsyPct + '%').padEnd(12)} | ${cartsyAmtStr.padEnd(16)} |
   | Institution Share                 | ${String(schoolPct + '%').padEnd(12)} | ${schoolAmtStr.padEnd(16)} |
   +-----------------------------------+--------------+------------------+

5. Collection and Payment
The ${feeCollector} collects the fee. The other Party's share shall be paid ${paymentDays} days before ${paymentEvent}, by [MOBILE MONEY / BANK TRANSFER]. The Provider will send a clear statement listing the graduates and corresponding amounts.

6. After 6 Months
After the 6-month sponsored period ends, each graduate may choose to continue on the Provider's standard monthly plan or stop using the service. This is strictly between the graduate and the Provider, and the Institution has no further financial or administrative obligation.

7. Term and Termination
This Agreement shall run for [1 YEAR] from the date of signing and may be renewed by written agreement. Either Party may end this Agreement by giving at least [30] days' written notice to the other Party. Any graduates who have already been issued access codes will keep their full 6 months of access.

8. Responsibilities
The Institution will inform students about the programme, share the graduate intake link with graduates on time, and support the orientation session. The Provider will run and maintain the platform, provide the intake link and access codes upon payment, train graduates on setting up their stores, and provide ongoing technical support.

9. Data and Privacy
Each graduate owns their store content and customer data. The Institution may only view graduate names and store activation status, and will never have access to customer details or sellers' income. Both Parties shall comply with the Data Protection Act, 2012 (Act 843) of Ghana.

10. Branding
The Institution permits the Provider to state that the Institution is a partner. The Provider may display "Graduate of ${schoolName}" on graduate stores only with prior consent.

11. Service Availability
The Provider will make reasonable efforts to keep the platform running smoothly, but does not guarantee uninterrupted service. The Provider is not responsible for how graduates run their businesses, the quality of their products, or their sales volume.

12. Limitation of Liability
To the fullest extent permitted by law, each Party's total liability under this Agreement is limited to the total fees due or paid under this Agreement.

13. Confidentiality
Both Parties agree to keep the other Party's non-public business, financial, and operational information confidential during and after this Agreement.

14. Disputes and Governing Law
If any dispute arises, the Parties will first try to settle it amicably within [14] days. If unresolved, it shall be referred to [MEDIATION / THE COURTS OF GHANA]. This Agreement is governed by the laws of the Republic of Ghana.

15. General
This Agreement sets out the entire understanding between the Parties. Any changes must be in writing and signed by both Parties. The Parties are independent entities, and nothing in this Agreement creates an employment, agency, or legal partnership relationship.

------------------------------------------------------------------------
SIGNATURES

FOR THE PROVIDER (CARTSY)
Name: Prince Henry
Title: Founder, Cartsy (usecartsy.me)
Signature: _______________________________     Date: ___________________

FOR THE INSTITUTION (${schoolName})
Name: ${headName}
Title: ${headTitle}
Signature: _______________________________     Date: ___________________

WITNESSES
Witness 1 (for Provider):
Name: ____________________________________     Signature: _______________     Date: ___________

Witness 2 (for Institution):
Name: ____________________________________     Signature: _______________     Date: ___________

------------------------------------------------------------------------
ITEMS TO CONFIRM BEFORE SIGNING
${blanks.map((b, i) => `${i + 1}. ${b}`).join('\n')}
`;
}

export function buildPrintableAgreementHtml(input: AgreementInput, customText?: string | null): string {
  const schoolName = input.name?.trim() || '[SCHOOL NAME]';
  const schoolAddress = input.school_address?.trim() || '[SCHOOL ADDRESS]';
  const headName = input.head_name?.trim() || "[HEAD'S NAME]";
  const headTitle = input.head_title?.trim() || '[TITLE]';
  const programmeName = input.programme_name?.trim() || '[CAKE MAKING / CATERING / COOKING]';
  const feeCollector = input.fee_collector?.trim() || '[INSTITUTION / PROVIDER]';
  const hasPayDays = input.payment_days != null && String(input.payment_days).trim() !== '';
  const paymentDays = hasPayDays ? String(input.payment_days).trim() : '[NUMBER]';
  const paymentEvent = input.payment_event?.trim() || '[EVENT, e.g. each graduation]';

  const schoolPct = Number(input.revenue_split_pct ?? 55);
  const cartsyPct = input.cartsy_pct != null ? Number(input.cartsy_pct) : 100 - schoolPct;
  const hasFee = input.agreed_amount != null && Number(input.agreed_amount) > 0;
  const feeNum = hasFee ? Number(input.agreed_amount) : null;
  const feeStr = feeNum != null ? fmtGHS(feeNum) : '[GHS AMOUNT]';
  const cartsyAmtStr = feeNum != null ? fmtGHS((feeNum * cartsyPct) / 100) : '[CARTSY AMOUNT IN GHS]';
  const schoolAmtStr = feeNum != null ? fmtGHS((feeNum * schoolPct) / 100) : '[INSTITUTION AMOUNT IN GHS]';

  const dateStr = input.created_at
    ? new Date(input.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : '[DATE]';

  // If custom edited text is supplied, render cleanly in pre-wrap printable wrapper;
  // otherwise render rich structured 2-3 page HTML with table and footer initials.
  if (customText && !customText.startsWith('PARTNERSHIP AGREEMENT')) {
    return `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Partnership Agreement - ${escapeHtml(schoolName)}</title>
  <style>
    @page { size: A4; margin: 20mm 18mm 24mm 18mm; }
    body { font-family: Georgia, 'Times New Roman', serif; color: #111827; font-size: 11pt; line-height: 1.55; max-width: 760px; margin: 0 auto; padding: 24px; }
    pre { white-space: pre-wrap; font-family: inherit; margin: 0; }
    .page-initials { position: fixed; bottom: 0; left: 0; right: 0; border-top: 1px solid #d1d5db; padding-top: 6px; font-size: 9pt; color: #4b5563; display: flex; justify-content: space-between; background: #fff; }
  </style>
</head>
<body>
  <pre>${escapeHtml(customText)}</pre>
  <div class="page-initials">
    <span>Provider Initials: ____________</span>
    <span>Institution Initials: ____________</span>
  </div>
</body>
</html>`;
  }

  const emailHtml = input.contact_email?.trim()
    ? ` (Email: <strong>${escapeHtml(input.contact_email.trim())}</strong>)`
    : '';
  const notesHtml = input.contract_notes?.trim()
    ? `<p class="notes"><strong>Additional Agreed Terms:</strong> ${escapeHtml(input.contract_notes.trim())}</p>`
    : '';

  const blanks: string[] = [
    ...(schoolName === '[SCHOOL NAME]' ? ['<strong>[SCHOOL NAME]</strong> — Official registered name of the Institution'] : []),
    '<strong>[DATE]</strong> — Exact date of signing (if different from draft date)',
    ...(schoolAddress === '[SCHOOL ADDRESS]' ? ['<strong>[SCHOOL ADDRESS]</strong> — Physical and postal address of the Institution'] : []),
    ...(headName === "[HEAD'S NAME]" ? ["<strong>[HEAD'S NAME]</strong> — Full name of the Institution's authorised representative"] : []),
    ...(headTitle === '[TITLE]' ? ['<strong>[TITLE]</strong> — Official title/role of the Institution representative (e.g. Principal, Director)'] : []),
    ...(programmeName === '[CAKE MAKING / CATERING / COOKING]' ? ['<strong>[CAKE MAKING / CATERING / COOKING]</strong> — Specific programme(s) covered under this agreement'] : []),
    ...(feeNum == null ? ['<strong>[GHS AMOUNT]</strong> — Fee per graduate for the 6-month sponsored store'] : []),
    ...(feeCollector === '[INSTITUTION / PROVIDER]' ? ['<strong>[INSTITUTION / PROVIDER]</strong> — Party responsible for collecting the graduate fee'] : []),
    ...(!hasPayDays || paymentEvent === '[EVENT, e.g. each graduation]'
      ? [`<strong>${escapeHtml(paymentDays)} days before ${escapeHtml(paymentEvent)}</strong> — Payment settlement deadline and trigger event`]
      : []),
    '<strong>[MOBILE MONEY / BANK TRANSFER]</strong> — Agreed payment method and account details',
    '<strong>[1 YEAR]</strong> — Initial duration of the agreement',
    '<strong>[30] days</strong> — Written notice period to terminate the agreement',
    '<strong>[14] days</strong> — Amicable dispute resolution period',
    '<strong>[MEDIATION / THE COURTS OF GHANA]</strong> — Formal dispute resolution forum',
    '<strong>Witness 1 &amp; Witness 2</strong> — Full names, signatures, and dates',
  ];

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Partnership Agreement — ${escapeHtml(schoolName)}</title>
  <style>
    @page {
      size: A4;
      margin: 18mm 18mm 24mm 18mm;
    }
    * { box-sizing: border-box; }
    body {
      font-family: Georgia, 'Times New Roman', serif;
      color: #111827;
      font-size: 10.5pt;
      line-height: 1.55;
      max-width: 760px;
      margin: 0 auto;
      padding: 20px 24px 60px 24px;
      background: #ffffff;
    }
    .header {
      text-align: center;
      border-bottom: 2px solid #111827;
      padding-bottom: 12px;
      margin-bottom: 18px;
    }
    .header h1 {
      font-size: 16pt;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      margin: 0 0 4px 0;
    }
    .header p {
      font-size: 10pt;
      color: #4b5563;
      margin: 0;
    }
    .meta-date {
      text-align: right;
      font-size: 10pt;
      margin-bottom: 14px;
    }
    h2 {
      font-size: 11.5pt;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      border-bottom: 1px solid #e5e7eb;
      padding-bottom: 4px;
      margin: 18px 0 10px 0;
    }
    p { margin: 0 0 8px 0; }
    .clause { margin-bottom: 10px; }
    .clause-title { font-weight: bold; }
    .blank {
      background: #fef3c7;
      padding: 0 3px;
      border-radius: 2px;
      font-weight: bold;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 12px 0 14px 0;
      font-size: 10pt;
    }
    th, td {
      border: 1px solid #d1d5db;
      padding: 7px 10px;
      text-align: left;
    }
    th {
      background: #f3f4f6;
      font-weight: bold;
    }
    .notes {
      background: #f9fafb;
      border-left: 3px solid #111827;
      padding: 8px 12px;
      margin: 10px 0;
      font-size: 10pt;
    }
    .sig-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
      margin-top: 16px;
      page-break-inside: avoid;
    }
    .sig-box {
      border: 1px solid #d1d5db;
      border-radius: 6px;
      padding: 12px 14px;
      font-size: 9.8pt;
    }
    .sig-box h3 {
      margin: 0 0 8px 0;
      font-size: 10pt;
      text-transform: uppercase;
      border-bottom: 1px solid #e5e7eb;
      padding-bottom: 4px;
    }
    .sig-line {
      margin-top: 24px;
      border-top: 1px solid #374151;
      padding-top: 3px;
      font-size: 9pt;
      color: #4b5563;
    }
    .witness-box {
      margin-top: 14px;
      border: 1px solid #d1d5db;
      border-radius: 6px;
      padding: 12px 14px;
      font-size: 9.8pt;
      page-break-inside: avoid;
    }
    .checklist {
      margin-top: 20px;
      background: #fffbeb;
      border: 1px solid #fde68a;
      border-radius: 6px;
      padding: 12px 16px;
      font-size: 9.5pt;
      page-break-inside: avoid;
    }
    .checklist h2 {
      border-bottom-color: #fde68a;
      margin-top: 0;
      color: #92400e;
    }
    .checklist ol {
      margin: 6px 0 0 18px;
      padding: 0;
    }
    .checklist li { margin-bottom: 4px; }
    .page-initials {
      margin-top: 24px;
      border-top: 1px dashed #9ca3af;
      padding-top: 8px;
      display: flex;
      justify-content: space-between;
      font-size: 9pt;
      color: #4b5563;
    }
    @media print {
      body { padding: 0; }
      .page-initials {
        position: fixed;
        bottom: 0;
        left: 0;
        right: 0;
        background: #ffffff;
        padding: 6px 0 0 0;
        border-top: 1px solid #d1d5db;
      }
      .blank { background: transparent; border-bottom: 1px dotted #92400e; }
    }
  </style>
</head>
<body>
  <div class="header">
    <h1>Partnership Agreement</h1>
    <p>Cartsy Graduate Sponsored Store Programme — Republic of Ghana</p>
  </div>

  <div class="meta-date"><strong>Date:</strong> ${escapeHtml(dateStr)}</div>

  <h2>Parties</h2>
  <p>This Partnership Agreement ("this Agreement") is entered into between:</p>
  <p><strong>1. Cartsy</strong>, represented by <strong>Prince Henry, Founder</strong> (usecartsy.me), hereinafter referred to as <strong>"the Provider"</strong>; and</p>
  <p><strong>2. ${escapeHtml(schoolName)}</strong>, of ${schoolAddress === '[SCHOOL ADDRESS]' ? '<span class="blank">[SCHOOL ADDRESS]</span>' : `<strong>${escapeHtml(schoolAddress)}</strong>`}${emailHtml}, represented by ${headName === "[HEAD'S NAME]" ? '<span class="blank">[HEAD\'S NAME]</span>' : `<strong>${escapeHtml(headName)}</strong>`}, ${headTitle === '[TITLE]' ? '<span class="blank">[TITLE]</span>' : `<strong>${escapeHtml(headTitle)}</strong>`}, hereinafter referred to as <strong>"the Institution"</strong>.</p>

  <h2>Background</h2>
  <p>Cartsy is an online store platform for small sellers. Customers browse a store, enter their name and delivery location, and send their order to the seller on WhatsApp. Sellers share their store link on social media such as Instagram, TikTok, and Snapchat. The Institution wishes to give each graduate of its ${programmeName === '[CAKE MAKING / CATERING / COOKING]' ? '<span class="blank">[CAKE MAKING / CATERING / COOKING]</span>' : `<strong>${escapeHtml(programmeName)}</strong>`} programme a sponsored Cartsy store.</p>

  <h2>Terms and Conditions</h2>

  <div class="clause"><span class="clause-title">1. Service:</span> Each graduate receives a Cartsy store for six (6) months, starting when they redeem their access code. It includes store creation, a product catalogue, the shareable store link, order notifications, and technical support.</div>

  <div class="clause"><span class="clause-title">2. Access Codes and Graduate Intake Link:</span> Once the agreed payment has been received, the Provider will send the Institution a dedicated graduate intake link to share with its graduates. Each graduate must complete the form on that link with their name and details to claim their one (1) single-use access code within <strong>seven (7) days</strong> of the link being sent.</div>

  <div class="clause"><span class="clause-title">3. Fee:</span> <strong>${escapeHtml(feeStr)}</strong> per graduate for 6 months, included in the Institution's graduation or course fees.</div>
  ${notesHtml}

  <div class="clause"><span class="clause-title">4. Revenue Split:</span> The Provider receives <strong>${cartsyPct}%</strong> of each fee and the Institution receives <strong>${schoolPct}%</strong>.</div>

  <table>
    <thead>
      <tr>
        <th>Item (Per Graduate — 6 Months)</th>
        <th>Share (%)</th>
        <th>Amount (GHS)</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>Total Graduate Fee</td>
        <td>100%</td>
        <td><strong>${escapeHtml(feeStr)}</strong></td>
      </tr>
      <tr>
        <td>Provider (Cartsy) Share</td>
        <td>${cartsyPct}%</td>
        <td><strong>${escapeHtml(cartsyAmtStr)}</strong></td>
      </tr>
      <tr>
        <td>Institution (${escapeHtml(schoolName)}) Share</td>
        <td>${schoolPct}%</td>
        <td><strong>${escapeHtml(schoolAmtStr)}</strong></td>
      </tr>
    </tbody>
  </table>

  <div class="clause"><span class="clause-title">5. Collection and Payment:</span> The ${feeCollector === '[INSTITUTION / PROVIDER]' ? '<span class="blank">[INSTITUTION / PROVIDER]</span>' : `<strong>${escapeHtml(feeCollector)}</strong>`} collects the fee. The other Party's share is paid ${!hasPayDays ? '<span class="blank">[NUMBER]</span>' : `<strong>${escapeHtml(paymentDays)}</strong>`} days before ${paymentEvent === '[EVENT, e.g. each graduation]' ? '<span class="blank">[EVENT, e.g. each graduation]</span>' : `<strong>${escapeHtml(paymentEvent)}</strong>`}, by <span class="blank">[MOBILE MONEY / BANK TRANSFER]</span>. The Provider sends a statement listing graduates and amounts.</div>

  <div class="clause"><span class="clause-title">6. After 6 Months:</span> Each graduate may continue on the Provider's normal monthly plan or stop. This is between the graduate and the Provider, and the Institution has no obligation.</div>

  <div class="clause"><span class="clause-title">7. Term:</span> <span class="blank">[1 YEAR]</span>, renewable by written agreement. Either Party may end this Agreement with <span class="blank">[30]</span> days' written notice. Graduates already given access keep their full 6 months.</div>

  <div class="clause"><span class="clause-title">8. Responsibilities:</span> The Institution informs students about the programme, shares the graduate intake link with graduates on time, and supports the orientation session. The Provider runs the platform, provides the intake link and access codes upon payment, trains graduates, and gives support.</div>

  <div class="clause"><span class="clause-title">9. Data and Privacy:</span> Each graduate owns their store and customer data. The Institution can see graduate names and store status only, never customer details or sellers' income. Both Parties follow the Ghana Data Protection Act, 2012 (Act 843).</div>

  <div class="clause"><span class="clause-title">10. Branding:</span> The Institution lets the Provider say it is a partner, and the Provider may show "Graduate of ${escapeHtml(schoolName)}" on graduate stores only with consent.</div>

  <div class="clause"><span class="clause-title">11. Service Availability:</span> The Provider will make reasonable efforts to keep the platform running but does not guarantee uninterrupted service, and is not responsible for how graduates run their businesses or for their sales.</div>

  <div class="clause"><span class="clause-title">12. Liability:</span> Each Party's liability is limited to the fees due under this Agreement.</div>

  <div class="clause"><span class="clause-title">13. Confidentiality:</span> Both Parties keep the other's business information confidential.</div>

  <div class="clause"><span class="clause-title">14. Disputes:</span> First try to settle amicably within <span class="blank">[14]</span> days, then <span class="blank">[MEDIATION / THE COURTS OF GHANA]</span>. Governing law: the laws of Ghana.</div>

  <div class="clause"><span class="clause-title">15. General:</span> This is the whole agreement; changes must be in writing and signed by both Parties, and the Parties are independent (no partnership or employment).</div>

  <h2>Signatures</h2>
  <div class="sig-grid">
    <div class="sig-box">
      <h3>For the Provider (Cartsy)</h3>
      <p><strong>Name:</strong> Prince Henry</p>
      <p><strong>Title:</strong> Founder, Cartsy (usecartsy.me)</p>
      <div class="sig-line">Signature &amp; Date</div>
    </div>
    <div class="sig-box">
      <h3>For the Institution</h3>
      <p><strong>Institution:</strong> ${escapeHtml(schoolName)}</p>
      <p><strong>Name:</strong> ${headName === "[HEAD'S NAME]" ? '<span class="blank">[HEAD\'S NAME]</span>' : escapeHtml(headName)}</p>
      <p><strong>Title:</strong> ${headTitle === '[TITLE]' ? '<span class="blank">[TITLE]</span>' : escapeHtml(headTitle)}</p>
      <div class="sig-line">Signature &amp; Date</div>
    </div>
  </div>

  <div class="witness-box">
    <strong>Witnesses:</strong>
    <p style="margin-top:8px;">1. Provider Witness Name: ___________________________ &nbsp; Signature: _____________________ &nbsp; Date: ____________</p>
    <p style="margin-top:10px;">2. Institution Witness Name: ________________________ &nbsp; Signature: _____________________ &nbsp; Date: ____________</p>
  </div>

  <div class="checklist">
    <h2>Items to Confirm Before Signing</h2>
    <ol>
      ${blanks.map(b => `<li>${b}</li>`).join('\n      ')}
    </ol>
  </div>

  <div class="page-initials">
    <span>Provider Initials: ____________</span>
    <span>Institution Initials: ____________</span>
  </div>
</body>
</html>`;
}
