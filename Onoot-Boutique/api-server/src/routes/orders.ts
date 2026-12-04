import { Router, type IRouter } from "express";
import mongoose from "mongoose";
import { Order } from "../models/Order";
import { Product } from "../models/Product";
import { User } from "../models/User";
import { Cart } from "../models/Cart";
import { AdminNotification } from "../models/AdminNotification";
import {
  sendOrderConfirmation,
  sendOrderStatusUpdate,
  sendShippingCostUpdatedNotification,
  sendShopNewOrderNotification,
  sendShopOrderCancelledNotification,
  SHOP_EMAIL,
} from "../lib/email";
import {
  ListOrdersQueryParams,
  CreateOrderBody,
  GetOrderParams,
  UpdateOrderStatusParams,
  UpdateOrderStatusBody,
} from "@workspace/api-zod";
import { requireAuth, getAuthContext, type AuthContext } from "../middlewares/auth";
import { notifyAdminsNewOrder } from "../lib/pushNotifications";

const router: IRouter = Router();

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function getShippingFeeForCity(cityStr?: string): number {
  if (!cityStr) return 1500;
  const lower = cityStr.toLowerCase();
  if (lower.includes("bassam")) return 3000;
  if (lower.includes("cocody")) return 1000;
  if (lower.includes("bingerville") && (lower.includes("eloign") || lower.includes("intérieur") || lower.includes("interieur"))) return 2000;
  if (lower.includes("bingerville")) return 1500;
  if (lower.includes("anyama") || lower.includes("gonzague") || lower.includes("songon")) return 2000;
  if (lower.includes("intérieur") || lower.includes("interieur") || lower.includes("gare") || lower.includes("expedition") || lower.includes("expédition")) return 2500;
  if (
    lower.includes("koumassi") ||
    lower.includes("marcory") ||
    lower.includes("treichville") ||
    lower.includes("yopougon") ||
    lower.includes("abobo") ||
    lower.includes("port-bouet") ||
    lower.includes("port bouet") ||
    lower.includes("plateau") ||
    lower.includes("adjame") ||
    lower.includes("adjamé") ||
    lower.includes("attecoube") ||
    lower.includes("attécoubé")
  ) {
    return 1500;
  }
  return 1500;
}

const DEFAULT_PRODUCT_IMAGES: Record<string, string> = {
  "haut-parleur bluetooth portable bass": "/images/speaker.png",
  "écouteurs bluetooth pro anc": "/images/earbuds.png",
  "ecouteurs bluetooth pro anc": "/images/earbuds.png",
  "smartwatch pro s8": "/images/smartwatch.png",
  "batterie externe 20000mah ultra": "/images/powerbank.png",
  "chargeur rapide 65w gan": "/images/charger.png",
  "coque protection premium armor": "/images/case.png",
};

function resolveItemImage(item: any): string | null {
  if (item.productImage) return item.productImage;
  const name = (item.productName || item.name || "").toLowerCase().trim();
  for (const [key, url] of Object.entries(DEFAULT_PRODUCT_IMAGES)) {
    if (name.includes(key) || key.includes(name)) return url;
  }
  if (name.includes("smartwatch") || name.includes("montre")) return "/images/smartwatch.png";
  if (name.includes("écouteur") || name.includes("ecouteur") || name.includes("earbuds")) return "/images/earbuds.png";
  if (name.includes("haut-parleur") || name.includes("speaker") || name.includes("enceinte")) return "/images/speaker.png";
  if (name.includes("batterie") || name.includes("powerbank")) return "/images/powerbank.png";
  if (name.includes("chargeur") || name.includes("charger")) return "/images/charger.png";
  if (name.includes("coque") || name.includes("case")) return "/images/case.png";
  return null;
}

function formatOrder(order: any) {
  const shippingCost = typeof order.shippingCost === "number" ? order.shippingCost : (order.shippingCost ?? 0);
  const itemsTotal = typeof order.itemsTotal === "number" && order.itemsTotal > 0 ? order.itemsTotal : (order.totalAmount - shippingCost);

  const formattedItems = (order.items || []).map((it: any) => {
    const rawIt = typeof it.toObject === 'function' ? it.toObject() : { ...it };
    const productName = rawIt.productName || rawIt.name || 'Article Onoot';
    const productImage = rawIt.productImage || rawIt.image || resolveItemImage(rawIt);
    return {
      ...rawIt,
      name: productName,
      productName,
      image: productImage,
      productImage,
    };
  });

  const orderNum = order.orderNumber || (order._id ? order._id.toString().slice(-6).toUpperCase() : 'CMD');
  const mappedStatus =
    order.orderStatus === 'delivered' ? 'Livrée' :
    order.orderStatus === 'shipped' ? 'En cours de livraison' :
    order.orderStatus === 'confirmed' ? 'Confirmée' :
    order.orderStatus === 'cancelled' ? 'Annulée' : 'En attente';

  return {
    id: order._id?.toString() || order.id,
    _id: order._id?.toString() || order.id,
    orderNumber: orderNum,
    userId: order.userId ?? null,
    customerName: order.shippingAddress?.fullName || 'Client Onoot',
    customerEmail: order.customerEmail ?? null,
    customerPhone: order.shippingAddress?.phone || null,
    deliveryAddress: order.shippingAddress?.address || null,
    city: order.shippingAddress?.city || null,
    items: formattedItems,
    totalAmount: order.totalAmount,
    shippingCost,
    shippingFee: shippingCost,
    itemsTotal,
    paymentMethod: order.paymentMethod,
    orderStatus: order.orderStatus,
    status: mappedStatus,
    cancelReason: order.cancelReason ?? null,
    estimatedDeliveryDate: order.estimatedDeliveryDate ?? null,
    shippingAddress: order.shippingAddress,
    notes: order.notes ?? null,
    createdAt: order.createdAt instanceof Date ? order.createdAt.toISOString() : (order.createdAt || new Date().toISOString()),
    updatedAt: order.updatedAt instanceof Date ? order.updatedAt.toISOString() : (order.updatedAt || new Date().toISOString()),
  };
}

router.get("/orders", requireAuth, async (req, res): Promise<void> => {
  const params = ListOrdersQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const auth = (req as any).auth as AuthContext;
  const { userId, status, page = 1, limit = 50 } = params.data;
  const skip = (page - 1) * limit;

  const filter: any = {};
  if (status) filter.orderStatus = status;

  if (auth.isAdmin) {
    const email = (req.query.email as string)?.trim();
    const phone = (req.query.phone as string)?.trim();
    if (userId || email || phone) {
      const orConditions: any[] = [];
      if (userId) {
        orConditions.push({ userId });
        if (mongoose.Types.ObjectId.isValid(userId)) {
          orConditions.push({ userId: new mongoose.Types.ObjectId(userId) });
        }
      }
      if (email) {
        orConditions.push({ customerEmail: { $regex: new RegExp(`^${escapeRegex(email)}$`, 'i') } });
      }
      if (phone) {
        orConditions.push({ "shippingAddress.phone": phone });
      }
      filter.$or = orConditions;
    }
  } else {
    // Anti-IDOR: Regular users can ONLY read their own orders
    const orConditions: any[] = [];
    if (auth.userId) {
      orConditions.push({ userId: auth.userId });
      if (mongoose.Types.ObjectId.isValid(auth.userId)) {
        orConditions.push({ userId: new mongoose.Types.ObjectId(auth.userId) });
      }
      const dbUser = await User.findById(auth.userId).select("email phone").lean();
      if (dbUser?.email) {
        orConditions.push({ customerEmail: { $regex: new RegExp(`^${escapeRegex(dbUser.email)}$`, 'i') } });
      }
    }
    if (orConditions.length === 0) {
      res.json({ orders: [], total: 0, page, limit });
      return;
    }
    filter.$or = orConditions;
  }

  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);

  res.json({ orders: orders.map(formatOrder), total, page, limit });
});

router.post("/orders", async (req, res): Promise<void> => {
  // Normalize mobile flat payload if present
  if (!req.body.shippingAddress && (req.body.customerName || req.body.deliveryAddress)) {
    req.body.shippingAddress = {
      fullName: req.body.customerName?.trim() || "Client Onoot",
      phone: req.body.customerPhone?.trim() || "0700000000",
      address: req.body.deliveryAddress?.trim() || "Abidjan",
      city: req.body.city?.trim() || "Cocody",
      country: req.body.country?.trim() || "Côte d'Ivoire",
    };
  }

  // Normalize mobile items payload if present (name -> productName, image -> productImage)
  if (Array.isArray(req.body.items)) {
    req.body.items = req.body.items.map((it: any) => ({
      productId: String(it.productId || it.id || "example-product"),
      quantity: Math.max(1, Number(it.quantity) || 1),
      price: Number(it.price) || 0,
      productName: (it.productName || it.name || "Article Onoot").trim(),
      productImage: it.productImage || it.image || null,
      name: (it.productName || it.name || "Article Onoot").trim(),
      color: it.color || null,
    }));
  }

  const parsed = CreateOrderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const shipping = parsed.data.shippingAddress;
  if (
    !shipping?.fullName?.trim() ||
    !shipping?.phone?.trim() ||
    !shipping?.address?.trim() ||
    !shipping?.city?.trim() ||
    !shipping?.country?.trim()
  ) {
    res.status(400).json({ error: "Tous les champs de l'adresse de livraison sont obligatoires." });
    return;
  }

  const auth = await getAuthContext(req);
  const effectiveUserId = auth && !auth.isAdmin && auth.userId ? auth.userId : parsed.data.userId;

  if (!effectiveUserId) {
    res.status(401).json({ error: "Vous devez être obligatoirement inscrit et connecté pour passer une commande." });
    return;
  }

  // ─── Anti-Fraud / Anti-Arnaque: Recalculate price and verify stock server-side ───
  const verifiedItems: any[] = [];
  let calculatedTotal = 0;

  for (const item of parsed.data.items) {
    if (!item.quantity || item.quantity <= 0) {
      res.status(400).json({ error: "Quantité invalide pour un des articles de la commande." });
      return;
    }

    let unitPrice = item.price;
    let productName = (item as any).productName || (item as any).name || "Article";
    let productImage = (item as any).productImage || (item as any).image || null;

    if (mongoose.Types.ObjectId.isValid(item.productId)) {
      const dbProduct = await Product.findById(item.productId).exec();
      if (!dbProduct) {
        res.status(400).json({ error: `Le produit "${productName}" n'est plus disponible.` });
        return;
      }

      // Check stock
      if (typeof dbProduct.stock === "number" && dbProduct.stock < item.quantity) {
        res.status(400).json({
          error: `Stock insuffisant pour "${dbProduct.name}". Quantité en stock : ${dbProduct.stock}`,
        });
        return;
      }

      // Recalculate official price (with discount if applicable)
      if (
        typeof dbProduct.discountPrice === "number" &&
        dbProduct.discountPrice > 0 &&
        dbProduct.discountPrice < dbProduct.price
      ) {
        unitPrice = dbProduct.discountPrice;
      } else {
        unitPrice = dbProduct.price;
      }
      productName = dbProduct.name;
      if (!productImage && dbProduct.images && dbProduct.images.length > 0) {
        productImage = dbProduct.images[0];
      }
    } else {
      // Demo / example product validation
      if (unitPrice <= 0) {
        res.status(400).json({ error: "Prix d'article invalide." });
        return;
      }
    }

    calculatedTotal += unitPrice * item.quantity;
    verifiedItems.push({
      productId: item.productId,
      quantity: item.quantity,
      price: unitPrice,
      productName,
      productImage,
    });
  }

  const itemsTotal = calculatedTotal;

  // Single fixed shipping fee per order, ALWAYS calculated server-side (anti-tampering)
  const rawShippingCost = (req.body as any).shippingCost;
  const shippingCost = auth?.isAdmin && typeof rawShippingCost === "number" && rawShippingCost >= 0
    ? rawShippingCost
    : getShippingFeeForCity(shipping.city);

  const totalAmount = itemsTotal + shippingCost;

  // Determine customer email
  let customerEmail = (req.body as any).customerEmail || null;
  if (!customerEmail && effectiveUserId) {
    const user = await User.findById(effectiveUserId).exec();
    if (user?.email) customerEmail = user.email;
  }

  const order = new Order({
    userId: effectiveUserId ?? null,
    sessionId: parsed.data.sessionId ?? null,
    customerEmail,
    items: verifiedItems,
    itemsTotal,
    shippingCost,
    totalAmount,
    paymentMethod: parsed.data.paymentMethod,
    orderStatus: "pending",
    shippingAddress: parsed.data.shippingAddress,
    notes: parsed.data.notes ?? null,
  });
  await order.save();

  // Create admin notification
  try {
    const notif = new AdminNotification({
      type: "order",
      title: "Nouvelle commande reçue",
      desc: `#${order._id.toString().slice(-6)} — ${parsed.data.shippingAddress.fullName} — Colis: ${itemsTotal.toLocaleString('fr-FR')} FCFA + Livr: ${shippingCost.toLocaleString('fr-FR')} FCFA = Total: ${totalAmount.toLocaleString('fr-FR')} FCFA`,
    });
    await notif.save();
  } catch (err) {
    console.error("Failed to create admin notification for order", err);
  }

  // Send Order Confirmation Email to customer (if email provided)
  if (customerEmail) {
    sendOrderConfirmation(order, customerEmail).catch((err) =>
      console.error("Failed to send order confirmation email:", err)
    );
  }

  // Always send new order notification email to the shop pro email (onootboutique@gmail.com)
  sendShopNewOrderNotification(order, SHOP_EMAIL).catch((err) =>
    console.error("Failed to send shop new order notification email:", err)
  );

  // Instant Push Notification to Admin mobile devices (#3)
  notifyAdminsNewOrder(order).catch((err) =>
    console.error("Failed to send admin push notification for order:", err)
  );

  // Update product stock and salesCount
  for (const item of verifiedItems) {
    if (typeof item.productId === 'string' && item.productId.startsWith('example-')) continue;
    if (!mongoose.Types.ObjectId.isValid(item.productId)) continue;

    await Product.updateOne({ _id: item.productId }, { $inc: { salesCount: item.quantity, stock: -item.quantity } });
  }

  // Empty the cart
  if (parsed.data.sessionId) {
    try {
      await Cart.updateOne({ sessionId: parsed.data.sessionId }, { $set: { items: [] } });
    } catch {
      // ignore
    }
  }

  res.status(201).json(formatOrder(order));
});

router.get("/orders/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetOrderParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const order = await Order.findById(params.data.id);
  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }

  const auth = (req as any).auth as AuthContext;
  if (!auth.isAdmin && String(order.userId) !== String(auth.userId)) {
    res.status(403).json({ error: "Accès refusé à cette commande." });
    return;
  }

  res.json(formatOrder(order));
});

router.patch("/orders/:id", requireAuth, async (req, res): Promise<void> => {
  const params = UpdateOrderStatusParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateOrderStatusBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const auth = (req as any).auth as AuthContext;
  const existingOrder = await Order.findById(params.data.id);
  if (!existingOrder) {
    res.status(404).json({ error: "Order not found" });
    return;
  }

  // Anti-IDOR & Anti-Tampering: Non-admins can ONLY cancel their own order
  if (!auth.isAdmin) {
    if (String(existingOrder.userId) !== String(auth.userId)) {
      res.status(403).json({ error: "Vous ne pouvez modifier que vos propres commandes." });
      return;
    }
    if (parsed.data.orderStatus && parsed.data.orderStatus !== "cancelled") {
      res.status(403).json({ error: "Seul un administrateur peut modifier ce statut." });
      return;
    }
  }

  const estimatedDeliveryDate = auth.isAdmin ? ((req.body as any).estimatedDeliveryDate || undefined) : undefined;
  const cancelReason = (req.body as any).cancelReason || (req.body as any).reason || undefined;
  const newShippingCost = auth.isAdmin && typeof (req.body as any).shippingCost === "number" ? (req.body as any).shippingCost : undefined;

  const updateData: any = {};
  if (parsed.data.orderStatus) {
    updateData.orderStatus = parsed.data.orderStatus;
  }
  if (estimatedDeliveryDate) {
    updateData.estimatedDeliveryDate = estimatedDeliveryDate;
  }
  if (cancelReason) {
    updateData.cancelReason = cancelReason;
  }
  if (newShippingCost !== undefined && newShippingCost >= 0) {
    updateData.shippingCost = newShippingCost;
    const currentOrder = await Order.findById(params.data.id);
    if (currentOrder) {
      const itemsTotal = typeof currentOrder.itemsTotal === "number" && currentOrder.itemsTotal > 0
        ? currentOrder.itemsTotal
        : (currentOrder.totalAmount - (currentOrder.shippingCost || 0));
      updateData.itemsTotal = itemsTotal;
      updateData.totalAmount = itemsTotal + newShippingCost;
    }
  }

  const order = await Order.findByIdAndUpdate(
    params.data.id,
    updateData,
    { new: true }
  );
  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }

  // Determine customer email to notify
  let targetEmail = order.customerEmail;
  if (!targetEmail && order.userId) {
    const user = await User.findById(order.userId).exec();
    if (user?.email) targetEmail = user.email;
  }

  // 1. Notify customer of status change ONLY if orderStatus was explicitly provided and valid
  if (targetEmail && parsed.data.orderStatus) {
    sendOrderStatusUpdate(order, targetEmail, parsed.data.orderStatus, estimatedDeliveryDate || order.estimatedDeliveryDate).catch((err) =>
      console.error("Failed to send order status update email to customer:", err)
    );
  }

  // 2. Notify shop pro email (onootboutique@gmail.com) ONLY when order is CANCELLED (with reason)
  if (parsed.data.orderStatus === 'cancelled') {
    sendShopOrderCancelledNotification(order, cancelReason, SHOP_EMAIL).catch((err) =>
      console.error("Failed to send order cancelled notification email to shop:", err)
    );

    // Create admin notification in dashboard
    try {
      const notif = new AdminNotification({
        type: "order",
        title: "Commande annulée par le client",
        desc: `#${order._id.toString().slice(-6)} — ${order.shippingAddress?.fullName || 'Client'} — Motif : ${cancelReason || 'Non précisé'}`,
      });
      await notif.save();
    } catch (err) {
      console.error("Failed to create admin notification for cancelled order", err);
    }
  }

  res.json(formatOrder(order));
});

router.delete("/orders/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetOrderParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const existingOrder = await Order.findById(params.data.id);
  if (!existingOrder) {
    res.status(404).json({ error: "Order not found" });
    return;
  }

  const auth = (req as any).auth as AuthContext;
  if (!auth.isAdmin && String(existingOrder.userId) !== String(auth.userId)) {
    res.status(403).json({ error: "Vous ne pouvez supprimer que vos propres commandes." });
    return;
  }

  await Order.findByIdAndDelete(params.data.id);
  res.json({ success: true });
});

export default router;
