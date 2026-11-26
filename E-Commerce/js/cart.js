/**
 * Module: js/cart.js
 * Package: RelienceDigitals.Cart
 * Demonstrates:
 *  - Encapsulation via private fields (#items) and controlled public API
 *  - Object composition (ShoppingCart contains CartItem objects holding Smartphone objects)
 *  - LocalStorage JSON serialization & hydration
 *  - Static promo configuration vs Dynamic runtime cart state
 */

(function (global) {
  "use strict";

  const CatalogRef = global.RelienceCatalog || (typeof require === "function" ? require("./product.js") : {});
  const ProductClass = CatalogRef.Product;

  class CartItem {
    constructor(product, quantity = 1) {
      this.product = product;
      this.quantity = Math.max(1, Number(quantity) || 1);
    }

    getUnitBasePrice() {
      return this.product.price;
    }

    getUnitDiscount() {
      // Polymorphic dispatch: calls the specific Smartphone subclass discount
      return this.product.calculateExtraDiscount();
    }

    getUnitFinalPrice() {
      return this.product.getFinalPrice();
    }

    getLineSubtotal() {
      return this.getUnitBasePrice() * this.quantity;
    }

    getLineDiscount() {
      return this.getUnitDiscount() * this.quantity;
    }

    getLineTotal() {
      return this.getUnitFinalPrice() * this.quantity;
    }

    toSerializable() {
      return {
        productId: this.product.id,
        name: this.product.name,
        brand: this.product.brand,
        className: this.product.constructor.name,
        unitPrice: this.product.price,
        unitDiscount: this.getUnitDiscount(),
        unitFinalPrice: this.getUnitFinalPrice(),
        quantity: this.quantity,
        lineTotal: this.getLineTotal()
      };
    }
  }

  class ShoppingCart {
    // --- STATIC PART ---
    static STORAGE_KEY = "relience_digitals_cart_v1";
    static PROMO_CODES = {
      RELIENCE10: { type: "percent", value: 0.10, label: "10% Digital Fest Offer", maxCap: 5000 },
      STUDENT500: { type: "flat", value: 500, label: "₹500 Student Bonus", maxCap: 500 }
    };

    // --- DYNAMIC PRIVATE STATE ---
    #items = new Map();
    #promoCode = null;

    constructor(catalogProducts = []) {
      this.catalogMap = new Map(catalogProducts.map((p) => [p.id, p]));
      this.loadFromStorage();
    }

    setCatalog(catalogProducts = []) {
      this.catalogMap = new Map(catalogProducts.map((p) => [p.id, p]));
      this.loadFromStorage();
    }

    addItem(product, quantity = 1) {
      if (!product) throw new Error("Cannot add empty product to cart.");
      const existing = this.#items.get(product.id);
      const nextQty = (existing ? existing.quantity : 0) + quantity;

      if (!product.isInStock(nextQty)) {
        throw new Error(`Only ${product.stock} unit(s) of ${product.name} available in stock.`);
      }

      if (existing) {
        existing.quantity = nextQty;
      } else {
        this.#items.set(product.id, new CartItem(product, quantity));
      }
      this.saveToStorage();
      return this.getItems();
    }

    updateQuantity(productId, delta) {
      const item = this.#items.get(productId);
      if (!item) return this.getItems();

      const nextQty = item.quantity + delta;
      if (nextQty <= 0) {
        this.#items.delete(productId);
      } else if (item.product.isInStock(nextQty)) {
        item.quantity = nextQty;
      } else {
        throw new Error(`Maximum available stock (${item.product.stock}) reached for ${item.product.name}.`);
      }

      this.saveToStorage();
      return this.getItems();
    }

    removeItem(productId) {
      this.#items.delete(productId);
      this.saveToStorage();
      return this.getItems();
    }

    clear() {
      this.#items.clear();
      this.#promoCode = null;
      this.saveToStorage();
    }

    applyPromoCode(rawCode) {
      const code = String(rawCode || "").trim().toUpperCase();
      if (!code) {
        this.#promoCode = null;
        this.saveToStorage();
        return { valid: true, message: "Promo code cleared." };
      }
      const rule = ShoppingCart.PROMO_CODES[code];
      if (!rule) {
        return { valid: false, message: "Invalid promo code. Try RELIENCE10 or STUDENT500." };
      }
      this.#promoCode = code;
      this.saveToStorage();
      return { valid: true, code, message: `Applied: ${rule.label}` };
    }

    getPromoCode() {
      return this.#promoCode;
    }

    getItems() {
      return Array.from(this.#items.values());
    }

    getTotalCount() {
      let count = 0;
      for (const item of this.#items.values()) {
        count += item.quantity;
      }
      return count;
    }

    getSummary() {
      let baseSubtotal = 0;
      let tierDiscount = 0;

      for (const item of this.#items.values()) {
        baseSubtotal += item.getLineSubtotal();
        tierDiscount += item.getLineDiscount();
      }

      const afterTier = Math.max(0, baseSubtotal - tierDiscount);

      let promoDiscount = 0;
      if (this.#promoCode && ShoppingCart.PROMO_CODES[this.#promoCode] && afterTier > 0) {
        const rule = ShoppingCart.PROMO_CODES[this.#promoCode];
        if (rule.type === "percent") {
          promoDiscount = Math.min(rule.maxCap, Math.round(afterTier * rule.value));
        } else {
          promoDiscount = Math.min(afterTier, rule.value);
        }
      }

      const taxableAmount = Math.max(0, afterTier - promoDiscount);
      const gstRate = ProductClass ? ProductClass.GST_RATE : 0.18;
      // Note: Display prices in India are GST-inclusive breakdown (18% extracted or added clearly).
      // Here we show transparent 18% GST added on discounted net value for clear academic billing breakdown:
      const gstAmount = Math.round(taxableAmount * gstRate);
      const grandTotal = taxableAmount + gstAmount;

      return {
        itemCount: this.getTotalCount(),
        baseSubtotal,
        tierDiscount,
        promoCode: this.#promoCode,
        promoDiscount,
        taxableAmount,
        gstRate,
        gstAmount,
        grandTotal
      };
    }

    saveToStorage() {
      if (typeof localStorage === "undefined" || typeof localStorage.setItem !== "function") return;
      const payload = {
        promoCode: this.#promoCode,
        items: this.getItems().map((item) => ({
          productId: item.product.id,
          quantity: item.quantity
        }))
      };
      localStorage.setItem(ShoppingCart.STORAGE_KEY, JSON.stringify(payload));
    }

    loadFromStorage() {
      if (typeof localStorage === "undefined" || typeof localStorage.getItem !== "function" || this.catalogMap.size === 0) return;
      try {
        const raw = localStorage.getItem(ShoppingCart.STORAGE_KEY);
        if (!raw) return;
        const parsed = JSON.parse(raw);
        this.#items.clear();
        this.#promoCode = parsed.promoCode && ShoppingCart.PROMO_CODES[parsed.promoCode] ? parsed.promoCode : null;

        for (const entry of parsed.items || []) {
          const product = this.catalogMap.get(entry.productId);
          if (product && product.isInStock(entry.quantity)) {
            this.#items.set(product.id, new CartItem(product, entry.quantity));
          }
        }
      } catch (_err) {
        this.#items.clear();
      }
    }
  }

  const exportsObj = { CartItem, ShoppingCart };
  global.RelienceCart = exportsObj;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exportsObj;
  }
})(typeof window !== "undefined" ? window : globalThis);
