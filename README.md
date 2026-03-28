<div align='center'>
    <h3>msgmcp</h3>
    <p>MCP server for reading, sending, and reacting to iMessages on macOS</p>
    <br/>
    <br/>
</div>

A Model Context Protocol server that gives LLMs full access to your iMessage conversations. Reads directly from the macOS Messages database for retrieval and uses AppleScript for sending messages and tapback reactions, all exposed as structured MCP tools.

## Features

- **Conversation Access**: List recent conversations, read full message history, and check unread messages
- **Full-Text Search**: Search across all conversations or within a specific thread
- **Send Messages**: Send iMessages or SMS to any contact via AppleScript automation
- **Tapback Reactions**: Add love, like, dislike, laugh, emphasize, or question reactions
- **Attachment Handling**: List and read attachments with base64 encoding for image transport
- **Contact Resolution**: Automatically resolves phone numbers and emails to names via the macOS Address Book
- **Contact Statistics**: Message counts, sent/received breakdown, and conversation date ranges

## Prerequisites

- macOS (requires access to `~/Library/Messages/chat.db` and the Contacts database)
- Full Disk Access granted to your terminal or host application
- [Bun](https://bun.sh) runtime

## Install

```bash
git clone https://github.com/plyght/msgmcp.git
cd msgmcp
bun install
bun run build
```

## Usage

```bash
# Development mode with hot reload
bun run dev

# Production
bun run start
```

Add to your MCP client configuration:

```json
{
  "mcpServers": {
    "msgmcp": {
      "command": "node",
      "args": ["dist/stdio.js"]
    }
  }
}
```

## Tools

| Tool | Description |
|---|---|
| `list-conversations` | List recent conversations with last message preview |
| `read-messages` | Read message history for a conversation, with optional date filtering |
| `search-messages` | Full-text search across all or specific conversations |
| `unread-messages` | Get all conversations with unread messages |
| `send-message` | Send an iMessage or SMS to a phone number or email |
| `get-tapbacks` | Retrieve emoji reactions on messages in a conversation |
| `get-attachments` | List attachments (images, videos, documents) in a conversation |
| `read-attachment` | Read a specific attachment as base64-encoded data |
| `get-contact-info` | Get message statistics and metadata for a contact |

## Architecture

- `src/lib/db.ts`: Read-only SQLite connection to the Messages database
- `src/lib/applescript.ts`: AppleScript execution for sending messages and tapback reactions
- `src/lib/contacts.ts`: Contact name resolution with caching via the macOS Address Book database
- `src/tools/`: MCP tool definitions with Zod input validation and metadata annotations

Built with [xmcp](https://github.com/nichochar/xmcp) for MCP server scaffolding. Uses `better-sqlite3` for database access and `zod` for schema validation.

## Development

```bash
bun run dev
```

Requires Bun and macOS. The server communicates over stdio using the MCP protocol.

## License

MIT License
