import nodemailer from "nodemailer";

/** Sem SMTP_URL, a mensagem aparece no terminal do servidor. */
export async function sendMail(to: string, subject: string, text: string) {
  if (!process.env.SMTP_URL) {
    console.log(`\n[e-mail não enviado: SMTP_URL vazio]\nPara: ${to}\nAssunto: ${subject}\n${text}\n`);
    return;
  }
  await nodemailer.createTransport(process.env.SMTP_URL).sendMail({ from: process.env.MAIL_FROM, to, subject, text });
}
