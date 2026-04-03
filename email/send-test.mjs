import { Resend } from 'resend';

const apiKey = process.env.RESEND_API_KEY;
if (!apiKey) {
  console.error('RESEND_API_KEY is missing');
  process.exit(1);
}

const to = process.argv[2] || 'delivered@resend.dev';
const from = process.argv[3] || 'Acme <onboarding@resend.dev>';
const subject = process.argv[4] || 'Resend 测试邮件';
const html = process.argv[5] || '<p>这是一封 Resend 测试邮件。</p>';
const idempotencyKey = `manual-test/${Date.now()}`;

const resend = new Resend(apiKey);
const { data, error } = await resend.emails.send(
  { from, to: [to], subject, html },
  { idempotencyKey }
);

if (error) {
  console.error('SEND_FAILED');
  console.error(JSON.stringify(error, null, 2));
  process.exit(2);
}

console.log('SEND_OK');
console.log(JSON.stringify({ id: data?.id, to, from, subject, idempotencyKey }, null, 2));
