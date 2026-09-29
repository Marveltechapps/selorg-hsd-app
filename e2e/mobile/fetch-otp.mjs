/**
 * Read live HHD OTP and order truth from MongoDB (selorg-service .env).
 * OTP is stored plaintext in hhd_otps for non-production delivery.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SERVICE_ROOT = path.resolve(__dirname, "../../../selorg-service Ai");
const requireFromService = createRequire(path.join(SERVICE_ROOT, "package.json"));

function loadEnv() {
  const envPath = path.join(SERVICE_ROOT, ".env");
  if (!fs.existsSync(envPath)) throw new Error(`Missing ${envPath}`);
  const text = fs.readFileSync(envPath, "utf8");
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (!process.env[m[1]]) process.env[m[1]] = v;
  }
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function withDb(work) {
  loadEnv();
  const mongoose = requireFromService("mongoose");
  await mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 12000,
    connectTimeoutMS: 12000,
  });
  try {
    return await work(mongoose.connection.db);
  } finally {
    await mongoose.disconnect().catch(() => undefined);
  }
}

export async function fetchHhdOtp(phone, { attempts = 5 } = {}) {
  const digits = String(phone).replace(/\D/g, "").slice(-10);
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      if (i > 0) await sleep(700 * i);
      return await withDb(async (db) => {
        const doc = await db.collection("hhd_otps").findOne(
          { $or: [{ identifier: digits }, { mobile: digits }], isUsed: false },
          { sort: { updatedAt: -1, createdAt: -1 } },
        );
        if (!doc?.otp) throw new Error(`No unused OTP for ${digits}`);
        return {
          otp: String(doc.otp),
          expiresAt: doc.expiresAt ? new Date(doc.expiresAt).toISOString() : null,
          attemptCount: doc.attemptCount ?? 0,
        };
      });
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error(`OTP fetch failed for ${digits}`);
}

/** Live customer order + HHD lines used to validate scans. */
export async function fetchOrderTruth(orderId) {
  return withDb(async (db) => {
    const customer = await db.collection("customer_orders").findOne(
      { orderNumber: orderId },
      {
        projection: {
          orderNumber: 1,
          status: 1,
          bagCode: 1,
          offerHubKey: 1,
          dispatchBay: 1,
          riderStage: 1,
        },
      },
    );
    const hhd = await db.collection("hhd_orders").findOne(
      { orderId },
      {
        projection: {
          orderId: 1,
          status: 1,
          userId: 1,
          hubKey: 1,
          bagId: 1,
          rackLocation: 1,
          riderName: 1,
          itemCount: 1,
          lineCount: 1,
        },
      },
    );
    const items = await db
      .collection("hhd_items")
      .find({ orderId })
      .project({
        itemCode: 1,
        name: 1,
        quantity: 1,
        scannedQuantity: 1,
        status: 1,
        crate: 1,
        location: 1,
        bin: 1,
      })
      .sort({ createdAt: 1 })
      .toArray();
    return {
      customer: customer
        ? {
            orderNumber: customer.orderNumber,
            status: customer.status,
            bagCode: customer.bagCode || null,
            offerHubKey: customer.offerHubKey || null,
            dispatchBay: customer.dispatchBay || null,
            riderStage: customer.riderStage || null,
          }
        : null,
      hhd: hhd
        ? {
            orderId: hhd.orderId,
            status: hhd.status,
            userId: hhd.userId ? String(hhd.userId) : null,
            hubKey: hhd.hubKey || null,
            bagId: hhd.bagId || null,
            rackLocation: hhd.rackLocation || null,
            riderName: hhd.riderName || null,
          }
        : null,
      items: items.map((it) => ({
        itemCode: it.itemCode || "",
        name: it.name || "",
        quantity: Number(it.quantity ?? 0),
        scannedQuantity: Number(it.scannedQuantity ?? 0),
        status: it.status || "",
        bin: it.bin || it.location || "",
      })),
    };
  });
}
