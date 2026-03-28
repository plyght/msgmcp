import { z } from "zod";
import { type InferSchema } from "xmcp";
import { sendMessage } from "../lib/applescript";

export const schema = {
  handle: z
    .string()
    .describe("Recipient phone number (e.g. +1234567890) or email"),
  text: z.string().describe("Message text to send"),
  service: z
    .enum(["iMessage", "SMS"])
    .optional()
    .describe("Service to use (default iMessage)"),
};

export const metadata = {
  name: "send-message",
  description: "Send an iMessage or SMS to a contact",
  annotations: {
    title: "Send iMessage",
    readOnlyHint: false,
    destructiveHint: false,
  },
};

export default async function handler({
  handle,
  text,
  service = "iMessage",
}: InferSchema<typeof schema>) {
  await sendMessage(handle, text, service);
  return `Message sent to ${handle}`;
}
