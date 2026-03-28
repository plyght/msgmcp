import { z } from "zod";
import { type InferSchema } from "xmcp";
import { getDb } from "../lib/db";
import { enrichChatIdentifier, enrichRows } from "../lib/contacts";

export const schema = {
  limit: z
    .number()
    .optional()
    .describe("Max unread conversations to return (default 20)"),
};

export const metadata = {
  name: "unread-messages",
  description:
    "Get all unread iMessage conversations with their unread messages",
  annotations: {
    title: "Unread iMessages",
    readOnlyHint: true,
    destructiveHint: false,
  },
};

export default function handler({ limit = 20 }: InferSchema<typeof schema>) {
  const db = getDb();
  try {
    const chats = db
      .prepare(
        `
        SELECT
          c.chat_identifier,
          c.display_name,
          c.service_name,
          COUNT(m.ROWID) AS unread_count,
          GROUP_CONCAT(m.ROWID) AS message_ids
        FROM chat c
        JOIN chat_message_join cmj ON c.ROWID = cmj.chat_id
        JOIN message m ON cmj.message_id = m.ROWID
        WHERE m.is_read = 0
          AND m.is_from_me = 0
        GROUP BY c.ROWID
        ORDER BY MAX(m.date) DESC
        LIMIT ?
        `
      )
      .all(limit) as any[];

    if (chats.length === 0) {
      return "No unread messages.";
    }

    const result = chats.map((chat) => {
      const msgIds = chat.message_ids
        .split(",")
        .map((id: string) => parseInt(id, 10));

      const placeholders = msgIds.map(() => "?").join(",");
      const messages = db
        .prepare(
          `
          SELECT
            m.ROWID AS message_id,
            m.text,
            datetime(m.date / 1000000000 + 978307200, 'unixepoch', 'localtime') AS date,
            h.id AS sender
          FROM message m
          LEFT JOIN handle h ON m.handle_id = h.ROWID
          WHERE m.ROWID IN (${placeholders})
          ORDER BY m.date ASC
          `
        )
        .all(...msgIds) as any[];

      const enrichedChat = enrichChatIdentifier({
        chat_identifier: chat.chat_identifier,
        display_name: chat.display_name,
        service: chat.service_name,
        unread_count: chat.unread_count,
      });

      return {
        ...enrichedChat,
        messages: enrichRows(messages),
      };
    });

    return JSON.stringify(result, null, 2);
  } finally {
    db.close();
  }
}
