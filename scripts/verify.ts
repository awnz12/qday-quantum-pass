/**
 * verify.ts - read a transaction back from the QoreChain testnet and check
 * that the chain verified BOTH of its signatures.
 *
 * A hybrid-signed transaction carries a classical secp256k1 signature and a
 * post-quantum ML-DSA-87 signature (NIST FIPS 204). The validators check
 * both and record the verdict in a `pqc_hybrid_verify` event, and the
 * ML-DSA-87 signature travels in a `PQCHybridSignature` extension. Both are
 * readable by anyone from the public REST endpoint - that read-back is the
 * second half of the Quantum Pass task.
 *
 * Usage:
 *   pnpm verify <TX_HASH>
 *
 * Exit code is 0 only when the transaction succeeded on chain (code 0),
 * carries the PQCHybridSignature extension, and its pqc_hybrid_verify
 * event reports status "verified".
 */

const REST = "https://api-testnet.qore.host";

type CosmosEvent = {
  type?: string;
  attributes?: { key?: string; value?: string }[];
};

function findHybridExtension(node: unknown): string | null {
  if (node === null || typeof node !== "object") return null;
  if (Array.isArray(node)) {
    for (const item of node) {
      const hit = findHybridExtension(item);
      if (hit) return hit;
    }
    return null;
  }
  const obj = node as Record<string, unknown>;
  const typeUrl = obj["@type"] ?? obj.type_url ?? obj.typeUrl;
  if (typeof typeUrl === "string" && typeUrl.includes("PQCHybridSignature")) {
    // The extension carries the ML-DSA-87 signature in `pqc_signature`
    // (base64). Some encodings wrap it in a generic `value` field instead.
    const sig = obj.pqc_signature ?? obj.value;
    if (typeof sig === "string") return sig;
  }
  for (const value of Object.values(obj)) {
    const hit = findHybridExtension(value);
    if (hit) return hit;
  }
  return null;
}

async function main(): Promise<void> {
  const hash = process.argv[2] ?? process.env.QORE_VERIFY_TX;
  if (!hash) {
    console.error("Usage: pnpm verify <TX_HASH>");
    process.exit(2);
  }

  const url = `${REST}/cosmos/tx/v1beta1/txs/${hash}`;
  const res = await fetch(url);
  if (!res.ok) {
    console.error(`REST endpoint answered HTTP ${res.status} for ${hash}`);
    console.error("If the transaction was just sent, wait ~10 seconds and retry.");
    process.exit(1);
  }
  const body = (await res.json()) as Record<string, unknown>;
  const txResponse = (body.tx_response ?? {}) as Record<string, unknown>;
  const code = txResponse.code;
  const events = (txResponse.events ?? []) as CosmosEvent[];

  console.log(`transaction: ${hash}`);
  console.log(`tx code:     ${code} (0 means success)`);

  const extension = findHybridExtension(body.tx ?? body);
  if (extension) {
    const bytes = Buffer.from(extension, "base64").length;
    console.log(`extension:   PQCHybridSignature present, ML-DSA-87 signature = ${bytes} bytes`);
  } else {
    console.log("extension:   PQCHybridSignature NOT found");
  }

  const verifyEvent = events.find((e) => e.type === "pqc_hybrid_verify");
  const status = verifyEvent?.attributes?.find((a) => a.key === "status")?.value;
  console.log(`event:       pqc_hybrid_verify status = ${status ?? "not present"}`);

  const ok = code === 0 && extension !== null && status === "verified";
  console.log(ok ? "VERDICT:     hybrid signature VERIFIED on chain" : "VERDICT:     NOT verified");
  process.exit(ok ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
