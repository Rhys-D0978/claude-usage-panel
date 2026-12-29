<h1 align="center">Usage Panel for Claude Code</h1>

<p align="center">See how much of your five-hour limit you’ve used and when to start a fresh chat.</p>

<p align="center">
  <a href="#install"><strong>Install</strong></a> &nbsp;·&nbsp;
  <a href="#read-the-meters">Read the meters</a> &nbsp;·&nbsp;
  <a href="#compatibility">Compatibility</a> &nbsp;·&nbsp;
  <a href="https://github.com/Rhys-D0978/claude-usage-panel/releases">Releases</a>
</p>

![Claude Code prompt with a usage meter on the left and a new chat meter on the right](images/usage-panel.png)

| Left · 5-hour limit | Right · New chat? |
| --- | --- |
| Tracks your usage. If Claude provides a reset time and there’s room, you’ll also see a countdown. | Uses the token count and remaining context to suggest when to start a fresh chat. |

## Where it works

**Claude Code only.** It doesn’t show in normal chats or Projects on claude.ai or in the desktop app.

**Why:** this is a Claude Code mod. Its code runs inside a Claude Code session, reads that session’s usage figures and draws beside its message box. Normal chats and Projects don’t run Claude Code mods, so there’s nothing there to draw the meters. To check your limits from those, open **Settings → Usage** on claude.ai.

## Install

Run this in your terminal with Claude Code installed.

```sh
claude plugin install usage-panel --marketplace Rhys-D0978/claude-usage-panel
```

Press `y` to add the marketplace. Choose **User** to enable the panel across Claude Code chats, then **open a new chat**.

<details>
<summary><strong>Install from the desktop app or inside Claude Code</strong></summary>

**Desktop** — In the Code tab, click **+ → Plugins → Add marketplace**. Enter `Rhys-D0978/claude-usage-panel` and select **Add plugin**.

**Claude Code session** — Enter this at the prompt.

```text
/plugin install usage-panel --marketplace Rhys-D0978/claude-usage-panel
```

Confirm the marketplace, choose your scope and open a new chat.

</details>

## Read the meters

The two percentages measure different things. **30% on the left** means you've used 30% of your five-hour allowance. **100% on the right** means the chat has reached the suggested point to start a new one. You can keep going, and the right meter can pass 100%.

| New chat? | Tokens | Context used |
| --- | ---: | ---: |
| Plenty of room | Below 100,000 | Below 50% |
| Start one soon | 100,000+ | 50%+ |
| Start one now | 200,000+ | 75%+ |

Whichever measure reaches a threshold first triggers the advice. For example, a chat with 80,000 tokens and 60% of its context used already shows **Start one soon**.

A pop-up appears when the advice changes to **Start one now**. It can appear again if the chat shrinks and crosses the threshold again. To customise the thresholds, edit `SOON` and `NOW` in [hooks/register.tsx](hooks/register.tsx).

## Compatibility

- **Desktop** — The meters sit on either side of the message box in the Code tab. If they're missing, try making the window wider.
- **Terminal** — Both meters stack to the right of the prompt.
- **Tested on** Windows with Claude Code 2.1.358. Other setups are untested. Claude updates may affect the layout or break the mod.

**Privacy** — The panel uses Claude Code's usage figures, the time and the window size. It never reads your messages or files. All processing stays local. This is an unofficial mod, independent of Anthropic.

<details>
<summary><strong>Disable or uninstall</strong></summary>

To turn the panel off, run

```sh
claude plugin disable usage-panel@claude-usage-panel
```

To remove it, run

```sh
claude plugin uninstall usage-panel@claude-usage-panel
```

</details>
