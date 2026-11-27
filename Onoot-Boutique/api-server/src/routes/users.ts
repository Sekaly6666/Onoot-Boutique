import { Router, type IRouter } from "express";
import { User } from "../models/User";
import { Order } from "../models/Order";
import { GetUserParams, UpdateUserBody, UpdateUserParams, ListAdminUsersQueryParams } from "@workspace/api-zod";
import { requireAdmin, requireAuth, type AuthContext } from "../middlewares/auth";

const router: IRouter = Router();

function formatUser(user: any, orderCount = 0) {
  const lastActiveDate = user.lastActive || user.lastLogin;
  const isOnline = lastActiveDate ? (Date.now() - new Date(lastActiveDate).getTime() < 15 * 60 * 1000) : false;

  return {
    id: user._id,
    _id: user._id,
    email: user.email,
    name: user.name || `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim() || user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    phone: user.phone ?? null,
    avatar: user.avatar ?? null,
    address: user.address ?? null,
    city: user.city ?? null,
    country: user.country ?? null,
    status: user.status ?? 'actif',
    joinDate: user.joinDate?.toISOString() || user.createdAt?.toISOString(),
    createdAt: user.createdAt?.toISOString() || user.joinDate?.toISOString(),
    lastLogin: user.lastLogin ? user.lastLogin.toISOString() : null,
    lastActive: user.lastActive ? user.lastActive.toISOString() : null,
    isOnline,
    orderCount,
  };
}

router.get("/users/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const auth = (req as any).auth as AuthContext;
  if (!auth.isAdmin && String(auth.userId) !== String(params.data.id)) {
    res.status(403).json({ error: "Accès refusé à ce profil." });
    return;
  }
  const user = await User.findById(params.data.id);
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  const orderCount = await Order.countDocuments({ userId: user._id.toString() });
  res.json(formatUser(user, orderCount));
});

router.patch("/users/:id", requireAuth, async (req, res): Promise<void> => {
  const params = UpdateUserParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const auth = (req as any).auth as AuthContext;
  if (!auth.isAdmin && String(auth.userId) !== String(params.data.id)) {
    res.status(403).json({ error: "Vous ne pouvez modifier que votre propre profil." });
    return;
  }
  const parsed = UpdateUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  // Anti-Privilege Escalation: Only allow whitelisted profile fields
  const inputData = parsed.data as any;
  const safeUpdate: any = {};
  if (inputData.name !== undefined) safeUpdate.name = inputData.name;
  if (inputData.firstName !== undefined) safeUpdate.firstName = inputData.firstName;
  if (inputData.lastName !== undefined) safeUpdate.lastName = inputData.lastName;
  if (inputData.phone !== undefined) safeUpdate.phone = inputData.phone;
  if (inputData.avatar !== undefined) safeUpdate.avatar = inputData.avatar;
  if (inputData.address !== undefined) safeUpdate.address = inputData.address;
  if (inputData.city !== undefined) safeUpdate.city = inputData.city;
  if (inputData.country !== undefined) safeUpdate.country = inputData.country;

  const updated = await User.findByIdAndUpdate(params.data.id, safeUpdate, { new: true });
  if (!updated) {
    res.status(404).json({ error: "User not found" });
    return;
  }
  res.json(formatUser(updated, 0));
});

router.get("/admin/users", requireAdmin, async (req, res): Promise<void> => {
  const params = ListAdminUsersQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const { page = 1, limit = 20 } = params.data;
  const offset = (page - 1) * limit;
  const users = await User.find().sort({ createdAt: -1 }).skip(offset).limit(limit);
  const total = await User.countDocuments();
  const result = await Promise.all(
    users.map(async (user) => {
      const orderCount = await Order.countDocuments({ userId: user._id.toString() });
      return formatUser(user, orderCount);
    })
  );
  res.json({ users: result, total, page, limit });
});

router.delete("/users/:id", requireAdmin, async (req, res): Promise<void> => {
  try {
    const { id } = req.params;
    const deleted = await User.findByIdAndDelete(id);
    if (!deleted) {
      res.status(404).json({ error: "Utilisateur non trouvé" });
      return;
    }
    res.json({ message: "Utilisateur supprimé" });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Erreur serveur" });
  }
});

router.delete("/admin/users/:id", requireAdmin, async (req, res): Promise<void> => {
  try {
    const { id } = req.params;
    const deleted = await User.findByIdAndDelete(id);
    if (!deleted) {
      res.status(404).json({ error: "Utilisateur non trouvé" });
      return;
    }
    res.json({ message: "Utilisateur supprimé" });
  } catch (err: any) {
    res.status(500).json({ error: err.message || "Erreur serveur" });
  }
});

export default router;
