# IKIGAIR

IKIGAIR 0.4 is a small working environment for keeping creative material together with its annotations, revisions and continuations. The starting collection contains the book computer study and the making of Continuity itself.
## Identity and continuation

Start in the material thread. Press **H** or select **Overview & relationships** from the title menu. Open **Network** to see how Common Practice connects Book computer and IKIGAIR. The example people, place, practice and design journal are fictional. Use **New** to start with a blank identity. The avatar beside the title opens personal settings. Select the stacked portraits to see responsibilities. A person may have different roles in different undertakings.

Open a journal decision and choose **Continue from here**. Try a consequence and assign a follow-up. That person’s page lists open follow-ups on main branches. Opening one takes you to the originating work. Completing or reopening it creates a checkpoint. To start from an artifact, select a pin and choose **Continue → Journal entry**.

Press **V** for checkpoints. Use arrows or J/K and Enter. Press **?** for shortcuts and **Ctrl/⌘ K** to search controls. The comma key opens settings. Use Escape to dismiss a sheet.

### Data boundaries

- Each person, place, undertaking or organism has a stable project ID and its own revision tree. A link records the destination ID, its checkpoint at linking time, a role and an optional explanation. Incoming links and open responsibilities are computed from the current main branches. For a historical destination use **View destination as linked**.
- A journal entry is a text material with a relationship, a source checkpoint and optional annotation, an event date and a separate recorded time. The same object can be arranged, annotated and used in a point invitation.
- A profile is a credit chosen by the local operator. Role labels, assigned work and agreements describe what people have recorded. They cannot authenticate a person, enforce a vote or grant site access.
- HTML workspace copies retain the full local edition history and media. Open one to continue independently. Browser preferences and the hosted invitation service stay outside the file. A single-identity export omits the linked identities. Review sensitive names and older revisions before sharing either format.


![Book computer in the desktop edition](docs/desktop.png)

## Invite someone

Select a point and choose **Continue → Invite someone**. Ask one question about it. Choose a link or a listing in **Discover**, then allow viewing or replies. The link opens one fixed material and its selected annotation. The recipient needs separate access to the site.

![A question at the wood-grain pin and a sample reply](docs/invitation.png)

The screenshot uses two test identities. Replies carry a display credit. Either person can keep a private continuation. A guest can withdraw a reply and the host can close the link. Copies people have already kept survive.

## Run

Use Node.js 24. The runtime has no third-party package dependencies.

```sh
node test.js
node dev.js
```

Open [the studio](http://127.0.0.1:5173/) or [the previous edition](http://127.0.0.1:5173/001). The development server listens on loopback and simulates one developer account for every request. Never expose it to a network. It writes to local.sqlite and files/ in this directory.

Run `node build.js` for the network-independent **IKIGAIR-04.html** and the earlier **Continuity-001.html**. An offline HTML copy holds edits in the current tab. Choose **Take a copy → Entire workspace · HTML** before closing it. Discovery and invitations require the hosted version.

## Explore

<img src="docs/mobile.png" alt="The same study at phone width" width="270" align="right">

- The top and bottom controls stay within reach as you scroll. The title menu has optional sounds and, on supported browsers, a vibration setting.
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
python tests/identity.py
python tests/visual.py
python tests/handoff.py
```

The visual suite checks seven viewport sizes and writes captures to the ignored review/ directory. The handoff suite routes two independent Chromium contexts through the built Worker with different test identities and a temporary in-memory database.

## Deployment

The Worker uses a D1 database named DB and R2 storage named BUCKET. The manifest contains binding names only. Configure your own project and access policy and apply the SQL migrations in order before deploying. The Worker expects Sites to supply a trusted `oai-authenticated-user-id`. When self-hosting, use a trusted authentication gateway that strips incoming identity headers and supplies its own stable user ID. Never expose the Worker directly to callers who can set their own identity.

New editions and uploads are scoped by account. The 0.1 archive and pre-migration 0.2 editions retain their shared access. Review them before admitting new site members.

Inter is bundled under the [SIL Open Font License](studio/Inter-LICENSE.txt).
