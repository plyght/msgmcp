import { z } from "zod";
import { type InferSchema } from "xmcp";
import { getDb } from "../lib/db";
import { enrichChatIdentifier } from "../lib/contacts";

export const schema = {
  limit: z.number().optional().describe("Max conversations to return (default 20)"),
};

export const metadata = {
  name: "list-conversations",
  description: "List recent iMessage conversations with last message preview",
  annotations: {
    title: "List iMessage Conversations",
    readOnlyHint: true,
    destructiveHint: false,
  },
};

export default function handler({ limit = 20 }: InferSchema<typeof schema>) {
  const db = getDb();
  try {
    const rows = db
      .prepare(
        `
        SELECT
          c.chat_identifier,
          c.display_name,
          c.service_name,
          m.text AS last_message,
          datetime(m.date / 1000000000 + 978307200, 'unixepoch', 'localtime') AS last_date,
          m.is_from_me
        FROM chat c
        LEFT JOIN chat_message_join cmj ON c.ROWID = cmj.chat_id
        LEFT JOIN message m ON cmj.message_id = m.ROWID
        WHERE m.ROWID = (
          SELECT MAX(cmj2.message_id)
          FROM chat_message_join cmj2
          WHERE cmj2.chat_id = c.ROWID
        )
        ORDER BY m.date DESC
        LIMIT ?
        `
      )
      .all(limit) as any[];

    return JSON.stringify(rows.map(enrichChatIdentifier), null, 2);
  } finally {
    db.close();
  }
}
