import https from 'https';
import { PushToken } from '../models/PushToken';
import { logger } from './logger';

export interface ExpoPushPayload {
  to: string;
  title: string;
  body: string;
  sound?: 'default';
  channelId?: string;
  priority?: 'default' | 'normal' | 'high';
  data?: Record<string, any>;
}

function postJsonToExpo(messages: ExpoPushPayload[]): Promise<any> {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(messages);
    const req = https.request(
      {
        hostname: 'exp.host',
        path: '/--/api/v2/push/send',
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(body),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch {
            resolve({ raw: data });
          }
        });
      }
    );
    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

export async function sendExpoPushMessages(
  messages: ExpoPushPayload[]
): Promise<{ sent: number; failed: number }> {
  if (!messages.length) return { sent: 0, failed: 0 };

  let sent = 0;
  let failed = 0;
  const invalidTokens: string[] = [];

  // Expo Push API accepts up to 100 messages per request
  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    try {
      const response = await postJsonToExpo(chunk);
      const tickets = Array.isArray(response?.data) ? response.data : [];
      tickets.forEach((ticket: any, idx: number) => {
        if (ticket?.status === 'ok') {
          sent += 1;
        } else {
          failed += 1;
          if (ticket?.details?.error === 'DeviceNotRegistered' && chunk[idx]?.to) {
            invalidTokens.push(chunk[idx].to);
          }
        }
      });
      if (tickets.length === 0) {
        sent += chunk.length;
      }
    } catch (err) {
      logger.error({ err }, '[Push] Expo push batch send error');
      failed += chunk.length;
    }
  }

  if (invalidTokens.length > 0) {
    await PushToken.updateMany(
      { token: { $in: invalidTokens } },
      { $set: { active: false } }
    ).catch(() => {});
  }

  return { sent, failed };
}

/**
 * Alerte Push instantanée (#3) : prévient tous les appareils Admin dès qu'une nouvelle commande arrive.
 */
export async function notifyAdminsNewOrder(order: any): Promise<void> {
  try {
    const adminTokens = await PushToken.find({ active: true, role: 'admin' })
      .select('token')
      .lean();
    if (!adminTokens.length) return;

    const shortId = String(order._id || order.id || '')
      .slice(-6)
      .toUpperCase();
    const customer = order.shippingAddress?.fullName || 'Client Onoot';
    const amount = Number(order.totalAmount || 0).toLocaleString('fr-FR');

    const messages: ExpoPushPayload[] = adminTokens.map((t: any) => ({
      to: t.token,
      title: `Nouvelle commande #${shortId}`,
      body: `${customer} vient de commander pour ${amount} FCFA.`,
      sound: 'default',
      channelId: 'default',
      priority: 'high',
      data: {
        type: 'new_order',
        orderId: String(order._id || order.id || ''),
        route: '/(tabs)/orders',
      },
    }));

    await sendExpoPushMessages(messages);
  } catch (err) {
    logger.error({ err }, '[Push] Failed to notify admins of new order');
  }
}

/**
 * Campagne Push (#2) : envoie une notification promo/nouveauté depuis le Dashboard Admin.
 */
export async function broadcastPushNotification(params: {
  title: string;
  body: string;
  target?: 'all' | 'admins';
  route?: string;
}): Promise<{ sent: number; failed: number; totalDevices: number }> {
  const filter: any = { active: true };
  if (params.target === 'admins') {
    filter.role = 'admin';
  }

  const tokens = await PushToken.find(filter).select('token').lean();
  if (!tokens.length) {
    return { sent: 0, failed: 0, totalDevices: 0 };
  }

  const messages: ExpoPushPayload[] = tokens.map((t: any) => ({
    to: t.token,
    title: params.title.trim(),
    body: params.body.trim(),
    sound: 'default',
    channelId: 'default',
    priority: 'high',
    data: {
      type: 'promo_broadcast',
      route: params.route || '/(tabs)/catalog',
    },
  }));

  const result = await sendExpoPushMessages(messages);
  return { ...result, totalDevices: tokens.length };
}
