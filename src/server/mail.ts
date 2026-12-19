import nodemailer from "nodemailer";
import { getEnv } from "./env";

export async function sendMail(to: string, subject: string, text: string): Promise<void> {
  const env = getEnv();
  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });
  await transporter.sendMail({
    from: env.MAIL_FROM,
    to,
    subject,
    text,
  });
}
