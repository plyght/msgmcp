import { z } from "zod";
import { type InferSchema } from "xmcp";
import { getDb } from "../lib/db";
import { enrichChatIdentifier } from "../lib/contacts";

export const schema = {
  chat_identifier: z
    .string()
    .describe("Chat identifier (phone number or email)"),
};

export const metadata = {
  name: "get-contact-info",
  description: "Get info about an iMessage contact including message count and dates",
  annotations: {
    title: "Get Contact Info",
    readOnlyHint: true,
    destructiveHint: false,
  },
};

export default function handler({
  chat_identifier,
}: InferSchema<typeof schema>) {
  const db = getDb();
  try {
    const row = db
      .prepare(
        `
        SELECT
          c.chat_identifier,
          c.display_name,
          c.service_name,
          COUNT(cmj.message_id) AS total_messages,
          SUM(CASE WHEN m.is_from_me = 1 THEN 1 ELSE 0 END) AS sent_count,
          SUM(CASE WHEN m.is_from_me = 0 THEN 1 ELSE 0 END) AS received_count,
          datetime(MIN(m.date) / 1000000000 + 978307200, 'unixepoch', 'localtime') AS first_message,
          datetime(MAX(m.date) / 1000000000 + 978307200, 'unixepoch', 'localtime') AS last_message
        FROM chat c
        JOIN chat_message_join cmj ON c.ROWID = cmj.chat_id
        JOIN message m ON cmj.message_id = m.ROWID
        WHERE c.chat_identifier = ?
        GROUP BY c.ROWID
        `
      )
      .get(chat_identifier);

    if (!row) {
      return `No conversation found for ${chat_identifier}`;
    }

    return JSON.stringify(enrichChatIdentifier(row), null, 2);
  } finally {
    db.close();
  }
}
