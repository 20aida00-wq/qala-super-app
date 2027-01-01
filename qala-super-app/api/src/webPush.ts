import crypto from 'node:crypto';
import { db } from './db.ts';

interface StoredVapidKeys {
  publicKey: string;
  privateKeyObj: crypto.KeyObject;
}

export interface PushSubscriptionRecord {
  endpoint: string;
  user_phone: string;
  p256dh: string;
  auth: string;
  lang: string;
}

export interface WebPushPayload {
  title: string;
  body: string;
  url: string;
  tag?: string;
  orderId?: string;
  status?: string;
}

function base64UrlEncode(buf: Buffer | Uint8Array): string {
  return Buffer.from(buf)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function base64UrlDecode(str: string): Buffer {
  const normalized = str.replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

let cachedVapid: StoredVapidKeys | null = null;

function loadOrCreateVapidKeys(): StoredVapidKeys {
  if (cachedVapid) return cachedVapid;

  // 1. Prefer explicit environment variables if configured on Railway
  const envPub = (process.env.VAPID_PUBLIC_KEY || '').trim();
  const envPriv = (process.env.VAPID_PRIVATE_KEY || '').trim();
  if (envPub && envPriv) {
    try {
      const pubBytes = base64UrlDecode(envPub);
      if (pubBytes.length === 65 && pubBytes[0] === 0x04) {
        const x = base64UrlEncode(pubBytes.subarray(1, 33));
        const y = base64UrlEncode(pubBytes.subarray(33, 65));
        const privateKeyObj = crypto.createPrivateKey({
          key: { kty: 'EC', crv: 'P-256', x, y, d: envPriv },
          format: 'jwk',
        });
        cachedVapid = { publicKey: envPub, privateKeyObj };
        return cachedVapid;
      }
    } catch {
      // Fall back to persisted DB keys if env format is invalid
    }
  }

  // 2. Load persisted VAPID keypair from SQLite app_kv
  const pubRow = db
    .prepare("SELECT value FROM app_kv WHERE key = 'vapid_public_key'")
    .get() as { value: string } | undefined;
  const jwkRow = db
    .prepare("SELECT value FROM app_kv WHERE key = 'vapid_private_jwk'")
    .get() as { value: string } | undefined;

  if (pubRow?.value && jwkRow?.value) {
    try {
      const jwk = JSON.parse(jwkRow.value) as crypto.JsonWebKey;
      const privateKeyObj = crypto.createPrivateKey({ key: jwk, format: 'jwk' });
      cachedVapid = { publicKey: pubRow.value, privateKeyObj };
      return cachedVapid;
    } catch {
      // Regenerate below if corrupted
    }
  }

  // 3. Auto-generate a fresh P-256 VAPID keypair and persist it
  const { privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const jwk = privateKey.export({ format: 'jwk' }) as {
    kty: string;
    crv: string;
    x: string;
    y: string;
    d: string;
  };
  const uncompressedPub = Buffer.concat([
    Buffer.from([0x04]),
    base64UrlDecode(jwk.x),
    base64UrlDecode(jwk.y),
  ]);
  const publicKey = base64UrlEncode(uncompressedPub);

  const upsert = db.prepare(`
    INSERT INTO app_kv (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `);
  upsert.run('vapid_public_key', publicKey);
  upsert.run('vapid_private_jwk', JSON.stringify(jwk));

  cachedVapid = { publicKey, privateKeyObj: privateKey };
  return cachedVapid;
}

export function getVapidPublicKey(): string {
  return loadOrCreateVapidKeys().publicKey;
}

export function buildVapidAuthHeader(endpoint: string): string {
  const { publicKey, privateKeyObj } = loadOrCreateVapidKeys();
  const origin = new URL(endpoint).origin;
  const subject = (process.env.VAPID_SUBJECT || 'mailto:support@myqala.kz').trim();
  const exp = Math.floor(Date.now() / 1000) + 12 * 3600;

  const headerB64 = base64UrlEncode(Buffer.from(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const payloadB64 = base64UrlEncode(
    Buffer.from(JSON.stringify({ aud: origin, exp, sub: subject }))
  );
  const signingInput = `${headerB64}.${payloadB64}`;

  const signature = crypto.sign('sha256', Buffer.from(signingInput, 'utf8'), {
    key: privateKeyObj,
    dsaEncoding: 'ieee-p1363',
  });

  const jwt = `${signingInput}.${base64UrlEncode(signature)}`;
  return `vapid t=${jwt}, k=${publicKey}`;
}

/**
 * Encrypts a Web Push payload according to RFC 8291 (aes128gcm content encoding).
 */
export function encryptWebPushPayload(
  payloadJson: string,
  p256dhB64Url: string,
  authB64Url: string
): Buffer {
  const uaPublic = base64UrlDecode(p256dhB64Url);
  const authSecret = base64UrlDecode(authB64Url);
  if (uaPublic.length !== 65 || uaPublic[0] !== 0x04) {
    throw new Error('Invalid p256dh public key');
  }
  if (authSecret.length !== 16) {
    throw new Error('Invalid auth secret');
  }

  const ecdh = crypto.createECDH('prime256v1');
  ecdh.generateKeys();
  const asPublic = ecdh.getPublicKey(); // 65-byte uncompressed P-256 point
  const ecdhSecret = ecdh.computeSecret(uaPublic);

  const salt = crypto.randomBytes(16);
  const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0', 'utf8'), uaPublic, asPublic]);
  const ikm = Buffer.from(crypto.hkdfSync('sha256', ecdhSecret, authSecret, keyInfo, 32));

  const cekInfo = Buffer.from('Content-Encoding: aes128gcm\0', 'utf8');
  const nonceInfo = Buffer.from('Content-Encoding: nonce\0', 'utf8');
  const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, cekInfo, 16));
  const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, nonceInfo, 12));

  const paddedPlaintext = Buffer.concat([Buffer.from(payloadJson, 'utf8'), Buffer.from([0x02])]);
  const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const ciphertext = Buffer.concat([cipher.update(paddedPlaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const recordSizeBuf = Buffer.alloc(4);
  recordSizeBuf.writeUInt32BE(4096, 0);
  const keyIdLenBuf = Buffer.from([asPublic.length]);

  return Buffer.concat([salt, recordSizeBuf, keyIdLenBuf, asPublic, ciphertext, authTag]);
}

export async function sendWebPushToSubscription(
  sub: PushSubscriptionRecord,
  payload: WebPushPayload
): Promise<{ ok: boolean; status: number }> {
  const endpoint = String(sub.endpoint || '');
  if (!endpoint.startsWith('https://')) {
    return { ok: false, status: 0 };
  }

  const body = encryptWebPushPayload(JSON.stringify(payload), sub.p256dh, sub.auth);
  const authHeader = buildVapidAuthHeader(endpoint);

  const headers: Record<string, string> = {
    Authorization: authHeader,
    'Content-Encoding': 'aes128gcm',
    'Content-Type': 'application/octet-stream',
    TTL: '86400',
    Urgency: 'high',
  };
  if (payload.tag) {
    // RFC 8030 Topic: max 32 URL-safe base64/alphanumeric chars
    const topic = payload.tag.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32);
    if (topic) headers.Topic = topic;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: new Uint8Array(body),
      signal: controller.signal,
    });

    if (res.status === 404 || res.status === 410) {
      // Subscription expired or revoked by browser/OS — clean it up
      db.prepare('DELETE FROM push_subscriptions WHERE endpoint = ?').run(endpoint);
    }

    return { ok: res.ok, status: res.status };
  } catch {
    return { ok: false, status: 0 };
  } finally {
    clearTimeout(timeout);
  }
}

export async function sendWebPushToUser(
  userPhone: string,
  params: {
    orderId?: string;
    status?: string;
    titleRu: string;
    titleKz: string;
    bodyRu: string;
    bodyKz: string;
    urlRu?: string;
    urlKz?: string;
  }
): Promise<{ sent: number; total: number }> {
  const subs = db
    .prepare(
      'SELECT endpoint, user_phone, p256dh, auth, lang FROM push_subscriptions WHERE user_phone = ?'
    )
    .all(userPhone) as unknown as PushSubscriptionRecord[];

  if (subs.length === 0) return { sent: 0, total: 0 };

  let sent = 0;
  await Promise.all(
    subs.map(async (sub) => {
      const isKz = sub.lang === 'kz';
      const defaultUrl = params.orderId
        ? `/${isKz ? 'kz' : 'ru'}/orders/${params.orderId}`
        : `/${isKz ? 'kz' : 'ru'}/orders`;
      const payload: WebPushPayload = {
        title: isKz ? params.titleKz : params.titleRu,
        body: isKz ? params.bodyKz : params.bodyRu,
        url: (isKz ? params.urlKz : params.urlRu) || defaultUrl,
        tag: params.orderId ? `qala-order-${params.orderId}` : 'qala-notification',
        orderId: params.orderId,
        status: params.status,
      };
      const result = await sendWebPushToSubscription(sub, payload);
      if (result.ok) sent += 1;
    })
  );

  return { sent, total: subs.length };
}
