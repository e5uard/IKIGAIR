# IKIGAIR

Continuity 0.2 is a small working environment for keeping creative material together with its annotations, revisions and continuations. The starting collection contains the book computer study and the making of Continuity itself.

![Book computer in the desktop edition](docs/desktop.png)

## Run

Use Node.js 24. The runtime has no third-party package dependencies.

```sh
node test.js
node dev.js
```

Open [the studio](http://127.0.0.1:5173/) or [the previous edition](http://127.0.0.1:5173/001). The development server listens on loopback and has no authentication. It writes to local.sqlite and files/ in this directory.

Run `node build.js` for the network-independent **Continuity-02.html** and the earlier **Continuity-001.html**. An offline HTML copy holds edits in the current tab. Save a working copy from the centered title menu before closing it.

## Explore

<img src="docs/mobile.png" alt="The same study at phone width" width="270" align="right">

- Choose a point on the shell to bring its note into view. Choose the active point again to continue from it.
- Open Resonance to play the sound sketch. Pause to annotate a moment.
- Choose the title to switch undertakings. Use the branch name to fork, the clock to revisit a version and Index to browse material.
- Drop files onto the work, or use Place. Select words or tap an image to anchor a note.

The illustrated product is a generated reconstruction, and the sound is synthesized. The first three revisions demonstrate the interaction. See the [studio guide](studio/README.md) for storage, permissions, export and hosting details.

<br clear="right">

## Verify changes

`node test.js` covers the storage and API contracts. For optional visual regression checks, install Python Playwright and its Chromium browser, then run the following from the repository root.

```sh
node build.js
python tests/visual.py
```

The suite opens the independent HTML edition at seven viewport sizes, checks interactions and writes captures to the ignored review/ directory.

## Deployment

The Worker uses a D1 database named DB and R2 storage named BUCKET. The manifest contains binding names only. Configure your own project and access policy and apply the SQL migrations in order before deploying. Everyone with site access can read, copy and edit the shared work. The sample is intended for a small trusted group.

Inter is bundled under the [SIL Open Font License](studio/Inter-LICENSE.txt).
