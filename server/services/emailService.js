// MODULE 1 / FEATURE 4 - Email Notification Service [23101024]
const { Resend } = require("resend");

// Sends an email using Resend.
const sendWithResend = async ({ to, subject, html }) => {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    throw new Error("Resend configuration is missing.");
  }

  const resend = new Resend(process.env.RESEND_API_KEY);

  const { data, error } = await resend.emails.send({
    from: process.env.EMAIL_FROM,
    to,
    subject,
    html,
  });

  if (error) {
    throw new Error(error.message);
  }

  return data;
};

// Sends an email using the Brevo transactional email API.
const sendWithBrevo = async ({ to, subject, html }) => {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  const senderName = process.env.BREVO_SENDER_NAME || "GigCampus";

  if (!apiKey || !senderEmail) {
    throw new Error("Brevo configuration is missing.");
  }

  const recipients = Array.isArray(to) ? to : [to];

  const response = await fetch(
    "https://api.brevo.com/v3/smtp/email",
    {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        sender: {
          name: senderName,
          email: senderEmail,
        },
        to: recipients.map((email) => ({ email })),
        subject,
        htmlContent: html,
      }),
      signal: AbortSignal.timeout(15000),
    }
  );

  if (!response.ok) {
    throw new Error(
      `Brevo email request failed (HTTP ${response.status}).`
    );
  }

  const data = await response.json();

  // Keeps the same response format as the Resend service.
  return { id: data.messageId };
};

// Selects the email provider based on environment settings.
const sendEmail = async ({ to, subject, html }) => {
  const provider = (process.env.EMAIL_PROVIDER || "resend")
    .trim()
    .toLowerCase();

  try {
    let data;

    if (provider === "brevo") {
      data = await sendWithBrevo({ to, subject, html });
    } else if (provider === "resend") {
      data = await sendWithResend({ to, subject, html });
    } else {
      throw new Error("Unsupported email provider.");
    }

    console.log(`Email accepted by ${provider}:`, data.id);

    return data;
  } catch (error) {
    console.error(
      `Email sending failed (${provider}):`,
      error.message
    );

    throw error;
  }
};

module.exports = { sendEmail };