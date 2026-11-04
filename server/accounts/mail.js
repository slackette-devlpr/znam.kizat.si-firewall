// Pošiljanje e-pošte prek SMTP (Purelymail podpira standardni SMTP).
import nodemailer from 'nodemailer';

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  const host = process.env.SMTP_HOST || 'smtp.purelymail.com';
  const port = Number(process.env.SMTP_PORT || 465);
  const user = process.env.SMTP_USER || '';
  const pass = process.env.SMTP_PASS || '';

  if (!user || !pass) {
    throw new Error('Manjkajo podatki za pošiljanje e-pošte. Nastavi SMTP_USER in SMTP_PASS.');
  }

  // Port 465 → SSL/TLS, 587 → STARTTLS.
  const secure =
    process.env.SMTP_SECURE !== undefined
      ? process.env.SMTP_SECURE === 'true'
      : port === 465;

  transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });
  return transporter;
}

export async function sendVerificationEmail(to, code) {
  const from = process.env.SMTP_USER || '';
  const text = [
    'Pozdravljen,',
    '',
    `Tvoja koda za potrditev računa Znam je: ${code}`,
    '',
    'Koda velja 10 minut. Če nisi ti ustvaril računa, to sporočilo prezri.',
    '',
    'Vprašanja? Piši nam na info@kizat.si ali pokliči 040 888 841.',
    '',
    'Lep pozdrav,',
    'ekipa Znam',
  ].join('\n');

  const html = `<!doctype html>
<html lang="sl">
  <body style="margin:0;padding:0;background-color:#ffffff;font-family:'Inter',Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#ffffff;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background-color:#ffffff;border:1px solid #e6e6e0;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="height:4px;background-color:#3b5bff;font-size:0;line-height:0;">&nbsp;</td>
            </tr>
            <tr>
              <td style="padding:24px 28px 0;">
                <p style="margin:0;font-family:'Plus Jakarta Sans','Inter',Arial,sans-serif;font-size:18px;font-weight:700;color:#3b5bff;">Znam</p>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 28px 0;">
                <p style="margin:0 0 8px;font-family:'Plus Jakarta Sans','Inter',Arial,sans-serif;font-size:22px;font-weight:700;color:#1a1a1a;">Pozdravljen,</p>
                <p style="margin:0;font-size:16px;line-height:24px;color:#6b6b66;">
                  Prejeli smo tvojo registracijo v Znam. Za potrditev vnesi spodnjo kodo.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 28px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#e8ecff;border-radius:12px;">
                  <tr>
                    <td align="center" style="padding:24px 16px;">
                      <span style="font-family:'Plus Jakarta Sans','Inter',Arial,sans-serif;font-size:32px;font-weight:700;letter-spacing:8px;color:#3b5bff;">${code}</span>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:0 28px 28px;">
                <p style="margin:0;font-size:14px;line-height:20px;color:#6b6b66;">
                  Koda velja 10 minut. Če nisi ti ustvaril računa, to sporočilo prezri.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 28px;border-top:1px solid #e6e6e0;">
                <p style="margin:0 0 4px;font-size:14px;font-weight:600;color:#1a1a1a;">Vprašanja?</p>
                <p style="margin:0 0 12px;font-size:14px;line-height:20px;color:#6b6b66;">
                  Piši nam na
                  <a href="mailto:info@kizat.si" style="color:#3b5bff;text-decoration:none;">info@kizat.si</a>
                  ali pokliči
                  <a href="tel:+38640888841" style="color:#3b5bff;text-decoration:none;">040 888 841</a>.
                </p>
                <p style="margin:0;font-size:14px;line-height:20px;color:#6b6b66;">Lep pozdrav,<br />ekipa Znam</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const info = await getTransporter().sendMail({
    from: `Znam <${from}>`,
    to,
    subject: 'Tvoja koda za potrditev računa',
    text,
    html,
  });
  return info;
}

export async function sendPasswordResetEmail(to, resetUrl) {
  const from = process.env.SMTP_USER || '';
  const text = [
    'Pozdravljen,',
    '',
    'Prejeli smo zahtevo za ponastavitev gesla za tvoj račun Znam.',
    '',
    `Odpri to povezavo in izberi novo geslo: ${resetUrl}`,
    '',
    'Povezava velja 30 minut. Če nisi ti zahteval ponastavitve, to sporočilo prezri.',
    '',
    'Vprašanja? Piši nam na info@kizat.si ali pokliči 040 888 841.',
    '',
    'Lep pozdrav,',
    'ekipa Znam',
  ].join('\n');

  const html = `<!doctype html>
<html lang="sl">
  <body style="margin:0;padding:0;background-color:#ffffff;font-family:'Inter',Arial,Helvetica,sans-serif;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#ffffff;padding:24px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background-color:#ffffff;border:1px solid #e6e6e0;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="height:4px;background-color:#3b5bff;font-size:0;line-height:0;">&nbsp;</td>
            </tr>
            <tr>
              <td style="padding:24px 28px 0;">
                <p style="margin:0;font-family:'Plus Jakarta Sans','Inter',Arial,sans-serif;font-size:18px;font-weight:700;color:#3b5bff;">Znam</p>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 28px 0;">
                <p style="margin:0 0 8px;font-family:'Plus Jakarta Sans','Inter',Arial,sans-serif;font-size:22px;font-weight:700;color:#1a1a1a;">Ponastavi geslo</p>
                <p style="margin:0;font-size:16px;line-height:24px;color:#6b6b66;">
                  Prejeli smo zahtevo za ponastavitev gesla za tvoj račun Znam. Odpri spodnjo povezavo in izberi novo geslo.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 28px;">
                <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 auto;">
                  <tr>
                    <td align="center" style="background-color:#3b5bff;border-radius:16px;">
                      <a href="${resetUrl}" style="display:inline-block;padding:14px 28px;font-family:'Plus Jakarta Sans','Inter',Arial,sans-serif;font-size:16px;font-weight:600;color:#ffffff;text-decoration:none;">Ponastavi geslo</a>
                    </td>
                  </tr>
                </table>
                <p style="margin:16px 0 0;font-size:14px;line-height:20px;color:#6b6b66;">
                  Povezava velja 30 minut. Če nisi ti zahteval ponastavitve, to sporočilo prezri.
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 28px;border-top:1px solid #e6e6e0;">
                <p style="margin:0 0 4px;font-size:14px;font-weight:600;color:#1a1a1a;">Vprašanja?</p>
                <p style="margin:0 0 12px;font-size:14px;line-height:20px;color:#6b6b66;">
                  Piši nam na
                  <a href="mailto:info@kizat.si" style="color:#3b5bff;text-decoration:none;">info@kizat.si</a>
                  ali pokliči
                  <a href="tel:+38640888841" style="color:#3b5bff;text-decoration:none;">040 888 841</a>.
                </p>
                <p style="margin:0;font-size:14px;line-height:20px;color:#6b6b66;">Lep pozdrav,<br />ekipa Znam</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  const info = await getTransporter().sendMail({
    from: `Znam <${from}>`,
    to,
    subject: 'Ponastavitev gesla',
    text,
    html,
  });
  return info;
}
