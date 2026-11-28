import { getServerEnv } from "@/lib/env";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export async function sendTransactionalEmail(
  message: EmailMessage
): Promise<{ sent: boolean; provider: string; error?: string }> {
  const env = getServerEnv();

  if (env.emailProvider === "disabled" || !env.emailProvider) {
    return { sent: false, provider: "disabled" };
  }

  if (env.emailProvider === "resend") {
    if (!env.resendApiKey) {
      return { sent: false, provider: "resend", error: "RESEND_API_KEY missing" };
    }
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${env.resendApiKey}`,
        },
        body: JSON.stringify({
          from: env.emailFrom,
          to: [message.to],
          subject: message.subject,
          html: message.html,
          text: message.text,
        }),
      });
      if (!res.ok) {
        return { sent: false, provider: "resend", error: await res.text() };
      }
      return { sent: true, provider: "resend" };
    } catch (err) {
      return {
        sent: false,
        provider: "resend",
        error: err instanceof Error ? err.message : "Email send error",
      };
    }
  }

  if (env.emailProvider === "webhook" && env.emailWebhookUrl) {
    try {
      const res = await fetch(env.emailWebhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(env.emailWebhookSecret
            ? { "x-webhook-secret": env.emailWebhookSecret }
            : {}),
        },
        body: JSON.stringify({
          from: env.emailFrom,
          ...message,
        }),
      });
      return { sent: res.ok, provider: "webhook" };
    } catch (err) {
      return {
        sent: false,
        provider: "webhook",
        error: err instanceof Error ? err.message : "Webhook email failed",
      };
    }
  }

  return { sent: false, provider: env.emailProvider, error: "Unsupported provider" };
}
