import { type XmcpConfig } from "xmcp";

const config: XmcpConfig = {
  stdio: {
    debug: false,
  },
  paths: {
    tools: "src/tools",
    prompts: false,
    resources: false,
  },
  bundler: (config) => {
    config.externals = config.externals || [];
    (config.externals as string[]).push("better-sqlite3");
    return config;
  },
  template: {
    name: "msgmcp",
    description: "MCP server for reading, sending, and reacting to iMessages on macOS",
  },
};

export default config;
