# ampee MCP server

<img src="https://ampee.io/mcp/icon-128.png" alt="ampee" width="64" height="64">

[ampee](https://ampee.io) charges electric cars from spare home solar. Its remote MCP server lets you
connect Claude, ChatGPT or any other AI app that supports MCP to your own ampee account. Then you can ask
how your solar charging is going in plain words and, if you allow it, have the assistant pause, boost or
change charging for you.

- **Server URL:** `https://api.ampee.io/mcp`
- **Transport:** Streamable HTTP
- **Sign-in:** OAuth 2.1 with PKCE. You sign in with the email address you use for ampee.
- **Registry name:** `io.ampee/ampee` in the [official MCP Registry](https://registry.modelcontextprotocol.io)
- **Guide:** https://ampee.io/mcp/

This folder holds the public documentation and the registry metadata (`server.json`) for the hosted
server. The server itself runs as part of the ampee service and its source code is not public. The
web version of this guide is built from `index.html` in this folder.

## What you need

- An ampee account with your car and your solar set up in the ampee app.
- An AI app that supports remote MCP servers, such as Claude, ChatGPT, Claude Code or Cursor.

## Connect it

### Claude (claude.ai, desktop and mobile)

1. On the web or in the desktop app, open Plugins in the sidebar, choose Add, then Add custom connector. If you see Customize instead of Plugins, open it, then Connectors.
2. Name it ampee, paste `https://api.ampee.io/mcp` as the server URL, keep the sign-in settings Claude finds, and choose Add.
3. Choose Connect, sign in with the email address you use for ampee, and choose what to allow.

Once connected, ampee also works in the Claude mobile app when you sign in there with the same account.

### ChatGPT

1. On the web, open ChatGPT Plugins, select + and choose Add custom MCP server.
2. Name it ampee, enter `https://api.ampee.io/mcp` as the server URL and choose OAuth for authentication.
3. Confirm the warning, choose Create as a plugin, then install it and sign in with the email address you use for ampee.

### Claude Code

```
claude mcp add --transport http ampee https://api.ampee.io/mcp
```

Then type `/mcp` to sign in.

### Other apps

Add a remote MCP server with the URL `https://api.ampee.io/mcp` and the Streamable HTTP transport. The
app opens a browser window for you to sign in.

## Tools

| Tool | Access | What it does |
| --- | --- | --- |
| `get_charging_status` | read | Live solar, home battery, spare solar, and each car's plug, charge, battery and mode |
| `list_vehicles` | read | Your cars and chargers with their ampee settings |
| `get_charging_sessions` | read | Completed charging sessions over the last 1 to 90 days, with solar share |
| `get_savings` | read | kWh charged, solar share and estimated savings for a period |
| `get_solar_forecast` | read | Today's and tomorrow's solar outlook at the car's home |
| `set_charging_mode` | control | Solar, boost, pause, off-peak or hands-off charging |
| `charge_to_level` | control | Charge to a level from 20 to 100% now, using the grid if needed |
| `set_charging_current` | control | Charge now at a fixed current |
| `set_charge_limit` | control | Set ampee's solar charge limit, 50 to 100% |

Every tool carries MCP annotations (read-only, destructive, idempotent, open-world). Reading tools use
ampee's latest readings, so they never wake your car. Control tools are listed only when you allow
control at sign-in, and they use the same checks as the buttons in the ampee app.

## What you can ask

- "Is my car charging from solar right now?"
- "How much did I charge from solar this week, and how much did it save me?"
- "Will tomorrow be sunny enough to charge from solar?"
- "Pause charging." or "Go back to solar-only charging."
- "Charge the car to 80% now."

## How your account stays safe

- You sign in with ampee. The AI app never sees your email code, your car's account or your solar
  credentials. It gets its own access that works only with ampee's MCP server.
- You choose what it can do: reading only, or reading and control.
- It only sees your own account.
- Every request is logged, and changes to charging are rate limited.
- You can disconnect at any time in the ampee web app (Settings, then AI assistants), or remove the
  connector in the AI app.

More on the [security page](https://ampee.io/security/) and in the
[Privacy Policy](https://api.ampee.io/privacy).

## Support

Email support@ampee.io if something doesn't work. To report a security issue, email support@ampee.io with
"Security" in the subject, and please don't open a public issue for it. See https://ampee.io/security/.

The contents of this folder are under the MIT license (see `LICENSE`).
