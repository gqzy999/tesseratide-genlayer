# Tessera Tide

[Enter the studio](https://gqzy999.github.io/tesseratide-genlayer/) · [Contract](contract.py) · [Desktop](evidence/1440.png) · [Narrow screen](evidence/390.png)

A shared mosaic studio for community commissions. A host sets the creative constraints in plain English. Artists add permanent, attributed groups of tiles. No participant can erase another person's work or silently adjust the rules after seeing the contributions.

### A visit to the studio

Open **The tide garden**. Select a tile to identify its artist and isolate their layer. All restores the whole work. Replay layers shows each contribution. Save artwork exports an SVG with contract, wall key and maker addresses in the metadata. The gallery also contains **Blue hour**, a smaller, cool-colour work on a different symmetry.

### Making a wall

Use Start a wall. Include exactly one option from each row in an English brief.

| Constraint | Choices |
|---|---|
| Surface | Full 12 × 12, outer two rings, inner 8 × 8 |
| Pigments | Warm, cool, both |
| Symmetry | Left-right mirror, half turn, both reflection axes |

For example, “Paint only the central eight by eight square. Use only cool colours. Reflect each mark from left to right.”

Sign the commission and check the interpreted rule before inviting participants. Choose an enabled colour and tap empty cells. Each brush mark previews its complete symmetry group. Tap a draft group again to remove it, undo the last mark or clear the draft. Sign in through the maker drawer to commit up to 24 marks per layer. Share the wall link with another artist.

Once two distinct addresses have contributed at least eight tiles in total, the host can permanently seal the current revision. Sealing is allowed with intentional negative space. Participants cannot transfer host rights or undo committed work.

### What validators decide

The host's natural-language constraints are the input to independent GenLayer model calls. Validators reproduce the region, palette and symmetry from the original text and require exact agreement. An unresolved brief cannot create a wall. The model never chooses tile ownership or writes pixels.

The contract expands each mark into two or four cells and checks every destination against the committed mosaic and all earlier marks in the same batch. It writes a layer only after the entire batch passes. Both inlay and sealing require the expected revision. The host cannot seal a different revision from the one reviewed.

The rule vocabulary is finite. Models can agree on a mistaken reading. Review the interpreted rule and create a new commission if necessary. The permanent layer record identifies addresses, not legal ownership or unique people. A lost host wallet prevents sealing. There is no fee or payout mechanism for artists.

### Stable Studionet

- Address `0xb71bd4a07c9e38a9cF464FE73d5b1E80e6CA8c02`
- [Deployment](https://explorer-studio.genlayer.com/tx/0x533066ab7af04f4402df8b2930debc335b259fb4745588bd5ac12c5e8ba6a1b1)
- [The tide garden](evidence/run.json) includes all 144 tiles, premature sealing, a late mirrored collision after a valid mark, unauthorized sealing and a post-seal write.
- [Blue hour](evidence/browser.json) follows two signers from a cool-only brief through 64 inner tiles to sealing.
- [Receipt verification](evidence/verification.txt) · [GenVM lint](evidence/lint.txt)

The studio renders its tiles as vectors. The interface uses Space Grotesk and Unbounded.


### Run locally

Use Node 24 and Python 3.12. The contract header pins the GenVM Python runner.

```sh
npm ci --ignore-scripts
npm test
npm run build
python -m pip install genvm-linter==0.11.0
genvm-lint check contract.py
npm run verify
npm run dev
```

The verifier is read-only. It compares deployed source bytes, transaction hashes, senders, destinations, decoded arguments, consensus, execution results and latest-final records. Historical intermediate snapshots come from the execution log. Rejected script writes must have the expected reason and unchanged readback. Local unit tests use a stub VM. The separate browser acceptance build used in-memory SDK accounts and real test funds. No browser extension was used in those runs.

The public release discovers MetaMask and OKX through EIP-6963 with an injected EIP-1193 fallback. It passes the selected provider to genlayer-js, checks the address and chain before signing, and never handles user private keys. Use Stable Studionet 61999 at https://studio.genlayer.com/api with test GEN for the protocol deposit. Pending hashes are retained locally. Recheck retrieves the existing receipt after a timeout or readback error. The opening view uses a saved finalized record while live data loads. Public records can be read without connecting. Receipt links cover the included examples and local submissions. The contract has no global transaction index.

For a new isolated integration test only, `node scripts/live.mjs` creates a new contract and submits real Studionet transactions using ephemeral SDK signers. Its output is local. CI uses the existing deployment exclusively.

[First signer](evidence/editor.png) · [Second signer](evidence/contributor.png) · Browser acceptance used Chromium at 1440 × 950. The published interface layout was also checked in a 390 × 844 emulated viewport. Physical phones and mobile wallet signing were not tested.
