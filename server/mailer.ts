import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

const DEFAULT_RECIPIENT_EMAIL = 'infoprepex@gmail.com';
const DEFAULT_SMTP_HOST = 'smtp.gmail.com';
const DEFAULT_SMTP_PORT = 465;

export interface ContactEmailPayload {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  createdAt: string;
}

export interface ContactEmailResult {
  sent: boolean;
  reason?: 'not_configured' | 'send_failed';
}

interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  recipient: string;
}

let cachedKey = '';
let cachedTransporter: Transporter | null = null;

function sanitizeHeaderValue(value: string, maxLen = 200): string {
  return value.replace(/[\r\n\0]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function getSmtpConfig(): SmtpConfig | null {
  const rawPass = process.env.SMTP_PASS || '';
  const pass = rawPass.replace(/\s+/g, '');
  if (!pass) {
    return null;
  }

  const host = (process.env.SMTP_HOST || DEFAULT_SMTP_HOST).trim();
  const parsedPort = Number.parseInt(process.env.SMTP_PORT || String(DEFAULT_SMTP_PORT), 10);
  const port = Number.isFinite(parsedPort) && parsedPort > 0 && parsedPort < 65536
    ? parsedPort
    : DEFAULT_SMTP_PORT;
  const user = (process.env.SMTP_USER || DEFAULT_RECIPIENT_EMAIL).trim();
  const recipient = (process.env.CONTACT_RECIPIENT_EMAIL || DEFAULT_RECIPIENT_EMAIL).trim();

  if (!host || !user || !recipient) {
    return null;
  }

  return {
    host,
    port,
    secure: port === 465,
    user,
    pass,
    recipient,
  };
}

function getTransporter(config: SmtpConfig): Transporter {
  const passDigest = crypto.createHash('sha256').update(config.pass).digest('hex');
  const key = `${config.host}:${config.port}:${config.secure}:${config.user}:${passDigest}`;
  if (cachedTransporter && cachedKey === key) {
    return cachedTransporter;
  }

  cachedTransporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: {
      user: config.user,
      pass: config.pass,
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
  cachedKey = key;
  return cachedTransporter;
}

export function isContactEmailConfigured(): boolean {
  return getSmtpConfig() !== null;
}

export async function sendContactNotificationEmail(
  payload: ContactEmailPayload
): Promise<ContactEmailResult> {
  const config = getSmtpConfig();
  if (!config) {
    return { sent: false, reason: 'not_configured' };
  }

  const safeName = sanitizeHeaderValue(payload.name, 120);
  const safeReplyTo = sanitizeHeaderValue(payload.email, 160);
  const safeSubject = sanitizeHeaderValue(payload.subject, 180) || 'ახალი შეტყობინება კონტაქტის ფორმიდან';
  const emailSubject = `[PREPEX კონტაქტი] ${safeSubject}`;

  const textBody = [
    'PREPEX — ახალი შეტყობინება კონტაქტის ფორმიდან',
    '------------------------------------------------------------',
    `სახელი და გვარი: ${safeName}`,
    `ელფოსტა: ${safeReplyTo}`,
    `თემა: ${safeSubject}`,
    `დრო: ${payload.createdAt}`,
    `ID: ${payload.id}`,
    '------------------------------------------------------------',
    '',
    payload.message,
    '',
    '------------------------------------------------------------',
    'პასუხის გასაცემად შეგიძლიათ პირდაპირ გამოიყენოთ Reply.',
  ].join('\n');

  try {
    const transporter = getTransporter(config);
    await transporter.sendMail({
      from: `"PREPEX კონტაქტი" <${config.user}>`,
      to: config.recipient,
      replyTo: safeReplyTo,
      subject: emailSubject,
      text: textBody,
    });
    return { sent: true };
  } catch (err) {
    const code =
      err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code) : 'UNKNOWN';
    const message = err instanceof Error ? err.message : 'SMTP error';
    // Avoid logging credentials or full raw transport objects
    console.warn(`[mailer] Contact email send failed (code=${code}): ${message.slice(0, 180)}`);
    return { sent: false, reason: 'send_failed' };
  }
}
