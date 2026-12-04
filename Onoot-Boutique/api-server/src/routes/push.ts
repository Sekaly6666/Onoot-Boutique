import { Router, type IRouter } from 'express';
import { PushToken } from '../models/PushToken';
import { AdminNotification } from '../models/AdminNotification';
import { getAuthContext, requireAdmin } from '../middlewares/auth';
import { broadcastPushNotification } from '../lib/pushNotifications';

const router: IRouter = Router();

const EXPO_TOKEN_REGEX = /^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$/;

/**
 * Enregistre ou met à jour le Expo Push Token d'un appareil mobile.
 * Sécurité : le rôle "admin" n'est accordé QUE si la requête possède un vrai token admin vérifié.
 */
router.post('/push/register', async (req, res): Promise<void> => {
  try {
    const rawToken = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    if (!EXPO_TOKEN_REGEX.test(rawToken)) {
      res.status(400).json({ error: 'Token push invalide.' });
      return;
    }

    const platform = ['android', 'ios', 'web'].includes(req.body?.platform)
      ? req.body.platform
      : 'android';

    const auth = await getAuthContext(req);
    const verifiedRole: 'admin' | 'customer' = auth?.isAdmin ? 'admin' : 'customer';
    const verifiedUserId = auth?.userId || null;

    await PushToken.findOneAndUpdate(
      { token: rawToken },
      {
        $set: {
          platform,
          userId: verifiedUserId,
          role: verifiedRole,
          active: true,
          lastSeenAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );

    res.json({ success: true, role: verifiedRole });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Erreur lors de la sauvegarde du token push.' });
  }
});

/**
 * Statistiques des appareils abonnés aux notifications push (Admin uniquement).
 */
router.get('/admin/push/stats', requireAdmin, async (_req, res): Promise<void> => {
  try {
    const [totalDevices, androidCount, iosCount, adminDevices] = await Promise.all([
      PushToken.countDocuments({ active: true }),
      PushToken.countDocuments({ active: true, platform: 'android' }),
      PushToken.countDocuments({ active: true, platform: 'ios' }),
      PushToken.countDocuments({ active: true, role: 'admin' }),
    ]);

    res.json({ totalDevices, androidCount, iosCount, adminDevices });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Erreur serveur' });
  }
});

/**
 * Envoie une notification push promotionnelle / informative à tous les clients (ou admins) (#2).
 */
router.post('/admin/push/broadcast', requireAdmin, async (req, res): Promise<void> => {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const body = typeof req.body?.body === 'string' ? req.body.body.trim() : '';
    const target = req.body?.target === 'admins' ? 'admins' : 'all';
    const route = typeof req.body?.route === 'string' && req.body.route.startsWith('/')
      ? req.body.route
      : '/(tabs)/catalog';

    if (title.length < 2 || title.length > 100) {
      res.status(400).json({ error: 'Le titre doit contenir entre 2 et 100 caractères.' });
      return;
    }
    if (body.length < 4 || body.length > 300) {
      res.status(400).json({ error: 'Le message doit contenir entre 4 et 300 caractères.' });
      return;
    }

    const result = await broadcastPushNotification({ title, body, target, route });

    // Journaliser la campagne dans les notifications admin
    try {
      await new AdminNotification({
        type: 'info',
        title: `Campagne Push envoyée : ${title}`,
        desc: `${body} — Envoyée à ${result.sent}/${result.totalDevices} appareil(s) (${target === 'admins' ? 'Admins' : 'Tous les clients'}).`,
      }).save();
    } catch {
      // non bloquant
    }

    res.json({
      success: true,
      ...result,
    });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || "Erreur lors de l'envoi de la campagne push." });
  }
});

export default router;
