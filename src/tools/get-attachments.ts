import { z } from "zod";
import { type InferSchema } from "xmcp";
import { getDb } from "../lib/db";

export const schema = {
  chat_identifier: z
    .string()
    .describe("Chat identifier (phone number or email)"),
  limit: z.number().optional().describe("Max attachments to return (default 20)"),
};

export const metadata = {
  name: "get-attachments",
  description: "List file attachments (images, videos, etc.) from a conversation",
  annotations: {
    title: "Get iMessage Attachments",
    readOnlyHint: true,
    destructiveHint: false,
  },
};

export default function handler({
  chat_identifier,
  limit = 20,
}: InferSchema<typeof schema>) {
  const db = getDb();
  try {
    const rows = db
      .prepare(
        `
        SELECT
          a.filename,
          a.mime_type,
          a.transfer_name,
          a.total_bytes,
          datetime(m.date / 1000000000 + 978307200, 'unixepoch', 'localtime') AS date,
          m.is_from_me
        FROM attachment a
        JOIN message_attachment_join maj ON a.ROWID = maj.attachment_id
        JOIN message m ON maj.message_id = m.ROWID
        JOIN chat_message_join cmj ON m.ROWID = cmj.message_id
        JOIN chat c ON cmj.chat_id = c.ROWID
        WHERE c.chat_identifier = ?
        ORDER BY m.date DESC
        LIMIT ?
        `
      )
      .all(chat_identifier, limit);

    return JSON.stringify(rows, null, 2);
  } finally {
    db.close();
  }
}
