import { Router, type IRouter } from "express";
import { RegisterUserBody, LoginUserBody } from "@workspace/api-zod";
import bcrypt from "bcryptjs";
import { User } from "../models/User";
import { Admin } from "../models/Admin";
import { Order } from "../models/Order";
import { AdminNotification } from "../models/AdminNotification";
import crypto from "crypto";
import https from "https";
import {
  sendLoginNotification,
  sendShopNewUserRegisteredNotification,
  sendPasswordResetEmail,
  sendShopPasswordResetNotification,
  sendShopPasswordResetRequestNotification,
  getBoutiqueUrl,
  SHOP_EMAIL,
} from "../lib/email";

const router: IRouter = Router();

function getGoogleConfig(req?: any) {
  const clientId = process.env.GOOGLE_CLIENT_ID || "";
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET || "";

  // Canonical backend URL for Google OAuth callback
  let apiBase = process.env.API_BASE_URL;
  if (!apiBase || apiBase.includes("localhost")) {
    if (process.env.NODE_ENV === "production" || process.env.RENDER) {
      apiBase = "https://onoot-boutique.onrender.com";
    } else if (req) {
      const proto = req.get("x-forwarded-proto") || req.protocol || "http";
      const host = req.get("x-forwarded-host") || req.get("host") || `localhost:${process.env.PORT || 5005}`;
      apiBase = `${proto}://${host}`;
    } else {
      apiBase = `http://localhost:${process.env.PORT || 5005}`;
    }
  }

  const redirectUri = `${apiBase.replace(/\/$/, "")}/api/auth/google/callback`;
  const boutiqueUrl =
    process.env.BOUTIQUE_URL ||
    (process.env.NODE_ENV === "production" || process.env.RENDER
      ? "https://onoot-boutique-seka.vercel.app"
      : "http://localhost:5182");

  return { clientId, clientSecret, apiBase, boutiqueUrl, redirectUri };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
async function hashPassword(password: string): Promise<string> {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

function formatUser(user: any, orderCount = 0) {
  const lastActiveDate = user.lastActive || user.lastLogin;
  const isOnline = lastActiveDate
    ? Date.now() - new Date(lastActiveDate).getTime() < 15 * 60 * 1000
    : false;

  return {
    id: user._id,
    _id: user._id,
    email: user.email,
    name: `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role,
    phone: user.phone ?? null,
    avatar: user.avatar ?? null,
    address: null,
    city: null,
    country: null,
    status: user.status ?? "actif",
    authProvider: user.authProvider ?? "local",
    googleId: user.googleId ?? null,
    joinDate: user.joinDate?.toISOString() || user.createdAt?.toISOString(),
    createdAt: user.createdAt?.toISOString() || user.joinDate?.toISOString(),
    lastLogin: user.lastLogin ? user.lastLogin.toISOString() : null,
    lastActive: user.lastActive ? user.lastActive.toISOString() : null,
    isOnline,
    orderCount,
  };
}

const TOKEN_SECRET = process.env.JWT_SECRET || "onoot_jwt_secret";

function signPayload(payload: string): string {
  return crypto
    .createHmac("sha256", TOKEN_SECRET)
    .update(payload)
    .digest("hex");
}

function generateToken(userId: string): string {
  const payload = JSON.stringify({
    userId,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  });
  const sig = signPayload(payload);
  return Buffer.from(payload).toString("base64") + "." + sig;
}

export function verifyToken(token: string): string | null {
  try {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [payloadB64, providedSig] = parts;
    if (!payloadB64 || !providedSig) return null;

    const payloadStr = Buffer.from(payloadB64, "base64").toString("utf8");
    const expectedSig = signPayload(payloadStr);

    const a = Buffer.from(providedSig, "utf8");
    const b = Buffer.from(expectedSig, "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }

    const payload = JSON.parse(payloadStr);
    if (!payload?.userId || typeof payload.exp !== "number" || payload.exp < Date.now()) {
      return null;
    }
    return String(payload.userId);
  } catch {
    return null;
  }
}

/** Simple GET helper over HTTPS */
function httpsGet(url: string): Promise<any> {
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          resolve(JSON.parse(data));
        } catch {
          reject(new Error("Invalid JSON response"));
        }
      });
    }).on("error", reject);
  });
}

/** POST helper over HTTPS */
function httpsPost(url: string, body: string, headers: Record<string, string>): Promise<any> {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const options = {
      hostname: urlObj.hostname,
      path: urlObj.pathname + urlObj.search,
      method: "POST",
      headers: { ...headers, "Content-Length": Buffer.byteLength(body) },
    };
    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try {
          resolve(JSON.parse(data));
        } catch {
          reject(new Error("Invalid JSON response"));
        }
      });
    });
    req.on("error", reject);
    req.write(body);
    req.end();
  });
}

// ─── Local Auth ───────────────────────────────────────────────────────────────
router.post("/auth/register", async (req, res): Promise<void> => {
  const parsed = RegisterUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { email, password, name, phone } = parsed.data;
  console.log("[REGISTER] données reçues, email:", email);

  // 1. Champ libre / vide interdit
  if (!name || typeof name !== "string" || name.trim() === "") {
    res.status(400).json({ error: "Le nom et prénom sont obligatoires et ne peuvent être vides." });
    return;
  }
  if (!email || typeof email !== "string" || email.trim() === "") {
    res.status(400).json({ error: "L'adresse email est obligatoire et ne peut être vide." });
    return;
  }
  if (!password || typeof password !== "string" || password.trim() === "") {
    res.status(400).json({ error: "Le mot de passe est obligatoire et ne peut être vide." });
    return;
  }

  // 2. Validation Email:
  // - Majuscules strictement interdites (ex: boutique@gmail.com)
  if (/[A-Z]/.test(email)) {
    res.status(400).json({
      error: "L'adresse email ne doit pas contenir de majuscules. Veuillez l'écrire entièrement en minuscules (ex: boutique@gmail.com).",
    });
    return;
  }
  // - Espaces strictement interdits dans l'email
  if (/\s/.test(email)) {
    res.status(400).json({
      error: "L'adresse email ne doit contenir aucun espace.",
    });
    return;
  }
  // - Format d'email standard
  const emailRegex = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
  if (!emailRegex.test(email)) {
    res.status(400).json({
      error: "Le format de l'adresse email est invalide.",
    });
    return;
  }

  // 3. Validation Nom & Prénom:
  // - Espace uniquement entre Nom et Prénom (pas d'espaces au début ou à la fin, pas de centrage)
  if (name.startsWith(" ") || name.endsWith(" ")) {
    res.status(400).json({
      error: "Le nom et prénom ne doivent pas comporter d'espaces au début ou à la fin (aucun texte centré par des espaces).",
    });
    return;
  }
  // - Pas d'espaces consécutifs multiples
  if (/\s{2,}/.test(name)) {
    res.status(400).json({
      error: "Un seul espace est autorisé pour séparer le nom et le prénom.",
    });
    return;
  }
  // - Au moins 2 mots (Nom ET Prénom)
  const nameParts = name.split(" ");
  if (nameParts.length < 2 || nameParts.some((part) => part.length < 2)) {
    res.status(400).json({
      error: "Veuillez renseigner votre nom et prénom complets séparés par un seul espace.",
    });
    return;
  }
  // - Uniquement lettres, accents et tirets
  const nameCharsRegex = /^[a-zA-ZÀ-ÿ]+(?:[-'][a-zA-ZÀ-ÿ]+)?(?:\s[a-zA-ZÀ-ÿ]+(?:[-'][a-zA-ZÀ-ÿ]+)?)+$/;
  if (!nameCharsRegex.test(name)) {
    res.status(400).json({
      error: "Le nom et prénom ne doivent contenir que des lettres, accents et tirets.",
    });
    return;
  }

  // 4. Validation Mot de passe:
  // - Aucun espace autorisé
  if (/\s/.test(password)) {
    res.status(400).json({
      error: "Le mot de passe ne doit contenir aucun espace.",
    });
    return;
  }
  // - Au moins 8 caractères pour sécurité renforcée
  if (password.length < 8) {
    res.status(400).json({
      error: "Le mot de passe doit contenir au moins 8 caractères pour assurer la sécurité de votre compte.",
    });
    return;
  }
  // - Au moins 1 lettre et 1 chiffre (les caractères spéciaux sont les bienvenus)
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    res.status(400).json({
      error: "Le mot de passe doit comporter au moins une lettre et un chiffre (les caractères spéciaux sont autorisés).",
    });
    return;
  }

  // 5. Validation Téléphone (si fourni)
  if (phone && phone.trim() !== "") {
    if (/[a-zA-Z]/.test(phone)) {
      res.status(400).json({
        error: "Le numéro de téléphone ne doit contenir que des chiffres et un éventuel indicatif (+).",
      });
      return;
    }
  }

  const existing = await User.findOne({ email }).exec();
  if (existing) {
    res.status(400).json({ error: "Un compte existe déjà avec cette adresse email." });
    return;
  }

  const passwordHash = await hashPassword(password);
  const [firstName = "", lastName = ""] = (name ?? "").split(" ");
  const now = new Date();
  const newUser = new User({
    email,
    firstName,
    lastName,
    phone,
    passwordHash,
    role: "client",
    authProvider: "local",
    joinDate: now,
    lastActive: now,
    loginCount: 0,
  });
  await newUser.save();

  const token = generateToken(newUser._id.toString());

  // 1. Send registration welcome notification email to the client
  sendLoginNotification(newUser.email, newUser.firstName || `${newUser.firstName ?? ''} ${newUser.lastName ?? ''}`.trim(), {
    provider: 'local',
    date: now,
  }).catch((err) => console.error("Email register notification error:", err));

  // 2. Alert the shop pro email (onootboutique@gmail.com) ONLY for natural/standard registration (without Google)
  sendShopNewUserRegisteredNotification(newUser, SHOP_EMAIL).catch((err) =>
    console.error("Shop new user registration email error:", err)
  );

  // 3. Create Admin Dashboard Notification
  try {
    const notif = new AdminNotification({
      type: "user",
      title: "Nouveau compte client inscrit",
      desc: `${newUser.firstName ?? ''} ${newUser.lastName ?? ''}`.trim() + ` (${newUser.email}) vient de créer un compte.`,
    });
    await notif.save();
  } catch (err) {
    console.error("Failed to create admin notification for new user:", err);
  }

  res.status(201).json({ user: formatUser(newUser, 0), token });
});

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginUserBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { email, password } = parsed.data;
  const user = await User.findOne({ email }).exec();
  if (!user) {
    res.status(401).json({ error: "Identifiants invalides" });
    return;
  }

  // Google-only accounts don't have a password
  if ((user as any).authProvider === "google" && !(user as any).passwordHash) {
    res.status(401).json({ error: "Ce compte utilise la connexion Google. Utilisez le bouton Google." });
    return;
  }

  const isMatch = await bcrypt.compare(password as string, (user as any).passwordHash as string);
  if (!isMatch) {
    res.status(401).json({ error: "Identifiants invalides" });
    return;
  }

  const now = new Date();
  user.lastLogin = now;
  user.lastActive = now;
  (user as any).loginCount = ((user as any).loginCount || 0) + 1;
  await user.save();

  const token = generateToken(user._id.toString());
  
  // Send login notification email asynchronously
  sendLoginNotification(user.email, user.firstName || `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim(), {
    provider: 'local',
    date: now,
  }).catch((err) => console.error("Email login notification error:", err));

  res.json({ user: formatUser(user, 0), token });
});

router.post("/auth/logout", async (req, res): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    const userId = verifyToken(authHeader.slice(7));
    if (userId) {
      await User.findByIdAndUpdate(userId, { lastActive: new Date(0) }).exec();
    }
  }
  res.json({ success: true });
});

router.get("/auth/me", async (req, res): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  const token = authHeader.slice(7);
  const userId = verifyToken(token);
  if (!userId) {
    res.status(401).json({ error: "Invalid or expired token" });
    return;
  }
  const user = await User.findById(userId).exec();
  if (!user) {
    res.status(401).json({ error: "User not found" });
    return;
  }

  user.lastActive = new Date();
  await user.save();

  res.json(formatUser(user, 0));
});

// ─── Google OAuth2 ────────────────────────────────────────────────────────────

/** Step 1: Redirect to Google */
router.get("/auth/google", (req, res): void => {
  const { clientId, boutiqueUrl, redirectUri } = getGoogleConfig(req);

  if (!clientId) {
    res.status(503).json({
      error: "Google OAuth non configuré. Ajoutez GOOGLE_CLIENT_ID dans le .env",
    });
    return;
  }

  // Preserve originating frontend URL and source page if supplied
  const origin = (req.query.origin as string) || (req.query.returnUrl as string) || req.get("referer") || boutiqueUrl;
  const from = (req.query.from as string) || (origin.includes("register") ? "register" : "login");
  const stateData = JSON.stringify({ origin, from, redirectUri });
  const state = Buffer.from(stateData).toString("base64url");

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    access_type: "offline",
    prompt: "select_account",
    state,
  });

  res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
});

/** Step 2: Google callback */
router.get("/auth/google/callback", async (req, res): Promise<void> => {
  const { code, state, error: oauthError, error_description } = req.query as Record<string, string>;
  const config = getGoogleConfig(req);

  let returnOrigin = config.boutiqueUrl;
  let fromPage = "login";
  let step1RedirectUri = config.redirectUri;

  if (state) {
    try {
      const decoded = JSON.parse(Buffer.from(state, "base64url").toString());
      if (decoded?.origin && typeof decoded.origin === "string") {
        returnOrigin = decoded.origin.replace(/\/$/, "");
      }
      if (decoded?.from === "register") {
        fromPage = "register";
      }
      if (decoded?.redirectUri) {
        step1RedirectUri = decoded.redirectUri;
      }
    } catch (e) {
      console.warn("[GOOGLE AUTH] Failed to parse state:", e);
    }
  }

  const targetPath = fromPage === "register" ? "/auth/register" : "/auth/login";

  function buildAuthRedirect(
    origin: string,
    params: Record<string, string>,
    defaultPath: string
  ): string {
    const isDeepLink =
      origin.startsWith("exp://") ||
      origin.startsWith("exps://") ||
      (!origin.startsWith("http://") && !origin.startsWith("https://"));
    const hasCallback = origin.includes("/auth/callback");

    let base = origin;
    if (!hasCallback && !isDeepLink) {
      base = `${origin}${defaultPath}`;
    }

    const sep = base.includes("?") ? "&" : "?";
    const search = new URLSearchParams(params).toString();
    return `${base}${sep}${search}`;
  }

  if (oauthError || !code) {
    console.warn("[GOOGLE AUTH] OAuth rejected by user or Google:", oauthError, error_description);
    res.redirect(buildAuthRedirect(returnOrigin, { error: "google_cancelled" }, targetPath));
    return;
  }

  try {
    // Exchange code for tokens using EXACT redirect_uri from step 1
    const tokenBody = new URLSearchParams({
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: step1RedirectUri,
      grant_type: "authorization_code",
    }).toString();

    console.log("[GOOGLE AUTH] Exchanging code with redirect_uri:", step1RedirectUri);

    const tokenResponse = await httpsPost(
      "https://oauth2.googleapis.com/token",
      tokenBody,
      { "Content-Type": "application/x-www-form-urlencoded" }
    );

    if (!tokenResponse.access_token) {
      console.error("[GOOGLE AUTH] Token exchange error response from Google:", JSON.stringify(tokenResponse));
      const reason = tokenResponse.error_description || tokenResponse.error || "no_access_token";
      res.redirect(buildAuthRedirect(returnOrigin, { error: "google_failed", reason }, targetPath));
      return;
    }

    // Get user info from Google
    const googleUser = await httpsGet(
      `https://www.googleapis.com/oauth2/v2/userinfo?access_token=${tokenResponse.access_token}`
    );

    const { id: googleId, email, name, picture, given_name, family_name } = googleUser;

    if (!email) {
      console.error("[GOOGLE AUTH] Userinfo missing email:", JSON.stringify(googleUser));
      res.redirect(buildAuthRedirect(returnOrigin, { error: "google_failed", reason: "email_manquant" }, targetPath));
      return;
    }

    const now = new Date();

    // Find or create user
    let user = await User.findOne({
      $or: [{ googleId }, { email }],
    }).exec();

    if (user) {
      // Update Google fields if logging in via Google for first time
      (user as any).googleId = googleId;
      (user as any).authProvider = "google";
      if (picture && !(user as any).avatar) (user as any).avatar = picture;
      user.lastLogin = now;
      user.lastActive = now;
      (user as any).loginCount = ((user as any).loginCount || 0) + 1;
      await user.save();
    } else {
      // Create new user
      user = new User({
        email,
        firstName: given_name || name?.split(" ")[0] || email.split("@")[0],
        lastName: family_name || name?.split(" ").slice(1).join(" ") || "",
        googleId,
        authProvider: "google",
        avatar: picture || undefined,
        role: "client",
        status: "actif",
        joinDate: now,
        lastLogin: now,
        lastActive: now,
        loginCount: 1,
      });
      await user.save();
    }

    const token = generateToken(user._id.toString());

    // Send login notification email asynchronously
    sendLoginNotification(user.email, user.firstName || `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim(), {
      provider: 'google',
      date: now,
    }).catch((err) => console.error("Email login notification error:", err));

    // Redirect to boutique or mobile deep-link with token
    res.redirect(buildAuthRedirect(returnOrigin, { token }, "/auth/callback"));
  } catch (err: any) {
    console.error("[GOOGLE AUTH] Exception:", err.message);
    res.redirect(buildAuthRedirect(returnOrigin, { error: "google_failed", reason: err.message || "erreur_serveur" }, targetPath));
  }
});

// ─── 7. Mot de passe oublié ──────────────────────────────────────────────────
router.post("/auth/forgot-password", async (req, res) => {
  try {
    const { email } = req.body;
    if (!email || typeof email !== "string") {
      res.status(400).json({ error: "L'adresse email est requise." });
      return;
    }

    const cleanEmail = email.toLowerCase().trim();
    const escapedEmail = cleanEmail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const emailRegex = new RegExp(`^${escapedEmail}$`, "i");

    // Check in User collection first, then Admin collection
    const user = await User.findOne({ email: emailRegex }).exec();
    const admin = !user ? await Admin.findOne({ email: emailRegex }).exec() : null;
    const account = user || admin;

    // 1. Condition : L'adresse email doit obligatoirement exister sur la boutique
    if (!account) {
      res.status(400).json({
        error: "Cette adresse email n'est pas reconnue sur la boutique. La réinitialisation est réservée aux clients ayant déjà un compte. Si vous êtes nouveau, veuillez vous inscrire.",
      });
      return;
    }

    // 2. Condition spécifique aux clients : Doit être un ancien membre s'étant connecté au moins une fois ou ayant déjà utilisé la boutique
    if (user) {
      const hasLoginHistory = Boolean(
        ((user as any).loginCount && (user as any).loginCount > 0) ||
        (user.lastLogin && user.joinDate && (user.lastLogin.getTime() - user.joinDate.getTime() > 1000)) ||
        user.authProvider === "google"
      );

      let hasOrders = false;
      if (!hasLoginHistory) {
        try {
          const orderCount = await Order.countDocuments({
            $or: [
              { customerEmail: emailRegex },
              { userId: user._id.toString() },
            ],
          }).exec();
          hasOrders = orderCount > 0;
        } catch (_) {}
      }

      const isEligible = hasLoginHistory || hasOrders;

      if (!isEligible) {
        res.status(400).json({
          error: "Ce compte n'enregistre aucune connexion préalable sur la boutique. La réinitialisation de mot de passe est réservée aux anciens membres s'étant déjà connectés au moins une fois.",
        });
        return;
      }
    }

    // Utilisateur éligible (ancien membre vérifié ou admin)
    const rawToken = crypto.randomBytes(32).toString("hex");
    const hashedToken = crypto.createHash("sha256").update(rawToken).digest("hex");

    (account as any).resetPasswordToken = hashedToken;
    (account as any).resetPasswordExpires = new Date(Date.now() + 3600000); // 1 heure
    await account.save();

    // Compute boutique URL based on request origin/referer if available, or fallback
    const originHeader = req.get("origin") || req.get("referer");
    let baseUrl = getBoutiqueUrl();
    if (originHeader) {
      try {
        const parsed = new URL(originHeader);
        baseUrl = `${parsed.protocol}//${parsed.host}`;
      } catch (_) {}
    }

    const resetLink = `${baseUrl}/auth/reset-password?token=${rawToken}&email=${encodeURIComponent(account.email)}`;
    const displayName = user
      ? (user.firstName || `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email)
      : (admin ? "Administrateur" : "Client");

    // 1. Send password reset email directly to the user (AWAIT to ensure delivery)
    try {
      await sendPasswordResetEmail(account.email, resetLink, displayName);
    } catch (sendErr) {
      console.error("[PASSWORD RESET] Failed to send email to user:", sendErr);
    }

    // 2. Alert the shop pro email (onootboutique@gmail.com)
    try {
      await sendShopPasswordResetRequestNotification(
        {
          email: account.email,
          firstName: user?.firstName || (admin ? "Administrateur" : ""),
          lastName: user?.lastName || "",
          phone: user?.phone || "",
        },
        SHOP_EMAIL
      );
    } catch (adminMailErr) {
      console.error("[PASSWORD RESET] Failed to notify shop email:", adminMailErr);
    }

    // 3. Create an in-app notification in Admin Dashboard space
    try {
      const notif = new AdminNotification({
        type: "user",
        title: "Demande de mot de passe oublié",
        desc: `Demande de réinitialisation de mot de passe reçue pour : ${displayName} (${account.email}). Un lien sécurisé a été transmis par email.`,
      });
      await notif.save();
    } catch (dbNotifErr) {
      console.error("[PASSWORD RESET] Failed to create admin notification:", dbNotifErr);
    }

    res.json({
      success: true,
      message: "Un lien de réinitialisation sécurisé valable 1 heure vous a été envoyé par email.",
    });
  } catch (err: any) {
    console.error("[FORGOT PASSWORD] Error:", err);
    res.status(500).json({ error: "Une erreur est survenue lors de la demande de réinitialisation." });
  }
});

// ─── 8. Réinitialisation de mot de passe ──────────────────────────────────────
router.post("/auth/reset-password", async (req, res) => {
  try {
    const { token, email, password } = req.body;

    if (!token || !email || !password) {
      res.status(400).json({ error: "Tous les champs sont requis." });
      return;
    }

    if (/\s/.test(password)) {
      res.status(400).json({ error: "Le mot de passe ne doit contenir aucun espace." });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: "Le mot de passe doit comporter au moins 8 caractères." });
      return;
    }
    if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
      res.status(400).json({ error: "Le mot de passe doit comporter au moins une lettre et un chiffre." });
      return;
    }

    const cleanEmail = email.toLowerCase().trim();
    const escapedEmail = cleanEmail.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const emailRegex = new RegExp(`^${escapedEmail}$`, "i");
    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    const user = await User.findOne({
      email: emailRegex,
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    }).exec();

    const admin = !user ? await Admin.findOne({
      email: emailRegex,
      resetPasswordToken: hashedToken,
      resetPasswordExpires: { $gt: new Date() },
    }).exec() : null;

    const account = user || admin;

    if (!account) {
      res.status(400).json({
        error: "Le lien de réinitialisation est invalide ou a expiré. Veuillez refaire une demande.",
      });
      return;
    }

    account.passwordHash = await hashPassword(password);
    (account as any).resetPasswordToken = undefined;
    (account as any).resetPasswordExpires = undefined;
    await account.save();

    const displayName = user
      ? (user.firstName || `${user.firstName ?? ""} ${user.lastName ?? ""}`.trim() || user.email)
      : (admin ? "Administrateur" : "Utilisateur");

    // 1. Notification par email professionnel pour la boutique (onootboutique@gmail.com)
    try {
      await sendShopPasswordResetNotification(
        {
          email: account.email,
          firstName: user?.firstName || (admin ? "Administrateur" : ""),
          lastName: user?.lastName || "",
          phone: user?.phone || "",
        },
        SHOP_EMAIL
      );
    } catch (err) {
      console.error("Shop password reset email error:", err);
    }

    // 2. Notification dans l'espace administration (Admin Dashboard)
    try {
      const notif = new AdminNotification({
        type: "user",
        title: "Mot de passe réinitialisé",
        desc: `${displayName} (${account.email}) a réinitialisé son mot de passe avec succès.`,
      });
      await notif.save();
    } catch (err) {
      console.error("Failed to create admin notification for password reset:", err);
    }

    res.json({
      success: true,
      message: "Votre mot de passe a été réinitialisé avec succès. Vous pouvez maintenant vous connecter.",
    });
  } catch (err: any) {
    console.error("[RESET PASSWORD] Error:", err);
    res.status(500).json({ error: "Une erreur est survenue lors de la réinitialisation du mot de passe." });
  }
});

export default router;
