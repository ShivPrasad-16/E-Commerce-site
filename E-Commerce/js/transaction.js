/**
 * Module: js/transaction.js
 * Package: RelienceDigitals.Transactions
 * Demonstrates:
 *  - E-Transaction lifecycle & immutable receipt record object
 *  - LocalStorage JSON persistence
 *  - File generation & export (.json & .txt receipt) for Viva demonstration
 */

(function (global) {
  "use strict";

  const CatalogRef = global.RelienceCatalog || (typeof require === "function" ? require("./product.js") : {});
  const ProductClass = CatalogRef.Product;

  function fmt(val) {
    return ProductClass ? ProductClass.formatCurrency(val) : `₹${Number(val || 0).toLocaleString("en-IN")}`;
  }

  class ETransaction {
    static PREFIX = "TXN-RD";
    static ORDER_PREFIX = "ORD-RD";

    static generateId(prefix = ETransaction.PREFIX) {
      const now = new Date();
      const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(
        now.getDate()
      ).padStart(2, "0")}`;
      const rand = Math.floor(100000 + Math.random() * 900000);
      return `${prefix}-${datePart}-${rand}`;
    }

    constructor(data) {
      this.transactionId = data.transactionId || ETransaction.generateId(ETransaction.PREFIX);
      this.orderId = data.orderId || ETransaction.generateId(ETransaction.ORDER_PREFIX);
      this.timestamp = data.timestamp || new Date().toISOString();
      this.customer = data.customer;
      this.items = data.items || [];
      this.payment = data.payment;
      this.pricing = data.pricing;
      this.status = data.status || (data.payment && data.payment.status) || "CAPTURED";
    }

    toReceiptText() {
      const lines = [
        "========================================================",
        "               RELIENCE DIGITALS - E-TRANSACTION        ",
        "========================================================",
        `Transaction ID : ${this.transactionId}`,
        `Order ID       : ${this.orderId}`,
        `Timestamp      : ${new Date(this.timestamp).toLocaleString("en-IN")}`,
        `Status         : ${this.status}`,
        "--------------------------------------------------------",
        `Customer       : ${this.customer.name}`,
        `Email / Phone  : ${this.customer.email} | ${this.customer.phone}`,
        `Delivery Addr  : ${this.customer.address}, PIN ${this.customer.pincode}`,
        "--------------------------------------------------------",
        "ITEMS PURCHASED:",
        ...this.items.map(
          (item, idx) =>
            ` ${idx + 1}. ${item.brand} ${item.name} x${item.quantity} -> ${fmt(item.lineTotal)}`
        ),
        "--------------------------------------------------------",
        `Base Subtotal       : ${fmt(this.pricing.baseSubtotal)}`,
        `Instant Offer Disc  : -${fmt(this.pricing.tierDiscount)}`,
        `Promo Discount      : -${fmt(this.pricing.promoDiscount)}${
          this.pricing.promoCode ? ` (${this.pricing.promoCode})` : ""
        }`,
        `GST (18%)           : +${fmt(this.pricing.gstAmount)}`,
        `Gateway / COD Fee   : +${fmt(this.payment.fee)}`,
        `TOTAL PAID          : ${fmt(this.payment.chargedAmount)}`,
        "--------------------------------------------------------",
        `Payment Method      : ${this.payment.method}`,
        `Payment Reference   : ${this.payment.reference}`,
        `Gateway Provider    : ${this.payment.provider}`,
        "========================================================",
        "  Thank you for shopping with Relience Digitals!        "
      ];
      return lines.join("\n");
    }

    toJSON() {
      return {
        transactionId: this.transactionId,
        orderId: this.orderId,
        timestamp: this.timestamp,
        customer: this.customer,
        items: this.items,
        payment: this.payment,
        pricing: this.pricing,
        status: this.status
      };
    }
  }

  class TransactionManager {
    static STORAGE_KEY = "relience_digitals_transactions_v1";

    constructor() {
      this.transactions = [];
      this.load();
    }

    load() {
      if (typeof localStorage === "undefined" || typeof localStorage.getItem !== "function") return;
      try {
        const raw = localStorage.getItem(TransactionManager.STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          this.transactions = parsed.map((item) => new ETransaction(item));
        }
      } catch (_err) {
        this.transactions = [];
      }
    }

    save() {
      if (typeof localStorage === "undefined" || typeof localStorage.setItem !== "function") return;
      localStorage.setItem(
        TransactionManager.STORAGE_KEY,
        JSON.stringify(this.transactions.map((t) => t.toJSON()))
      );
    }

    recordTransaction({ customer, cart, paymentResult }) {
      const summary = cart.getSummary();
      const items = cart.getItems().map((item) => item.toSerializable());

      const txn = new ETransaction({
        customer,
        items,
        payment: paymentResult,
        pricing: summary,
        status: paymentResult.status
      });

      this.transactions.unshift(txn);
      this.save();
      return txn;
    }

    getAll() {
      return this.transactions;
    }

    getById(transactionId) {
      return this.transactions.find((t) => t.transactionId === transactionId) || null;
    }

    getTotalRevenue() {
      return this.transactions.reduce((sum, t) => sum + Number(t.payment?.chargedAmount || 0), 0);
    }

    clearHistory() {
      this.transactions = [];
      this.save();
    }

    static triggerDownload(filename, content, mimeType) {
      if (typeof document === "undefined") return;
      const blob = new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    exportAllAsJSON() {
      const payload = {
        store: "Relience Digitals",
        exportedAt: new Date().toISOString(),
        totalTransactions: this.transactions.length,
        transactions: this.transactions.map((t) => t.toJSON())
      };
      TransactionManager.triggerDownload(
        "relience_digitals_etransactions.json",
        JSON.stringify(payload, null, 2),
        "application/json"
      );
    }

    exportReceiptAsText(transactionId) {
      const txn = this.getById(transactionId);
      if (!txn) return false;
      TransactionManager.triggerDownload(
        `${txn.transactionId}_receipt.txt`,
        txn.toReceiptText(),
        "text/plain"
      );
      return true;
    }
  }

  const exportsObj = { ETransaction, TransactionManager };
  global.RelienceTransactions = exportsObj;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exportsObj;
  }
})(typeof window !== "undefined" ? window : globalThis);
