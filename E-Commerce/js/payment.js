/**
 * Module: js/payment.js
 * Package: RelienceDigitals.Payment
 * Demonstrates:
 *  - Inheritance & Method Overriding across Payment Methods
 *  - Polymorphism: PaymentGateway processes any PaymentMethod subclass uniformly
 *  - Static Factory Pattern: PaymentGateway.createMethod(type, details)
 */

(function (global) {
  "use strict";

  class PaymentMethod {
    static PROVIDER = "Relience SecurePay v2.4";

    constructor(methodName, details = {}) {
      if (new.target === PaymentMethod) {
        throw new Error("PaymentMethod is an abstract class. Instantiate a concrete subclass.");
      }
      this.methodName = methodName;
      this.details = details;
    }

    // Polymorphic interface methods
    validate() {
      throw new Error("validate() must be implemented by subclass.");
    }

    getProcessingFee(_amount) {
      return 0;
    }

    getMaskedReference() {
      return "N/A";
    }

    processPayment(amount) {
      const validation = this.validate();
      if (!validation.valid) {
        throw new Error(validation.message);
      }
      const fee = this.getProcessingFee(amount);
      return {
        success: true,
        method: this.methodName,
        className: this.constructor.name,
        provider: PaymentMethod.PROVIDER,
        reference: this.getMaskedReference(),
        fee,
        chargedAmount: amount + fee,
        status: "CAPTURED",
        authorizedAt: new Date().toISOString()
      };
    }
  }

  class UPIPayment extends PaymentMethod {
    constructor(details) {
      super("UPI Instant Pay", details);
    }

    validate() {
      const upiId = String(this.details.upiId || "").trim();
      const valid = /^[a-zA-Z0-9.\-_]{2,}@[a-zA-Z]{2,}$/.test(upiId);
      return valid
        ? { valid: true }
        : { valid: false, message: "Enter a valid UPI ID (example: shiv@okaxis or 9876543210@ybl)." };
    }

    getProcessingFee(_amount) {
      return 0; // Zero gateway fee for UPI
    }

    getMaskedReference() {
      return String(this.details.upiId || "").trim();
    }
  }

  class CardPayment extends PaymentMethod {
    constructor(details) {
      super("Credit / Debit Card", details);
    }

    validate() {
      const digits = String(this.details.cardNumber || "").replace(/\s+/g, "");
      const expiry = String(this.details.expiry || "").trim();
      const cvv = String(this.details.cvv || "").trim();

      if (!/^\d{16}$/.test(digits)) {
        return { valid: false, message: "Card number must be 16 digits." };
      }
      if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) {
        return { valid: false, message: "Expiry must be in MM/YY format." };
      }
      if (!/^\d{3,4}$/.test(cvv)) {
        return { valid: false, message: "CVV must be 3 or 4 digits." };
      }
      return { valid: true };
    }

    getProcessingFee(amount) {
      // Polymorphic fee: 1.5% card processing fee capped at Rs. 1,500
      return Math.min(1500, Math.round(amount * 0.015));
    }

    getMaskedReference() {
      const digits = String(this.details.cardNumber || "").replace(/\s+/g, "");
      return `XXXX-XXXX-XXXX-${digits.slice(-4) || "0000"}`;
    }
  }

  class NetBankingPayment extends PaymentMethod {
    constructor(details) {
      super("Net Banking (IMPS)", details);
    }

    validate() {
      const bank = String(this.details.bankName || "").trim();
      return bank
        ? { valid: true }
        : { valid: false, message: "Please select a bank for Net Banking." };
    }

    getProcessingFee(_amount) {
      return 15; // Flat Rs. 15 gateway fee
    }

    getMaskedReference() {
      return `${this.details.bankName} • IMPS`;
    }
  }

  class CODPayment extends PaymentMethod {
    constructor(details) {
      super("Cash on Delivery", details);
    }

    validate() {
      const pin = String(this.details.pincode || "").trim();
      return /^\d{6}$/.test(pin)
        ? { valid: true }
        : { valid: false, message: "Enter a valid 6-digit delivery PIN code for COD." };
    }

    getProcessingFee(_amount) {
      return 49; // Doorstep handling charge
    }

    getMaskedReference() {
      return `PIN ${this.details.pincode} (Pay on Delivery)`;
    }

    // Polymorphic override of full processPayment status
    processPayment(amount) {
      const result = super.processPayment(amount);
      result.status = "PENDING_COLLECTION";
      return result;
    }
  }

  class PaymentGateway {
    static createMethod(type, details) {
      switch (type) {
        case "upi":
          return new UPIPayment(details);
        case "card":
          return new CardPayment(details);
        case "netbanking":
          return new NetBankingPayment(details);
        case "cod":
          return new CODPayment(details);
        default:
          throw new Error(`Unsupported payment type: ${type}`);
      }
    }
  }

  const exportsObj = {
    PaymentMethod,
    UPIPayment,
    CardPayment,
    NetBankingPayment,
    CODPayment,
    PaymentGateway
  };

  global.ReliencePayment = exportsObj;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exportsObj;
  }
})(typeof window !== "undefined" ? window : globalThis);
