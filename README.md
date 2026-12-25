<p align="center">
  <img src="assets/banner.jpg" width="100%" alt="four04: a yellow telephone switchboard with coloured cords, where dead links glow red and mended ones glow green.">
</p>

<p align="center">
  <b>Finds dead links, connects the new ones, asks you first.</b><br>
  <sub>A bot that finds dead links in GitHub READMEs, works out where the page went, and opens a pull request only after you approve it. It runs free in your own Google account.</sub>
</p>

| | |
|---|---|
| **2 AM** | Reads up to 25 projects and tries their links |
| **4 AM** | Retries the dead ones. After three days it looks for the new address |
| **9 AM** | One notification. Tap it to open the switchboard |
| **Any time** | Move the plug to the new line, or leave it. Calls stay on hold until you do |

### Careful by design

- **Two proofs or nothing.** The project's own history, an old forward, a matching title, or matching text.
- **Checked again on approval.** If the link came back or someone fixed it, nothing is sent.
- **Three a week at most,** and one per project, ever.
- **Reads the house rules.** It skips projects that limit pull requests, need a signature, or turn down small or automated fixes.
- **Stops itself** when two of the last five are turned down.

### Set up

1. Make a new project on [script.google.com](https://script.google.com) and add the files in `src`.
2. On GitHub, make a classic key with only `public_repo` ticked. Add it under **Project Settings > Script properties** as `GITHUB_KEY`.
3. Run `setup` once, then deploy as a web app for **Only myself**.
4. Turn on GitHub Pages for `docs`, open your switchboard, and press **Ring > Add this device**.

Run `switchOff` to stop everything. Nothing on hold is lost.

### Test

```sh
node test/run.js
```

Runs the whole bot against a pretend GitHub. No key, no network.
