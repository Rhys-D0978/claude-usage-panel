# Usage panel for Claude Code

A small mod that fills the empty space on each side of the message box in the Claude desktop app's Code tab.

![The 5-hour limit meter on the left of the message box and the new chat meter on the right](images/usage-panel.png)

- **Left:** how much of your 5-hour limit you've used, and how long until it resets when there's room to show it.
- **Right:** how close this chat is to being big enough that a new one makes sense.

It uses the chat's size in tokens, and how full its context window is, to suggest when to start a new one.

## Install

In a terminal:

```
claude plugin install usage-panel --marketplace Rhys-D0978/claude-usage-panel
```

Or at the prompt of a Claude Code terminal session:

```
/plugin install usage-panel --marketplace Rhys-D0978/claude-usage-panel
```

Type `y` to add the marketplace, then choose the user scope to have it in every chat.

In the desktop app: click **+** next to the message box, then **Plugins**, **Add marketplace**, enter `Rhys-D0978/claude-usage-panel`, then **Add plugin**.

Open a new chat to see it.

## When it suggests a new chat

| It says | When the chat reaches |
| --- | --- |
| Plenty of room | Anything smaller |
| Start one soon | 100,000 tokens, or 50% of its context window |
| Start one now | 200,000 tokens, or 75% of its context window |

The right-hand percentage reaches 100% at 200,000 tokens or 75% of the context window, whichever comes first, and can go past it. A pop-up also appears when a chat gets there. It can appear again if the chat shrinks and then grows back. To change the limits, edit `SOON` and `NOW` at the top of `hooks/register.tsx`.

## Good to know

- Built and tested on Windows with Claude Code 2.1.358. Other versions and systems are untested, and a Claude update could move or break it.
- It hides when the window is too narrow.
- In a terminal, both meters are stacked to the right of the prompt.
- It uses the usage figures Claude Code already has, plus the time and the window size. It sends nothing anywhere and doesn't read your messages or files.
- This is an unofficial mod, not made or endorsed by Anthropic.

## Turn it off or remove it

```
claude plugin disable usage-panel@claude-usage-panel
claude plugin uninstall usage-panel@claude-usage-panel
```
