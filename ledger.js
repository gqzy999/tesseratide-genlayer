import { createClient } from "genlayer-js";
import { getAddress, formatEther } from "viem";
import { chain, reader, rpc, checkNetwork } from "./chain.js";
import { installTransport, leader } from "./transport.js";
import sample from "./sample.json";
installTransport();
export { sample };
export const $ = (id) => document.getElementById(id);
export const short = (a) => (a ? a.slice(0, 6) + "…" + a.slice(-4) : "");
export const esc = (t) =>
  String(t)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const link = (hash, title) =>
  !/^0x[a-f0-9]{64}$/i.test(hash)
    ? ""
    : '<a target="_blank" rel="noopener" href="https://explorer-studio.genlayer.com/tx/' +
      hash +
      '">' +
      esc(title) +
      " ↗︎</a>";
const storage = "pending:" + sample.address;
export const me = {
  address: "",
  network: 0,
  balance: "—",
  mode: "",
  busy: false,
};
const wallets = new Map();
let provider,
  cleanup = () => {},
  refreshUI = () => {},
  reload,
  revision = 0;
function add(p, name) {
  if (!p?.request) return;
  const label =
    p.isOkxWallet || p.isOKExWallet || /okx/i.test(name)
      ? "OKX Wallet"
      : /metamask/i.test(name) || p.isMetaMask
        ? "MetaMask"
        : name || "Browser wallet";
  if (!wallets.has(label) && ![...wallets.values()].includes(p))
    wallets.set(label, p);
}
window.addEventListener("eip6963:announceProvider", (e) =>
  add(e.detail?.provider, e.detail?.info?.name),
);
window.dispatchEvent(new Event("eip6963:requestProvider"));
export function status(text, hash = "") {
  const visible = document.querySelector("dialog[open]");
  if (visible) {
    let note = visible.querySelector(".feedback");
    if (!note) {
      note = document.createElement("p");
      note.className = "feedback";
      note.setAttribute("role", "status");
      visible.append(note);
    }
    note.textContent = text;
  }
  $("progress").hidden = false;
  $("message").textContent = text;
  $("receipt").innerHTML = hash ? link(hash, "Receipt") : "";
}
const failure = (e) =>
  e?.code === 4001 || /user rejected|denied/i.test(e.message)
    ? "Wallet request declined."
    : String(e.shortMessage || e.message || "Request failed").slice(0, 170);
export function safe(fn) {
  return async (...args) => {
    try {
      await fn(...args);
    } catch (e) {
      status(failure(e));
    }
  };
}
export async function read(functionName, ...args) {
  const data = await reader.readContract({
    address: sample.address,
    functionName,
    args,
    transactionHashVariant: "latest-final",
  });
  if (!data) throw Error("Record unavailable. Check its address and number.");
  return JSON.parse(data);
}
export function disconnect() {
  ++revision;
  cleanup();
  provider = null;
  Object.assign(me, { address: "", mode: "", network: 0, balance: "—" });
  refreshUI();
}
async function identity() {
  const p = provider,
    seq = ++revision;
  me.network = 0;
  me.balance = "—";
  me.address = "";
  refreshUI();
  const [accounts, net] = await Promise.all([
    p.request({ method: "eth_accounts" }),
    p.request({ method: "eth_chainId" }),
  ]);
  if (seq !== revision) return;
  if (!accounts.length) return disconnect();
  me.address = getAddress(accounts[0]).toLowerCase();
  me.network = Number(net);
  refreshUI();
  if (me.network === 61999) {
    const bal = await reader
      .getBalance({ address: getAddress(me.address) })
      .catch(() => null);
    if (seq === revision) {
      me.balance =
        bal === null ? "Unavailable" : Number(formatEther(bal)).toFixed(4);
      refreshUI();
    }
  }
}
export async function connect() {
  if (provider && me.address) return;
  add(window.okxwallet, "OKX Wallet");
  for (const p of window.ethereum?.providers || [window.ethereum]) add(p);
  let entries = [...wallets];
  if (!entries.length)
    throw Error(
      "No browser wallet found. Open in MetaMask or OKX Wallet, then try again.",
    );
  if (entries.length > 1) {
    const pick = $("pick");
    pick.innerHTML = "<h3>Select a signer</h3>";
    for (const [label, p] of entries) {
      const b = document.createElement("button");
      b.textContent = label;
      b.onclick = safe(async () => {
        pick.close();
        await login(label, p);
      });
      pick.append(b);
    }
    let cancel = document.createElement("button");
    cancel.textContent = "Cancel";
    cancel.onclick = () => pick.close();
    pick.append(cancel);
    pick.showModal();
    return;
  }
  await login(...entries[0]);
}
async function login(label, p) {
  await p.request({ method: "eth_requestAccounts" });
  disconnect();
  provider = p;
  me.mode = label;
  const callbacks = {
    accountsChanged: safe(identity),
    chainChanged: safe(identity),
    disconnect,
  };
  for (const [ev, f] of Object.entries(callbacks)) p.on?.(ev, f);
  cleanup = () => {
    for (const [ev, f] of Object.entries(callbacks)) p.removeListener?.(ev, f);
  };
  await identity();
}
export async function switchNetwork() {
  const chainId = "0xf22f";
  const change = () =>
    provider.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId }],
    });
  try {
    await change();
  } catch (e) {
    if (e.code !== 4902) throw e;
    await provider.request({
      method: "wallet_addEthereumChain",
      params: [
        {
          chainId,
          chainName: "GenLayer Stable Studionet",
          rpcUrls: [rpc],
          nativeCurrency: { name: "GEN", symbol: "GEN", decimals: 18 },
        },
      ],
    });
    await change();
  }
  await identity();
}
export function setup(draw, load) {
  refreshUI = draw;
  reload = load;
  $("hide").onclick = () => {
    $("progress").hidden = true;
  };
  $("retry").onclick = safe(async () => {
    const pending = JSON.parse(localStorage.getItem(storage));
    if (pending) await watch(pending);
    else await reload();
  });
  for (const dialog of document.querySelectorAll("dialog"))
    dialog.addEventListener("close", () =>
      dialog.querySelector(".feedback")?.remove(),
    );
  if (localStorage.getItem(storage))
    status(
      "A previous write needs a receipt check. Select Recheck.",
      JSON.parse(localStorage.getItem(storage)).hash,
    );
}
const reasons = {
  NOT_NAMED:
    "Legal play can fall outside this catalogue. Try another named line.",
  BRANCH_TAKEN: "This branch is credited. Choose another first move.",
  ALREADY_CREDITED: "One chapter per account. Invite another contributor.",
  BOOK_UNAVAILABLE: "Catalogue unavailable. The book is unchanged.",
  UNCLEAR: "Specify one area, one palette and one symmetry unambiguously.",
  OCCUPIED: "A reflected tile is occupied. Reload the wall and repaint.",
  STALE: "This wall has changed. Reload before editing.",
  NEED_PARTNER: "At least two contributors and eight tiles are needed.",
  PALETTE: "Choose a permitted colour.",
  ZONE: "Choose an open region.",
};
async function watch(pending) {
  if (me.busy) return;
  const { hash, key } = pending;
  me.busy = true;
  refreshUI();
  try {
    for (let n = 0; n < 90; n++) {
      status(
        n
          ? "Waiting for validator consensus and finality…"
          : "Submitted · retrieving receipt…",
        hash,
      );
      let tx;
      try {
        tx = await reader.getTransaction({ hash });
      } catch {}
      if (tx?.statusName === "FINALIZED" || tx?.status === 7) {
        const r = leader(tx);
        if (!r?.execution_result) break;
        if (tx.to_address?.toLowerCase() !== sample.address.toLowerCase())
          throw Error("Unexpected contract address.");
        if (
          tx.result_name !== "MAJORITY_AGREE" ||
          r.execution_result !== "SUCCESS"
        ) {
          const error = r.result?.payload?.readable || r.result?.payload;
          status(
            "Finalized · execution failed. " +
              (reasons[error] || String(error || tx.result_name)),
            hash,
          );
          localStorage.removeItem(storage);
          return;
        }
        status("Execution succeeded · reading latest-final…", hash);
        try {
          await reload(key);
          localStorage.removeItem(storage);
          if (provider) safe(identity)();
          status(
            "Finalized · majority agreed · success. Record refreshed.",
            hash,
          );
        } catch {
          status(
            "Execution succeeded. Readback unavailable. Recheck without resubmitting.",
            hash,
          );
        }
        return;
      }
      if (
        [
          "CANCELED",
          "UNDETERMINED",
          "LEADER_TIMEOUT",
          "VALIDATORS_TIMEOUT",
        ].includes(tx?.statusName)
      ) {
        status("Consensus ended: " + tx.statusName, hash);
        localStorage.removeItem(storage);
        return;
      }
      await new Promise((r) => setTimeout(r, 4500));
    }
    status("Finality unconfirmed. Recheck before submitting again.", hash);
  } finally {
    me.busy = false;
    refreshUI();
  }
}
export async function send(purpose, method, args, key) {
  if (me.busy) return;
  if (localStorage.getItem(storage))
    return watch(JSON.parse(localStorage.getItem(storage)));
  if (!me.address) return connect();
  if (me.network !== 61999) return switchNetwork();
  const account = me.address,
    signer = provider;
  let hash;
  me.busy = true;
  refreshUI();
  try {
    status("Checking network and deposit…");
    await checkNetwork();
    const { distribution, feeValue } = await reader.estimateTransactionFees();
    if (
      feeValue > 200000000000000000n ||
      BigInt(await reader.getBalance({ address: getAddress(account) })) <
        feeValue
    )
      throw Error("Insufficient test GEN or deposit above 0.2 GEN.");
    if (
      !confirm(
        [
          purpose,
          account,
          "Stable Studionet · 61999",
          "Deposit: " + formatEther(feeValue) + " test GEN",
        ].join("\n"),
      )
    ) {
      status("Cancelled before signing.");
      return;
    }
    if (
      provider !== signer ||
      account !== me.address ||
      Number(await signer.request({ method: "eth_chainId" })) !== 61999 ||
      (await signer.request({ method: "eth_accounts" }))[0]?.toLowerCase() !==
        account
    )
      throw Error("Account or network changed. Review again.");
    status("Waiting for wallet signature…");
    const client = createClient({
      chain,
      account: getAddress(account),
      provider: signer,
    });
    hash = await client.writeContract({
      address: sample.address,
      functionName: method,
      args,
      value: 0n,
      leaderOnly: false,
      fees: { distribution, feeValue },
    });
    localStorage.setItem(storage, JSON.stringify({ key, hash }));
    const id = storage + key;
    localStorage.setItem(
      id,
      JSON.stringify([...JSON.parse(localStorage.getItem(id) || "[]"), hash]),
    );
  } catch (e) {
    status(failure(e), hash);
  } finally {
    me.busy = false;
    refreshUI();
  }
  if (hash) await watch({ key, hash });
}
export function receipts(key) {
  const known =
    key === sample.record.key
      ? sample.hashes
      : key === sample.second?.key
        ? sample.second.hashes
        : {};
  return [
    ...Object.entries(known).map(([n, h]) => link(h, n)),
    ...JSON.parse(localStorage.getItem(storage + key) || "[]")
      .filter((h) => /^0x[a-f0-9]{64}$/i.test(h))
      .map((h) => link(h, short(h))),
  ].join(" · ");
}
