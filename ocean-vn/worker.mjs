import { WorkerMailer } from "worker-mailer";
import openNextHandler, {
  BucketCachePurge,
  DOQueueHandler,
  DOShardedTagCache,
} from "./.open-next/worker.js";

export { BucketCachePurge, DOQueueHandler, DOShardedTagCache };

const NO_STORE_HEADERS = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
};

const DEFAULT_SENDER_NAME = "SVBVN - Sinh vật biển Việt Nam";
const HEADER_CONTROL_CHARS = /[\r\n]/;

function jsonResponse(payload, status = 200) {
  return Response.json(payload, { status, headers: NO_STORE_HEADERS });
}

function readEnvString(env, name) {
  const fromBinding = env && typeof env[name] === "string" ? env[name].trim() : "";
  if (fromBinding) return fromBinding;
  const fromProcess =
    typeof process !== "undefined" &&
    process.env &&
    typeof process.env[name] === "string"
      ? process.env[name].trim()
      : "";
  return fromProcess || null;
}

function constantTimeEqual(a, b) {
  const encoder = new TextEncoder();
  const bytesA = encoder.encode(a);
  const bytesB = encoder.encode(b);
  const maxLen = Math.max(bytesA.length, bytesB.length);
  let diff = bytesA.length ^ bytesB.length;
  for (let i = 0; i < maxLen; i++) {
    const byteA = i < bytesA.length ? bytesA[i] : 0;
    const byteB = i < bytesB.length ? bytesB[i] : 0;
    diff |= byteA ^ byteB;
  }
  return diff === 0 && maxLen > 0;
}

function parseSingleLineField(raw, maxLength) {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > maxLength) return null;
  if (HEADER_CONTROL_CHARS.test(trimmed)) return null;
  return trimmed;
}

function isValidEmailSyntax(value) {
  const atIdx = value.indexOf("@");
  if (atIdx <= 0 || atIdx >= value.length - 3) return false;
  if (value.includes(" ") || value.includes("<") || value.includes(">")) {
    return false;
  }
  return value.slice(atIdx + 1).includes(".");
}

async function handleInternalMailRelay(request, env) {
  if (request.method !== "POST") {
    return jsonResponse(
      { ok: false, message: "Method Not Allowed" },
      405
    );
  }

  const relaySecret = readEnvString(env, "MAIL_RELAY_SECRET");
  if (!relaySecret) {
    return jsonResponse(
      { ok: false, message: "Missing MAIL_RELAY_SECRET configuration" },
      503
    );
  }

  const authHeader = (request.headers.get("authorization") || "").trim();
  const bearerToken = authHeader.toLowerCase().startsWith("bearer ")
    ? authHeader.slice(7).trim()
    : "";
  const headerSecret = (request.headers.get("x-mail-secret") || "").trim();
  const providedSecret = bearerToken || headerSecret;

  if (!providedSecret || !constantTimeEqual(providedSecret, relaySecret)) {
    return jsonResponse({ ok: false, message: "Unauthorized" }, 401);
  }

  const gmailUser = readEnvString(env, "GMAIL_SMTP_USER");
  const rawAppPassword = readEnvString(env, "GMAIL_APP_PASSWORD");
  if (!gmailUser || !rawAppPassword) {
    return jsonResponse(
      {
        ok: false,
        message: "Missing GMAIL_SMTP_USER or GMAIL_APP_PASSWORD configuration",
      },
      503
    );
  }

  let body = null;
  try {
    body = await request.json();
  } catch {
    body = null;
  }
  if (!body || typeof body !== "object") {
    return jsonResponse({ ok: false, message: "Invalid JSON payload" }, 400);
  }

  const to = parseSingleLineField(body.to, 254);
  if (!to || !isValidEmailSyntax(to)) {
    return jsonResponse(
      { ok: false, message: "Invalid recipient email address" },
      400
    );
  }

  const subject = parseSingleLineField(body.subject, 300);
  if (!subject) {
    return jsonResponse({ ok: false, message: "Subject is required" }, 400);
  }

  const text = typeof body.text === "string" ? body.text.trim() : "";
  const html = typeof body.html === "string" ? body.html.trim() : "";
  if (!text && !html) {
    return jsonResponse(
      { ok: false, message: "Email text or html content is required" },
      400
    );
  }

  const defaultSenderName =
    readEnvString(env, "MAIL_SENDER_NAME") || DEFAULT_SENDER_NAME;
  const senderName =
    parseSingleLineField(body.senderName, 120) || defaultSenderName;
  const replyTo = body.replyTo
    ? parseSingleLineField(body.replyTo, 254)
    : null;
  if (
    body.replyTo !== undefined &&
    body.replyTo !== null &&
    (!replyTo || !isValidEmailSyntax(replyTo))
  ) {
    return jsonResponse(
      { ok: false, message: "Invalid replyTo email address" },
      400
    );
  }

  const appPassword = rawAppPassword.replace(/\s+/g, "");

  try {
    await WorkerMailer.send(
      {
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        authType: ["plain", "login"],
        credentials: {
          username: gmailUser,
          password: appPassword,
        },
        socketTimeoutMs: 12000,
        responseTimeoutMs: 12000,
      },
      {
        from: {
          name: senderName,
          email: gmailUser,
        },
        to,
        ...(replyTo ? { reply: replyTo } : {}),
        subject,
        text:
          text || "Vui lòng mở email bằng trình duyệt hoặc ứng dụng hỗ trợ HTML.",
        ...(html ? { html } : {}),
      }
    );

    return jsonResponse({ ok: true }, 200);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    console.error("[mail-relay] Failed to send SMTP email via Gmail:", reason);
    return jsonResponse(
      { ok: false, message: "SMTP delivery failed" },
      502
    );
  }
}

const workerEntry = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname === "/api/internal/mail") {
      return handleInternalMailRelay(request, env);
    }
    return openNextHandler.fetch(request, env, ctx);
  },
};

export default workerEntry;
