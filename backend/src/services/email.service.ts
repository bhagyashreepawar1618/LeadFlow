import { Resend } from "resend";
import { env } from "../config/env";

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;

export interface LeadEmailPayload {
  providerEmail: string;
  providerName: string;
  customerName: string;
  mobileNumber: string;
  city: string;
  serviceName: string;
  description: string;
  simulateFailure?: boolean;
}

export async function sendLeadNotificationEmail(payload: LeadEmailPayload) {
  if (payload.simulateFailure) {
    console.log("[EmailService] Simulated failure triggered for:", payload.providerEmail);
    throw new Error("Simulated email delivery failure (test mode)");
  }

  // In local dev without a Resend API key, treat delivery as logged/simulated success
  if (!resend) {
    console.log(
      `[Email Simulated] To: ${payload.providerEmail} | Lead: ${payload.customerName} (${payload.serviceName})`,
    );
    return { simulated: true, id: `sim_${Date.now()}` };
  }

  const recipientEmail = env.RESEND_TEST_TO_EMAIL || payload.providerEmail;
  const isRedirected = Boolean(
    env.RESEND_TEST_TO_EMAIL &&
      env.RESEND_TEST_TO_EMAIL !== payload.providerEmail,
  );
  const subject = isRedirected
    ? `[For ${payload.providerName}] New ${payload.serviceName} Lead — ${payload.customerName}`
    : `New ${payload.serviceName} Lead — ${payload.customerName}`;

  console.log("[EmailService] Sending via Resend:", {
    to: recipientEmail,
    intendedProvider: payload.providerEmail,
    redirected: isRedirected,
  });

  const { data, error } = await resend.emails.send({
    from: env.RESEND_FROM_EMAIL,
    to: [recipientEmail],
    subject,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; background: #f5f6f2;">
        <div style="background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8e2;">
          <div style="background: #1b4332; padding: 20px 24px; color: #ffffff;">
            <h2 style="margin: 0; font-size: 20px;">New Lead Assigned</h2>
            <p style="margin: 4px 0 0; font-size: 13px; opacity: 0.85;">Prowider Lead Distribution System</p>
          </div>
          <div style="padding: 24px; color: #1f2937; line-height: 1.6;">
            ${
              isRedirected
                ? `<p style="margin: 0 0 12px; padding: 8px 12px; border-radius: 6px; background: #eae4f7; color: #5c498b; font-size: 12px;"><strong>Test Mode Redirect:</strong> Intended for ${payload.providerName} (${payload.providerEmail})</p>`
                : ""
            }
            <p style="margin-top: 0;">Hello ${payload.providerName},</p>
            <p>You have received a new enquiry for <strong>${payload.serviceName}</strong>:</p>
            <div style="background: #f5f6f2; border-radius: 8px; padding: 14px 16px; margin: 16px 0;">
              <p style="margin: 4px 0;"><strong>Customer:</strong> ${payload.customerName}</p>
              <p style="margin: 4px 0;"><strong>Mobile:</strong> ${payload.mobileNumber}</p>
              <p style="margin: 4px 0;"><strong>City:</strong> ${payload.city}</p>
              <p style="margin: 4px 0;"><strong>Requirement:</strong> ${payload.description}</p>
            </div>
            <p style="margin-bottom: 0; font-size: 13px; color: #6b7280;">Log in to your dashboard to review and follow up.</p>
          </div>
        </div>
      </div>
    `,
  });

  if (error) {
    console.log("[EmailService] Resend returned error:", error.message);
    throw new Error(error.message);
  }

  console.log("[EmailService] Resend delivered email:", {
    to: payload.providerEmail,
    id: data?.id,
  });
  return data;
}
