[Русский](README.md) · English

# Bipovo — a village for remote teams

**We work from who knows where.**

Bipovo is a virtual office with push-to-talk voice chat, a break timer and a cat. See who's around, step into a cabin and hold the talk button to ask how everyone's weekend went. No meeting invites needed.

**[Download for Windows or macOS](https://github.com/latkn/bipovo/releases/latest)** · [Report an issue](https://github.com/latkn/bipovo/issues)

![Four teammates in the Workshop cabin, with Sam’s status, the radio and the break timer](docs/bipovo-en.png)

## Around the village

- **Voice chat.** Talk to people in your cabin or broadcast to the whole village.
- **Presence.** Each computer shows whether a teammate is around, in a meeting or on a break. Hover over the status icon above a computer to read the full message.
- **Break reminders.** Pick your rhythm, say 45 minutes of work and 5 minutes off. You'll get a 10-second warning before a break screen covers your desktop. Quiet mode keeps just the timer. It works solo, too.
- **Music.** Take the boombox out of the chest and play music for your cabin.
- **A shared desk.** Leave a note on the flip chart, play a quick game or kick a ball into the next cabin.

Sometimes the cat drops by. The cat keeps its own hours.

## Get started

1. [Download Bipovo](https://github.com/latkn/bipovo/releases/latest). Pick the installer or portable ZIP for Windows x64, or a Mac DMG for Apple Silicon (`aarch64`) or Intel (`x86_64`).
2. Create a village and send your teammates the invite privately.
3. Join the same cabin and hold the talk button to say hello.

Your computer hosts the village. Keep Bipovo running and your computer awake and online so teammates can join.

To rename a village you host, open **My villages → ⋯**. If the server is running, stop it first. This disconnects everyone. In 0.9.3, open **⋯** again. Enter the new name, save it and start the village again.

Starting with 0.9.3, choose **English** on the welcome screen or open **Settings → Application → Language** and save.

## Why we built it

Working from home, we missed the conversations that happen by chance. We also found ourselves sitting at our screens all day. We built Bipovo to make it easier to talk to each other and to step away.

<details>
<summary>Installation, updates and privacy</summary>

Windows requires WebView2. For portable use, unpack the ZIP and download a fresh ZIP for each update. Bipovo checks GitHub for updates at startup and every six hours. Installation requires a click. The client verifies the package signature and version. Restarting the host briefly disconnects everyone.

Set your status to “In a meeting” to pause the timer. You can dismiss the break screen early. It doesn't lock your OS account. Bipovo measures idle time without recording keystrokes or mouse movements. Camera snapshots are shared with the village only after confirmation. [Privacy details in Russian](docs/PRIVACY.md).

</details>

<details>
<summary>Build from source and self-host</summary>

Install Node.js 24, stable Rust and the [Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/). Run these commands from the repository root.

```sh
npm ci
npm run tauri dev
```

To test and build a package, run the following commands.

```sh
npm run build
cargo test --locked --manifest-path src-tauri/Cargo.toml
cargo test --locked --manifest-path server/Cargo.toml --no-default-features --lib
npm run tauri build
```

The desktop app includes a server. For a standalone server, see the [deployment guide in Russian](docs/DEPLOYMENT.md). Before distributing a fork, replace the update URL and public key in `src-tauri/tauri.conf.json` and configure the source check in `src-tauri/src/updates.rs`.

</details>

## License

Bipovo is source-available. Personal use and internal team use, including at companies, are free. You can modify the app, host it yourself and share free forks with attribution. Selling it or providing it as a service to other organizations requires permission. See the [Bipovo license](LICENSE) for the full terms.

Third-party libraries, Manrope and Lucide are distributed under their own licenses. Maintained by [latkn](https://github.com/latkn).
