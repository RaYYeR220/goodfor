import { encodePaymentSignatureHeader } from "@x402/core/http";
import type { PaymentPayload } from "@x402/core/types";
import { bytesToHex, getAddress, type Hex, type LocalAccount } from "viem";
import type { NetworkInfo } from "./networks.js";
import type { Offer, PaymentRequiredDoc } from "./requirements.js";

export const TRANSFER_WITH_AUTHORIZATION_TYPES = {
  TransferWithAuthorization: [
    { name: "from", type: "address" },
    { name: "to", type: "address" },
    { name: "value", type: "uint256" },
    { name: "validAfter", type: "uint256" },
    { name: "validBefore", type: "uint256" },
    { name: "nonce", type: "bytes32" },
  ],
} as const;

export interface SignedPayment {
  headers: Record<string, string>;
  nonce: Hex;
  validBefore: bigint;
  authorization: {
    from: Hex;
    to: Hex;
    value: string;
    validAfter: string;
    validBefore: string;
    nonce: Hex;
  };
  signature: Hex;
}

function randomNonce(): Hex {
  const b = new Uint8Array(32);
  crypto.getRandomValues(b);
  return bytesToHex(b);
}

/**
 * Sign an EIP-3009 TransferWithAuthorization from the float to the seller for exactly the
 * seller's price, and wrap it the way the seller's x402 version expects. Nothing leaves the
 * server until the bureau has accepted the draw.
 */
export async function signFromFloat(
  float: LocalAccount,
  net: NetworkInfo,
  doc: PaymentRequiredDoc,
  offer: Offer,
  now = Math.floor(Date.now() / 1000),
): Promise<SignedPayment> {
  const extra = (offer.raw.extra ?? {}) as { name?: string; version?: string };
  const known = net.domains[offer.asset.toLowerCase()];
  const name = extra.name ?? known?.name;
  const version = extra.version ?? known?.version;
  if (!name || !version) throw new Error(`no EIP-712 domain for ${offer.asset}`);

  const timeout = Math.min(Math.max(offer.maxTimeoutSeconds || 60, 30), 300);
  const authorization = {
    from: getAddress(float.address),
    to: offer.payTo,
    value: offer.amount.toString(),
    validAfter: String(now - 600),
    validBefore: String(now + timeout),
    nonce: randomNonce(),
  };
  const signature = await float.signTypedData({
    domain: { name, version, chainId: net.chainId, verifyingContract: offer.asset },
    types: TRANSFER_WITH_AUTHORIZATION_TYPES,
    primaryType: "TransferWithAuthorization",
    message: {
      from: authorization.from,
      to: authorization.to,
      value: BigInt(authorization.value),
      validAfter: BigInt(authorization.validAfter),
      validBefore: BigInt(authorization.validBefore),
      nonce: authorization.nonce,
    },
  });

  let headers: Record<string, string>;
  if (offer.x402Version === 2) {
    const payload: PaymentPayload = {
      x402Version: 2,
      resource: doc.resource as PaymentPayload["resource"],
      accepted: offer.raw as unknown as PaymentPayload["accepted"],
      payload: { signature, authorization },
    };
    headers = { "PAYMENT-SIGNATURE": encodePaymentSignatureHeader(payload) };
  } else {
    const v1 = {
      x402Version: 1,
      scheme: "exact",
      network: offer.network,
      payload: { signature, authorization },
    };
    headers = { "X-PAYMENT": Buffer.from(JSON.stringify(v1)).toString("base64") };
  }
  return {
    headers,
    nonce: authorization.nonce,
    validBefore: BigInt(authorization.validBefore),
    authorization,
    signature,
  };
}
