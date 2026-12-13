import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { abi } from "genlayer-js";
import { reader, rpc } from "../chain.js";
import { installTransport, leader } from "../transport.js";

installTransport();
async function verify(file) {
  const log = JSON.parse(readFileSync(file));
  const source = readFileSync("contract.py");
  assert.equal(
    log.sourceSha256,
    createHash("sha256").update(source).digest("hex"),
  );
  assert.equal(log.chainId, 61999);
  assert.equal(log.rpc, rpc);
  assert.equal(Number(await reader.getChainId()), 61999);
  assert.deepEqual(
    Buffer.from(await reader.getContractCode(log.address)),
    source,
  );
  const key = log.owner + "/1";
  const seen = new Set();
  assert.notEqual(log.owner, log.delegate);
  let previous;
  for (const [name, step] of Object.entries(log.steps)) {
    assert(step.verified && !seen.has(step.hash), name);
    seen.add(step.hash);
    const receipt = await reader.getTransaction({ hash: step.hash });
    assert.equal(receipt.hash.toLowerCase(), step.hash);
    assert.equal(receipt.statusName, "FINALIZED");
    assert.equal(receipt.result_name, "MAJORITY_AGREE");
    assert.equal(step.status, receipt.statusName);
    assert.equal(step.consensus, receipt.result_name);
    assert.equal(receipt.from_address.toLowerCase(), step.sender);
    assert.equal(
      step.sender,
      ["overlap", "partner", "rights", "closed"].includes(name)
        ? log.delegate
        : log.owner,
    );
    const result = leader(receipt);
    assert.equal(step.execution, result.execution_result);
    if (name === "deployment") {
      assert.equal(
        receipt.data.contract_address.toLowerCase(),
        log.address.toLowerCase(),
      );
      assert.equal(step.execution, "SUCCESS");
    } else {
      assert.equal(receipt.to_address.toLowerCase(), log.address.toLowerCase());
      const call = abi.calldata.decode(
        Buffer.from(receipt.data.calldata.base64, "base64"),
      );
      assert.equal(call.get(""), step.method);
      assert.deepEqual(
        call.get("args"),
        step.args.map((x) => (typeof x === "number" ? BigInt(x) : x)),
      );
      if (step.error) {
        assert.equal(step.execution, "ERROR");
        assert.equal(
          result.result.payload?.readable ?? result.result.payload,
          step.error,
        );
        assert.deepEqual(step.readback, previous);
      } else assert.equal(step.execution, "SUCCESS");
      previous = step.readback;
    }
    console.log(
      name,
      receipt.statusName,
      receipt.result_name,
      step.execution,
      step.error || "",
      step.hash,
    );
  }
  const text = await reader.readContract({
    address: log.address,
    functionName: "inspect_record",
    args: [key],
    transactionHashVariant: "latest-final",
  });
  assert.deepEqual(JSON.parse(text), previous);
  const steps = log.steps;
  assert.equal(previous.state, "SEALED");
  assert.equal(steps.early.error, "NEED_PARTNER");
  assert.equal(steps.overlap.error, "OCCUPIED");
  assert.equal(steps.rights.error, "HOST_ONLY");
  assert.equal(steps.closed.error, "SEALED");
  assert.equal(Object.keys(previous.cells).length, 144);
  const sample = JSON.parse(readFileSync("sample.json"));
  assert.deepEqual(sample.record, previous);
  assert.equal(sample.address, log.address);
  for (const [label, hash] of Object.entries(sample.hashes)) {
    assert.equal(log.steps[label].hash, hash);
    assert.equal(log.steps[label].execution, "SUCCESS");
  }
  console.log(
    "Deployed bytes, receipts and latest-final state verified:",
    log.address,
  );
}
await verify("evidence/run.json");
import { writeFileSync } from "node:fs";
const capture = process.argv.includes("--capture");
const path = "evidence/browser.json";
const trace = JSON.parse(readFileSync(path));
const sample = JSON.parse(readFileSync("sample.json"));
const { address } = sample;
const n = trace.steps.length,
  key = trace.steps[0].key;
assert.equal(trace.chainId, 61999);
assert.equal(key, trace.steps[0].sender + "/" + trace.steps[0].args[0]);
assert.notEqual(trace.steps[1].sender, trace.steps[2].sender);
assert.equal(new Set(trace.steps.map((s) => s.hash)).size, n);
for (const step of trace.steps) {
  assert.equal(step.key, key);
  const tx = await reader.getTransaction({ hash: step.hash });
  assert.equal(tx.hash.toLowerCase(), step.hash);
  assert.equal(tx.to_address.toLowerCase(), address.toLowerCase());
  assert.equal(tx.from_address.toLowerCase(), step.sender);
  const call = abi.calldata.decode(
    Buffer.from(tx.data.calldata.base64, "base64"),
  );
  assert.equal(call.get(""), step.method);
  assert.deepEqual(
    call.get("args"),
    step.args.map((v) => (typeof v === "number" ? BigInt(v) : v)),
  );
  const check = {
    status: tx.statusName,
    consensus: tx.result_name,
    execution: leader(tx).execution_result,
  };
  assert.deepEqual(check, {
    status: "FINALIZED",
    consensus: "MAJORITY_AGREE",
    execution: "SUCCESS",
  });
  if (capture) step.receipt = check;
  else assert.deepEqual(step.receipt, check);
  console.log(
    step.method,
    check.status,
    check.consensus,
    check.execution,
    step.hash,
  );
}
const record = JSON.parse(
  await reader.readContract({
    address,
    functionName: "inspect_record",
    args: [key],
    transactionHashVariant: "latest-final",
  }),
);
assert.equal(record.key, key);
assert.equal(record.owner, trace.steps[0].sender);
assert.equal(n, 4);
assert.equal(record.state, "SEALED");
assert.equal(record.rule, "CORE SEA MIRROR");
assert.equal(Object.keys(record.cells).length, 64);
assert.deepEqual(
  record.layers,
  trace.steps.slice(1, 3).map((s) => ({ artist: s.sender, marks: s.args[2] })),
);
if (capture) {
  trace.address = address;
  trace.final = record;
  writeFileSync(path, JSON.stringify(trace, null, 2) + "\n");
} else {
  assert.equal(trace.address, address);
  assert.deepEqual(trace.final, record);
}
console.log("Browser receipts and latest-final state verified", record.title);
