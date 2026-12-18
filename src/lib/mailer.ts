import nodemailer from 'nodemailer';
import { env, isTest } from '../config/env';
import { logger } from './logger';

const transport = env.SMTP_URL ? nodemailer.createTransport(env.SMTP_URL) : null;

function sender() {
  const match = env.MAIL_FROM.match(/^\s*(.*?)\s*<([^<>]+)>\s*$/);
  if (match) return { name: match[1] || 'Routine Cards', email: match[2] };
  return { name: 'Routine Cards', email: env.MAIL_FROM.trim() };
}

export async function sendMail(to: string, subject: string, text: string) {
  const apiKey = env.BREVO_API_KEY?.trim();
  if (apiKey && !/^your[-_ ]/i.test(apiKey)) {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: sender(), to: [{ email: to }], subject, textContent: text }),
    });
    if (!response.ok) {
      logger.error({ status: response.status }, 'Brevo email delivery failed');
      throw new Error(`Brevo email delivery failed with status ${response.status}`);
    }
    return;
  }

  if (transport) {
    await transport.sendMail({ from: env.MAIL_FROM, to, subject, text });
    return;
  }

  if (!isTest) logger.warn('Email not sent: configure BREVO_API_KEY or SMTP_URL');
}
