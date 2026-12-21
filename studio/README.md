# Continuity 0.3

The root route opens the book computer study from the supplied reference. Its product illustration is an AI reconstruction. The sound is a short synthesized sketch, and the three starting versions are illustrative reconstructions. The undertaking menu also contains Continuity itself. Its first chapters reuse the opening conversation and the earlier study. Live 0.1 entries are separate and accessible under /001.

Choose the centered title to start another undertaking, share a link or export the current one. Use the branch name for independent paths and the clock for history. Changes made to old versions start a new branch. Concurrent saves from the same account preserve both edits on separate branches. There is no automatic merge. The shared version checks for updates every 15 seconds. Open the clock to switch to new work.

The plus adds files, passages and sections. Drop or paste into the page, or click Continue to place a linked response. The file name or ellipsis opens actions on the entire item. Click the image to pin or use Annotate and keyboard arrows, then Enter. Select a passage before annotating, pause media at a time, or enter a PDF page. Tap the note title to browse points, its text to continue or edit. Replacing a file links to the old version with its points. Resizing preserves image coordinates. Arrange changes order and section membership. Size & position lets you set the width and move an item horizontally.

## Sharing a point

In the hosted studio, select a pin and choose **Continue → Invite someone**. The question stays attached to the original version as your own work changes. Discover lists invitations available to the site, your own links and unlisted conversations you have replied to. A small dot indicates new replies to your questions on this browser.

- **By link** allows any admitted site member with the URL to view that material. Links can be forwarded. Site membership is managed separately.
- **View only** prevents replies. Both modes allow keeping a copy. An invitation includes the complete file or passage, its selected annotation, the project and section titles, and credits. Check the original file for sensitive metadata.
- **Reply** adds credited text visible to everyone with the invitation. Display names are self-reported. **Continue privately** keeps the response and its origin in personal history. Guests get a new undertaking. The host can return to the exact original version.
- **Withdraw** removes your response. **Share → Close invitation** removes the invitation and its responses. Existing independent copies and exports remain.

## Storage and privacy

The hosted Worker scopes new versions and uploads to a site identity. This is access control, with data stored on the host. Review legacy shared history before adding viewers. The 0.1 archive remains shared and writable. Pre-migration 0.2 versions and their files remain readable. Removing material from your current edition preserves earlier versions.

Files up to 32 MiB each are stored in R2. D1 stores complete text and layout revisions. Playback and PDF display depend on browser support. Text and metadata are limited to 380,000 serialized characters per snapshot. This is a small-group pilot without quotas or a moderation system.

An exported HTML includes all branches, names, old versions, retained invitation references and media in that undertaking. Open locally in a modern browser. Save a fresh working copy before closing, as offline edits stay in the tab. Exports are built in memory, so use small collections. JSON is a machine-readable archive. There is no automated return import for 0.3.

## Development

Use Node 24. From the repository root run node test.js, node build.js, or node dev.js. Local development uses SQLite and a files folder. Bind DB and BUCKET in production and apply the numbered drizzle migrations in order. The older guide describes /001. The 0.2 archive format has a history of immutable projects. Each version has its own ID, parent, branch and ordered sections. File references are looked up in assets by source ID. Annotations belong to a material ID. A continuation's from field retains the source material, optional point and originating version.

## Interaction references

- [Family Archive](https://familyui.com/) inspired the changing sheet height and the copy confirmation that stays in the button.
- [shadcn/ui Drawer](https://ui.shadcn.com/docs/components/drawer) and [Emil Kowalski’s drawer notes](https://emilkowal.ski/ui/building-a-drawer-component) informed the mobile grip, resistance and release velocity. The same native dialog handles desktop focus.
- [React Bits Pin Cluster](https://reactbits.dev/micro/pin-cluster) guided arrow-key traversal. [Libraries.dev Magnetic UI](https://libraries.dev/magnetic.html) suggested a small pull on the inner mark. The actual pin and hit area stay fixed. No sensor access is needed.
- [Layout animations](https://motion.dev/docs/react-layout-animations) informed the shared position measurement for Index, sections and Arrange. The implementation uses native Web Animations and honors reduced motion.
- Apple’s [Designing Fluid Interfaces](https://developer.apple.com/videos/play/wwdc2018/803/) and [Designing Sound](https://developer.apple.com/videos/play/wwdc2017/803/) guided responsive motion and brief, damped tones. Sounds are optional and yield to media playback.
- The [Vibration API](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/vibrate) can request a brief pulse on supported devices. Safari has no general vibration control. Custom Apple feedback would need native [UIKit](https://developer.apple.com/documentation/uikit/uiimpactfeedbackgenerator) or [AppKit](https://developer.apple.com/documentation/appkit/nshapticfeedbackmanager) integration.
