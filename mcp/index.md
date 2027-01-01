# Use ampee with Claude, ChatGPT and other AI assistants

ampee has an MCP server, so you can connect it to Claude, ChatGPT or any other AI app that supports MCP. Then you can ask how your solar charging is going in plain words, and, if you allow it, have the assistant pause, boost or change charging for you.

You don't need an assistant for charging to happen: once set up, ampee runs your solar charging automatically, with no dashboard to manage.

Last updated January 2027

Source: https://ampee.io/mcp/

## What you need

- An ampee account with your car and your solar set up in the ampee app.
- An AI app that supports remote MCP servers, such as Claude, ChatGPT, Claude Code or Cursor.
- The server address: https://api.ampee.io/mcp

## Connect it

### Claude (claude.ai, desktop and mobile)

1. On the web or in the desktop app, open Plugins in the sidebar, choose Add, then Add custom connector. If you see Customize instead of Plugins, open it, then Connectors.
2. Name it ampee, paste https://api.ampee.io/mcp as the server URL, keep the sign-in settings Claude finds, and choose Add.
3. Choose Connect, sign in with the email address you use for ampee, and choose what to allow.

Once connected, ampee also works in the Claude mobile app when you sign in there with the same account.

### ChatGPT

1. On the web, open ChatGPT Plugins (https://chatgpt.com/plugins), select + and choose Add custom MCP server.
2. Name it ampee, enter https://api.ampee.io/mcp as the server URL and choose OAuth for authentication.
3. Confirm the warning, choose Create as a plugin, then install it and sign in with the email address you use for ampee.

### Claude Code

Run `claude mcp add --transport http ampee https://api.ampee.io/mcp`, then type `/mcp` to sign in.

### Other apps

Add a remote MCP server with the URL https://api.ampee.io/mcp and the Streamable HTTP transport. ampee uses standard OAuth sign-in, so the app opens a browser window for you to sign in.

## What you can ask

- "Is my car charging from solar right now?"
- "How much did I charge from solar this week, and how much did it save me?"
- "Will tomorrow be sunny enough to charge from solar?"
- "Pause charging." or "Go back to solar-only charging."
- "Charge the car to 80% now." or "Set the solar charge limit to 90%."

Reading your status, history, savings and the solar forecast uses ampee's latest readings, so it never wakes your car. Changing how your car charges only works if you allow control when you connect, and it uses the same checks as the buttons in the app, so it needs ampee's free trial or a plan.

## How your account stays safe

- You sign in with ampee. The AI app never sees your email code, your car's account or your solar credentials. It gets its own access that works only with ampee's MCP server.
- You choose what it can do. When you connect, you can allow reading only, or reading and control.
- It only sees your account. The assistant can reach your own cars and nothing else.
- Every action is logged, with limits. ampee records each request an assistant makes and limits how often it can change your charging.
- You can disconnect it at any time. In the ampee web app, open Settings, then AI assistants, and choose Disconnect. You can also remove the connector in the AI app.

Read more on our security page (https://ampee.io/security/) and in our Privacy Policy (https://api.ampee.io/privacy).

## Questions

Email support@ampee.io if something doesn't work.
