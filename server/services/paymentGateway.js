// ============================================================
// MODULE 3 / FEATURE 5: payment gateway adapter.
//
// One small interface, four providers:
//   createCheckout({ payment })  -> { provider, reference, checkoutUrl, status, autoConfirm }
//   verifyPayment(reference)     -> { status: "succeeded" | "pending" | "failed", reference }
//
// The "mock" provider is fully offline: it approves immediately and reports autoConfirm,
// which is what the milestone approval flow uses when no gateway credentials are set up.
// The SSLCommerz / Stripe / bKash adapters call the real APIs and are only selected when
// their credentials exist in .env; without credentials they fail loudly (503) instead of
// pretending a charge happened.
// ============================================================
const axios = require("axios");

const { DEFAULT_GATEWAY, GATEWAY_PROVIDERS } = require("../constants/payments");
const HttpError = require("../utils/httpError");

const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";
const API_URL = process.env.PUBLIC_API_URL || `http://localhost:${process.env.PORT || 5000}/api`;

// Credentials per provider. Missing credentials simply disable that provider.
const credentials = {
  sslcommerz: {
    storeId: process.env.SSLCOMMERZ_STORE_ID || "",
    storePassword: process.env.SSLCOMMERZ_STORE_PASSWORD || "",
    sandbox: process.env.SSLCOMMERZ_SANDBOX !== "false",
  },
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || "",
  },
  bkash: {
    appKey: process.env.BKASH_APP_KEY || "",
    appSecret: process.env.BKASH_APP_SECRET || "",
    username: process.env.BKASH_USERNAME || "",
    password: process.env.BKASH_PASSWORD || "",
    sandbox: process.env.BKASH_SANDBOX !== "false",
  },
};

const isConfigured = (provider) => {
  if (provider === "mock") return true;
  if (provider === "sslcommerz") return Boolean(credentials.sslcommerz.storeId && credentials.sslcommerz.storePassword);
  if (provider === "stripe") return Boolean(credentials.stripe.secretKey);
  if (provider === "bkash") {
    const { appKey, appSecret, username, password } = credentials.bkash;
    return Boolean(appKey && appSecret && username && password);
  }

  return false;
};

// The provider the platform will use: the configured one, otherwise "mock".
const activeProvider = () => (isConfigured(DEFAULT_GATEWAY) ? DEFAULT_GATEWAY : "mock");

const assertKnownProvider = (provider) => {
  if (!GATEWAY_PROVIDERS.includes(provider)) {
    throw new HttpError(400, `Unknown payment gateway "${provider}".`);
  }
};

// ------------------------------------------------------------------
// mock provider — deterministic, offline, no credentials needed
// ------------------------------------------------------------------
const mockReference = (payment) => `SIM-${String(payment._id).slice(-8).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;

const mockGateway = {
  async createCheckout({ payment }) {
    return {
      provider: "mock",
      reference: mockReference(payment),
      checkoutUrl: `${CLIENT_URL}/wallet?simulatedPayment=${payment._id}`,
      status: "succeeded",
      autoConfirm: true,
    };
  },

  async verifyPayment(reference) {
    return { status: "succeeded", reference, provider: "mock" };
  },
};

// ------------------------------------------------------------------
// SSLCommerz (Bangladesh) — hosted checkout session, then a validation call
// ------------------------------------------------------------------
const sslcommerzGateway = {
  async createCheckout({ payment }) {
    const { storeId, storePassword, sandbox } = credentials.sslcommerz;
    const base = sandbox ? "https://sandbox.sslcommerz.com" : "https://securepay.sslcommerz.com";
    const transactionId = `GC${String(payment._id).slice(-10)}${Date.now().toString().slice(-6)}`;

    const body = new URLSearchParams({
      store_id: storeId,
      store_passwd: storePassword,
      total_amount: String(payment.amount),
      currency: payment.currency || "BDT",
      tran_id: transactionId,
      success_url: `${API_URL}/payments/gateway/callback?provider=sslcommerz&paymentId=${payment._id}`,
      fail_url: `${API_URL}/payments/gateway/callback?provider=sslcommerz&paymentId=${payment._id}&result=failed`,
      cancel_url: `${API_URL}/payments/gateway/callback?provider=sslcommerz&paymentId=${payment._id}&result=cancelled`,
      cus_name: "GigCampus",
      cus_email: "payments@gigcampus.local",
      cus_add1: "Dhaka",
      cus_city: "Dhaka",
      cus_country: "Bangladesh",
      cus_phone: "01000000000",
      shipping_method: "NO",
      product_name: "GigCampus milestone payment",
      product_category: "service",
      product_profile: "general",
    });

    const { data } = await axios.post(`${base}/gwprocess/v4/api.php`, body.toString(), {
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      timeout: 15000,
    });

    if (data?.status !== "SUCCESS" || !data?.GatewayPageURL) {
      throw new HttpError(502, data?.failedreason || "SSLCommerz rejected the checkout session.");
    }

    return {
      provider: "sslcommerz",
      reference: transactionId,
      checkoutUrl: data.GatewayPageURL,
      status: "pending",
      autoConfirm: false,
    };
  },

  async verifyPayment(reference) {
    const { storeId, storePassword, sandbox } = credentials.sslcommerz;
    const base = sandbox ? "https://sandbox.sslcommerz.com" : "https://securepay.sslcommerz.com";
    const { data } = await axios.get(`${base}/validator/api/validationserverAPI.php`, {
      params: { val_id: reference, store_id: storeId, store_passwd: storePassword, format: "json" },
      timeout: 15000,
    });

    const status = data?.status === "VALID" || data?.status === "VALIDATED" ? "succeeded" : "pending";

    return { status, reference, provider: "sslcommerz" };
  },
};

// ------------------------------------------------------------------
// Stripe — Checkout Session, then a session lookup
// ------------------------------------------------------------------
const stripeGateway = {
  async createCheckout({ payment }) {
    const { secretKey } = credentials.stripe;
    // Stripe amounts are in the smallest currency unit (poisha for BDT).
    const body = new URLSearchParams({
      mode: "payment",
      success_url: `${API_URL}/payments/gateway/callback?provider=stripe&paymentId=${payment._id}&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${CLIENT_URL}/wallet?paymentCancelled=${payment._id}`,
      "line_items[0][quantity]": "1",
      "line_items[0][price_data][currency]": String(payment.currency || "BDT").toLowerCase(),
      "line_items[0][price_data][unit_amount]": String(Math.round(Number(payment.amount) * 100)),
      "line_items[0][price_data][product_data][name]": "GigCampus milestone payment",
      "metadata[paymentId]": String(payment._id),
    });

    const { data } = await axios.post("https://api.stripe.com/v1/checkout/sessions", body.toString(), {
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      timeout: 15000,
    });

    return {
      provider: "stripe",
      reference: data.id,
      checkoutUrl: data.url,
      status: "pending",
      autoConfirm: false,
    };
  },

  async verifyPayment(reference) {
    const { secretKey } = credentials.stripe;
    const { data } = await axios.get(`https://api.stripe.com/v1/checkout/sessions/${reference}`, {
      headers: { Authorization: `Bearer ${secretKey}` },
      timeout: 15000,
    });

    return {
      status: data.payment_status === "paid" ? "succeeded" : "pending",
      reference,
      provider: "stripe",
    };
  },
};

// ------------------------------------------------------------------
// bKash — token grant, create payment, execute payment
// ------------------------------------------------------------------
const bkashGateway = {
  async token() {
    const { appKey, appSecret, username, password, sandbox } = credentials.bkash;
    const base = sandbox ? "https://tokenized.sandbox.bka.sh/v1.2.0-beta" : "https://tokenized.pay.bka.sh/v1.2.0-beta";
    const { data } = await axios.post(
      `${base}/tokenized/checkout/token/grant`,
      { app_key: appKey, app_secret: appSecret },
      {
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          username,
          password,
        },
        timeout: 15000,
      }
    );

    if (!data?.id_token) throw new HttpError(502, "bKash did not return an access token.");

    return { token: data.id_token, base };
  },

  async createCheckout({ payment }) {
    const { token, base } = await this.token();
    const { data } = await axios.post(
      `${base}/tokenized/checkout/create`,
      {
        mode: "0011",
        payerReference: String(payment.studentId).slice(-11),
        callbackURL: `${API_URL}/payments/gateway/callback?provider=bkash&paymentId=${payment._id}`,
        amount: String(payment.amount),
        currency: payment.currency || "BDT",
        intent: "sale",
        merchantInvoiceNumber: `GC-${String(payment._id).slice(-12)}`,
      },
      {
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: token,
          "X-APP-Key": credentials.bkash.appKey,
        },
        timeout: 15000,
      }
    );

    if (!data?.paymentID) throw new HttpError(502, data?.statusMessage || "bKash rejected the payment request.");

    return {
      provider: "bkash",
      reference: data.paymentID,
      checkoutUrl: data.bkashURL,
      status: "pending",
      autoConfirm: false,
    };
  },

  async verifyPayment(reference) {
    const { token, base } = await this.token();
    const { data } = await axios.post(
      `${base}/tokenized/checkout/execute`,
      { paymentID: reference },
      {
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: token,
          "X-APP-Key": credentials.bkash.appKey,
        },
        timeout: 15000,
      }
    );

    return {
      status: data?.transactionStatus === "Completed" ? "succeeded" : "pending",
      reference,
      provider: "bkash",
      raw: data,
    };
  },
};

const providers = {
  mock: mockGateway,
  sslcommerz: sslcommerzGateway,
  stripe: stripeGateway,
  bkash: bkashGateway,
};

// Resolves a provider object, refusing providers whose credentials are missing.
const getGateway = (provider = activeProvider()) => {
  assertKnownProvider(provider);

  if (!isConfigured(provider)) {
    throw new HttpError(503, `${provider} is not configured on this server. Add its credentials to .env or set PAYMENT_GATEWAY=mock.`);
  }

  return providers[provider];
};

// Creates a checkout for a payment through the active gateway.
const createCheckout = async ({ payment, provider = activeProvider() }) => {
  const gateway = getGateway(provider);

  return gateway.createCheckout({ payment });
};

// Asks the gateway whether a payment actually went through.
const verifyPayment = async (reference, provider = activeProvider()) => {
  const gateway = getGateway(provider);

  return gateway.verifyPayment(reference);
};

module.exports = {
  activeProvider,
  isConfigured,
  createCheckout,
  verifyPayment,
  // Exported for tests.
  providers,
  mockGateway,
};
