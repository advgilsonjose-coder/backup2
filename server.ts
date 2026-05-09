/**
 * Produção: defina APP_ALLOWED_ORIGINS=https://seu-dominio.com,http://localhost:3000
 * para validar success/cancel/return URLs do Stripe (checkout e portal).
 */
import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import Stripe from 'stripe';

// Initialize Firebase Admin
let adminAuth: any;
let adminDb: any;

try {
  if (getApps().length === 0) {
    initializeApp();
  }
  adminAuth = getAuth();
  adminDb = getFirestore();
} catch (error) {
  console.warn("Firebase Admin initialization failed. Make sure GOOGLE_APPLICATION_CREDENTIALS is set.", error);
}

// Lazy Stripe initialization
let stripe: Stripe;
const getStripe = () => {
  if (!stripe) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) {
      throw new Error("STRIPE_SECRET_KEY environment variable is required");
    }
    stripe = new Stripe(key, { apiVersion: '2025-02-11' as any });
  }
  return stripe;
};

/** Validates Firebase ID token; sends HTTP response on failure and returns null. */
async function verifyBearerUid(req: import('express').Request, res: import('express').Response): Promise<string | null> {
  if (!adminAuth || !adminDb) {
    res.status(503).json({ error: "Firebase Admin is not initialized." });
    return null;
  }
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Missing Authorization: Bearer <token>." });
    return null;
  }
  const token = header.slice(7);
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    return decoded.uid;
  } catch {
    res.status(401).json({ error: "Invalid or expired token." });
    return null;
  }
}

async function requireMasterAdmin(uid: string, res: import('express').Response): Promise<boolean> {
  const snap = await adminDb.collection("users").doc(uid).get();
  const role = snap.data()?.role;
  if (role !== "MASTER_ADMIN") {
    res.status(403).json({ error: "Forbidden: master admin only." });
    return false;
  }
  return true;
}

/** Stripe redirect URLs — set APP_ALLOWED_ORIGINS=https://app.com,http://localhost:3000 in production. */
function isAllowedRedirectUrl(urlStr: unknown, req: import('express').Request): boolean {
  if (typeof urlStr !== "string" || urlStr.length > 2048) return false;
  let parsed: URL;
  try {
    parsed = new URL(urlStr);
  } catch {
    return false;
  }
  if (!/^https?:$/i.test(parsed.protocol)) return false;

  const allowed = (process.env.APP_ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  if (allowed.length > 0) {
    return allowed.some((a) => {
      try {
        const base = new URL(a.includes("://") ? a : `https://${a}`);
        return base.origin === parsed.origin;
      } catch {
        return false;
      }
    });
  }

  const reqOrigin = req.get("origin");
  if (reqOrigin && urlStr.startsWith(reqOrigin)) return true;
  const host = parsed.hostname;
  return host === "localhost" || host === "127.0.0.1" || host.endsWith(".localhost");
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Stripe webhook needs raw body
  app.post("/api/webhook", express.raw({ type: 'application/json' }), async (req, res) => {
    const sig = req.headers['stripe-signature'];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    let event;

    try {
      if (!sig || !webhookSecret) {
        throw new Error("Missing signature or webhook secret");
      }
      event = getStripe().webhooks.constructEvent(req.body, sig, webhookSecret);
    } catch (err: any) {
      console.error(`Webhook Error: ${err.message}`);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    try {
      const db = adminDb;
      if (!db) {
        console.error(JSON.stringify({ level: "error", msg: "stripe_webhook_no_firestore" }));
        return res.status(503).json({ error: "Database unavailable" });
      }

      const processedRef = db.collection("stripe_webhook_events").doc(event.id);
      const processedSnap = await processedRef.get();
      if (processedSnap.exists) {
        console.log(
          JSON.stringify({
            level: "info",
            msg: "stripe_webhook_duplicate_skipped",
            eventId: event.id,
            type: event.type,
          })
        );
        return res.json({ received: true, duplicate: true });
      }

      switch (event.type) {
        case 'checkout.session.completed': {
          const session = event.data.object as Stripe.Checkout.Session;
          const { companyId, planId } = session.metadata || {};
          
          if (companyId) {
            await db.collection('companies').doc(companyId).update({
              status: 'ACTIVE',
              planId,
              stripeCustomerId: session.customer,
              updatedAt: FieldValue.serverTimestamp()
            });

            // Store subscription details
            if (session.subscription) {
              const subscription = await getStripe().subscriptions.retrieve(session.subscription as string);
              await db.collection('subscriptions').doc(companyId).set({
                companyId,
                stripeSubscriptionId: subscription.id,
                stripeCustomerId: session.customer,
                status: subscription.status,
                currentPeriodEnd: new Date(subscription.current_period_end * 1000).toISOString(),
                cancelAtPeriodEnd: subscription.cancel_at_period_end,
                planId,
                updatedAt: FieldValue.serverTimestamp()
              });
            }
          }
          break;
        }
        case 'customer.subscription.updated':
        case 'customer.subscription.deleted': {
          const subscription = event.data.object as Stripe.Subscription;
          const companySnap = await db.collection('companies').where('stripeCustomerId', '==', subscription.customer).limit(1).get();
          
          if (!companySnap.empty) {
            const companyDoc = companySnap.docs[0];
            const companyId = companyDoc.id;

            await db.collection('subscriptions').doc(companyId).set({
              companyId,
              stripeSubscriptionId: subscription.id,
              stripeCustomerId: subscription.customer,
              status: subscription.status,
              currentPeriodEnd: new Date(subscription.current_period_end * 1000).toISOString(),
              cancelAtPeriodEnd: subscription.cancel_at_period_end,
              updatedAt: FieldValue.serverTimestamp()
            }, { merge: true });

            if (subscription.status === 'canceled' || subscription.status === 'unpaid') {
              await db.collection('companies').doc(companyId).update({
                status: 'BLOCKED',
                updatedAt: FieldValue.serverTimestamp()
              });
            }
          }
          break;
        }
        case 'invoice.payment_succeeded': {
          const invoice = event.data.object as Stripe.Invoice;
          const companySnap = await db.collection('companies').where('stripeCustomerId', '==', invoice.customer).limit(1).get();
          
          if (!companySnap.empty) {
            const companyId = companySnap.docs[0].id;
            const invRef = db.collection("invoices").doc(invoice.id);
            const invSnap = await invRef.get();
            if (!invSnap.exists) {
              await invRef.set({
                companyId,
                stripeInvoiceId: invoice.id,
                amount: invoice.amount_paid / 100,
                currency: invoice.currency,
                status: 'paid',
                invoiceUrl: invoice.hosted_invoice_url,
                createdAt: FieldValue.serverTimestamp(),
              });
            }
          }
          break;
        }
      }

      await processedRef.set({
        type: event.type,
        livemode: event.livemode,
        processedAt: FieldValue.serverTimestamp(),
      });

      console.log(
        JSON.stringify({
          level: "info",
          msg: "stripe_webhook_processed",
          eventId: event.id,
          type: event.type,
        })
      );
      res.json({ received: true });
    } catch (error: any) {
      console.error(`Webhook processing error: ${error.message}`);
      res.status(500).json({ error: "Webhook processing failed" });
    }
  });

  app.use(express.json());

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  app.post("/api/create-checkout-session", async (req, res) => {
    try {
      const uid = await verifyBearerUid(req, res);
      if (!uid) return;

      const { planId, companyId, companyEmail, successUrl, cancelUrl } = req.body;
      if (!planId || !companyId || typeof successUrl !== "string" || typeof cancelUrl !== "string") {
        return res.status(400).json({ error: "planId, companyId, successUrl e cancelUrl são obrigatórios." });
      }

      const userSnap = await adminDb.collection("users").doc(uid).get();
      if (!userSnap.exists) {
        return res.status(403).json({ error: "User profile not found." });
      }
      const userData = userSnap.data()!;
      if (userData.companyId !== companyId) {
        return res.status(403).json({ error: "Cannot checkout for another company." });
      }
      const billingRoles = ["COMPANY_OWNER", "EMPLOYEE"];
      if (!billingRoles.includes(userData.role)) {
        return res.status(403).json({ error: "Insufficient permission for billing." });
      }

      // Get plan details from DB or use standard ones
      // For this demo, let's assume we have stripe price IDs mapped to our plans
      const stripePriceMap: Record<string, string> = {
        'BASIC': process.env.STRIPE_PRICE_BASIC || '',
        'PRO': process.env.STRIPE_PRICE_PRO || '',
        'ENTERPRISE': process.env.STRIPE_PRICE_ENTERPRISE || ''
      };

      const priceId = stripePriceMap[planId];
      if (!priceId) {
        return res.status(400).json({ error: "Invalid plan or missing Stripe Price ID" });
      }

      const companySnap = await adminDb.collection("companies").doc(companyId).get();
      const companyRow = companySnap.data() || {};
      const billingEmail =
        (companyRow.ownerEmail ||
          companyRow.contact?.email ||
          userData.email ||
          companyEmail) as string | undefined;
      if (!billingEmail) {
        return res.status(400).json({ error: "No billing email for this company." });
      }

      if (!isAllowedRedirectUrl(successUrl, req) || !isAllowedRedirectUrl(cancelUrl, req)) {
        return res.status(400).json({
          error: "URLs de redirecionamento inválidas. Configure APP_ALLOWED_ORIGINS no servidor.",
        });
      }

      const session = await getStripe().checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: [{ price: priceId, quantity: 1 }],
        mode: 'subscription',
        customer_email: billingEmail,
        success_url: successUrl,
        cancel_url: cancelUrl,
        metadata: {
          companyId,
          planId
        }
      });

      res.json({ sessionId: session.id, url: session.url });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/create-portal-session", async (req, res) => {
    try {
      const uid = await verifyBearerUid(req, res);
      if (!uid) return;

      const { customerId, returnUrl } = req.body;
      if (!customerId || !returnUrl) {
        return res.status(400).json({ error: "customerId and returnUrl are required." });
      }

      const userSnap = await adminDb.collection("users").doc(uid).get();
      const companyId = userSnap.data()?.companyId;
      if (!companyId) {
        return res.status(403).json({ error: "Forbidden." });
      }

      const companySnap = await adminDb.collection("companies").doc(companyId).get();
      const expectedCustomer = companySnap.data()?.stripeCustomerId;
      if (!expectedCustomer || expectedCustomer !== customerId) {
        return res.status(403).json({ error: "Billing customer does not match your company." });
      }

      if (!isAllowedRedirectUrl(returnUrl, req)) {
        return res.status(400).json({
          error: "URL de retorno inválida. Configure APP_ALLOWED_ORIGINS no servidor.",
        });
      }

      const session = await getStripe().billingPortal.sessions.create({
        customer: customerId,
        return_url: returnUrl,
      });
      res.json({ url: session.url });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // User Management API (Admin only)
  app.post("/api/admin/users", async (req, res) => {
    if (!adminAuth) {
      return res.status(500).json({ error: "Firebase Admin is not initialized. Please configure credentials." });
    }
    try {
      const uid = await verifyBearerUid(req, res);
      if (!uid) return;
      if (!(await requireMasterAdmin(uid, res))) return;

      const { email, password, displayName, role, companyId } = req.body;
      if (!email || typeof email !== "string" || !password || typeof password !== "string") {
        return res.status(400).json({ error: "email and password are required." });
      }
      if (password.length < 6) {
        return res.status(400).json({ error: "Password must be at least 6 characters." });
      }

      const userRecord = await adminAuth.createUser({
        email,
        password,
        displayName,
      });

      res.json({ uid: userRecord.uid });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.delete("/api/admin/users/:uid", async (req, res) => {
    if (!adminAuth) {
      return res.status(500).json({ error: "Firebase Admin is not initialized. Please configure credentials." });
    }
    try {
      const uid = await verifyBearerUid(req, res);
      if (!uid) return;
      if (!(await requireMasterAdmin(uid, res))) return;

      if (req.params.uid === uid) {
        return res.status(400).json({ error: "You cannot delete your own account through this endpoint." });
      }

      await adminAuth.deleteUser(req.params.uid);
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
