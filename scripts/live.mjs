import assert from "node:assert/strict";
import { lab } from "./studionet.mjs";
const { owner, delegate, deploy, tx, read } = lab("contract.py");
await deploy();
const key = owner.address + "/1";
let before;
async function step(label, method, args, state, actor = owner, expectedError) {
  before = await tx(
    label,
    method,
    args,
    async () => {
      const record = await read("inspect_record", key);
      if (expectedError) assert.deepEqual(record, before);
      assert.equal(record.state, state);
      return record;
    },
    { actor, expectedError },
  );
}
await step(
  "brief",
  "commission",
  [
    1,
    "The tide garden",
    "Use the entire wall. Allow both warm and cool palettes. Reflect every tile across both the horizontal and vertical axes.",
  ],
  "OPEN",
);
assert.equal(before.rule, "ALL MIX QUAD");
await step(
  "petals",
  "inlay",
  [
    key,
    0,
    "2:3,3:4,13:3,14:5,15:3,16:4,24:4,25:5,26:1,27:0,28:3,29:4,36:3,37:4,38:0,39:2,40:0,41:5,49:4,50:3,51:0,52:2,60:4,65:1",
  ],
  "OPEN",
);
await step("early", "seal", [key, 1], "OPEN", owner, "NEED_PARTNER");
await step(
  "overlap",
  "inlay",
  [key, 1, "0:3,9:0"],
  "OPEN",
  delegate,
  "OCCUPIED",
);
await step(
  "partner",
  "inlay",
  [key, 1, "0:5,1:0,4:1,5:2,12:0,17:1,48:1,53:0,61:2,62:1,63:5,64:3"],
  "OPEN",
  delegate,
);
await step("rights", "seal", [key, 2], "OPEN", delegate, "HOST_ONLY");
await step("seal", "seal", [key, 2], "SEALED");
await step("closed", "inlay", [key, 2, "0:1"], "SEALED", delegate, "SEALED");
