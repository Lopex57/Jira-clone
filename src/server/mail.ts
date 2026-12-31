import nodemailer, { type Transporter } from "nodemailer";

const { SMTP_URL, GMAIL_USER, GMAIL_APP_PASSWORD, RESEND_API_KEY, MAIL_FROM } = process.env;
const timeouts = { connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 12_000 };

/** Qualquer servidor SMTP, Resend ou Gmail com senha de app. Sem nenhum deles, não há envio. */
const transport: Transporter | null = SMTP_URL
  ? nodemailer.createTransport({ url: SMTP_URL, ...timeouts })
  : RESEND_API_KEY
    ? nodemailer.createTransport({ host: "smtp.resend.com", port: 465, secure: true, auth: { user: "resend", pass: RESEND_API_KEY.trim() }, ...timeouts })
    : GMAIL_USER && GMAIL_APP_PASSWORD
      ? // O Google mostra a senha de app em blocos separados por espaço.
        nodemailer.createTransport({ service: "gmail", auth: { user: GMAIL_USER.trim(), pass: GMAIL_APP_PASSWORD.replace(/\s/g, "") }, ...timeouts })
      : null;
// Sem domínio próprio, o Resend só aceita este remetente e só entrega ao dono da conta Resend.
const from = MAIL_FROM || (RESEND_API_KEY ? "Trama <onboarding@resend.dev>" : GMAIL_USER ? `Trama <${GMAIL_USER.trim()}>` : "Trama <nao-responda@exemplo.com>");

const report = (error: unknown) => (console.error("Falha no envio de e-mail:", (error as Error).message), false);

/** Confere se o servidor de e-mail aceita a conexão e a senha. */
export const mailReady = async () => !!transport && transport.verify().then(() => true, report);

/** Devolve se a mensagem foi enviada. Sem servidor configurado, ela aparece no registro do servidor. */
export async function sendMail(to: string, subject: string, text: string) {
  if (!transport) {
    console.log(`\n[e-mail não enviado: sem servidor configurado]\nPara: ${to}\nAssunto: ${subject}\n${text}\n`);
    return false;
  }
  return transport.sendMail({ from, to, subject, text }).then(() => true, report);
}
