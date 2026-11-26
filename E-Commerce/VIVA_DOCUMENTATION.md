# Relience Digitals — Viva Documentation (OOP, Static/Dynamic & E-Transaction)

**Project Name:** Relience Digitals (Mobile Selling E-Commerce Site)  
**Tech Stack:** HTML5, Tailwind CSS, Modular OOP JavaScript (ES6+), JSON, Web Storage (`localStorage`)  

---

## 1. Package & Module Structure

| Package / Module Path | Logical Package Name | Responsibility |
|---|---|---|
| `index.html` | `RelienceDigitals.View` | Main marketing & storefront webpage, Tailwind CSS UI, Cart Drawer, Checkout Modal, Viva Explorer & E-Transaction Ledger |
| `js/product.js` | `RelienceDigitals.Catalog` | `BaseEntity`, `Product`, `Smartphone`, `FlagshipPhone`, `CameraPhone`, `BudgetPhone` classes + JSON loader |
| `js/cart.js` | `RelienceDigitals.Cart` | `CartItem` & `ShoppingCart` classes with private `#items` encapsulation, GST & promo calculation, and `localStorage` sync |
| `js/payment.js` | `RelienceDigitals.Payment` | `PaymentMethod` abstract-style base class + `UPIPayment`, `CardPayment`, `NetBankingPayment`, `CODPayment`, and `PaymentGateway` factory |
| `js/transaction.js` | `RelienceDigitals.Transactions` | `ETransaction` & `TransactionManager` classes for generating unique IDs, persisting to `localStorage`, and exporting `.json` / `.txt` receipts |
| `js/app.js` | `RelienceDigitals.UIController` | `RelienceDigitalsApp` controller connecting all modules, filters, DOM events, checkout workflow, and live Polymorphism Runner |
| `data/products.json` | `RelienceDigitals.Data` | Structured JSON catalog of 8 smartphones (specs, MRP, price, stock, ratings, image path) |
| `data/sample_etransaction.json` | `RelienceDigitals.SampleLog` | Written E-Transaction JSON file example for Viva inspection |
| `assets/css/styles.css` | `RelienceDigitals.Assets` | Custom glassmorphism, hero gradient, animations, and print receipt styles |
| `assets/images/*.svg` | `RelienceDigitals.Assets` | 9 vector mobile illustrations (8 product images + `hero-showcase.svg`) |

---

## 2. Classes & Objects

### Classes Defined
1. **`BaseEntity`** (`js/product.js`) — Abstract-style root class enforcing `new.target !== BaseEntity`, providing `id` and `createdAt`.
2. **`Product`** (`js/product.js`) — Extends `BaseEntity`. Defines pricing, MRP savings, stock control, static store constants, and polymorphic hooks.
3. **`Smartphone`** (`js/product.js`) — Extends `Product`. Adds mobile hardware specs (`ram`, `storage`, `processor`, `camera`, `battery`, `display`, `color`, `highlights`).
4. **`FlagshipPhone`**, **`CameraPhone`**, **`BudgetPhone`** (`js/product.js`) — Specialized subclasses overriding discounts, warranty plans, and tier badges.
5. **`CartItem`** & **`ShoppingCart`** (`js/cart.js`) — Composition objects managing cart lines, promo codes, and 18% GST billing.
6. **`PaymentMethod`**, **`UPIPayment`**, **`CardPayment`**, **`NetBankingPayment`**, **`CODPayment`**, **`PaymentGateway`** (`js/payment.js`) — Payment abstraction, concrete implementations, and factory.
7. **`ETransaction`** & **`TransactionManager`** (`js/transaction.js`) — Digital receipt model and persistence/export manager.
8. **`RelienceDigitalsApp`** (`js/app.js`) — Application orchestrator object (`window.relienceApp`).

### Object Instantiation Example
When `loadCatalog()` reads `data/products.json`, `Product.createFromJSON(item)` instantiates concrete objects dynamically:
- `"MOB-101"` (`category: "flagship"`) → `new FlagshipPhone(data)`
- `"MOB-104"` (`category: "camera"`) → `new CameraPhone(data)`
- `"MOB-105"` (`category: "midrange"`) → `new Smartphone(data)`
- `"MOB-106"` (`category: "budget"`) → `new BudgetPhone(data)`

---

## 3. Inheritance Hierarchy

### A. Catalog Multi-Level & Hierarchical Inheritance (`js/product.js`)
```text
BaseEntity (abstract: id, createdAt)
 └── Product (price, mrp, stock, static GST_RATE = 0.18)
      └── Smartphone (ram, storage, processor, camera, battery, display)
           ├── FlagshipPhone  (3% VIP discount + Relience Care+)
           ├── CameraPhone    (₹2,500 Creator Bonus + Optical Plan)
           └── BudgetPhone    (₹1,000 Student Voucher + Doorstep Plan)
```

### B. Payment Inheritance (`js/payment.js`)
```text
PaymentMethod (abstract: validate(), getProcessingFee(), processPayment())
 ├── UPIPayment         (0% fee, UPI ID regex validation, status: CAPTURED)
 ├── CardPayment        (1.5% fee capped at ₹1,500, 16-digit + MM/YY + CVV validation)
 ├── NetBankingPayment  (₹15 flat IMPS fee, bank selection validation)
 └── CODPayment         (₹49 handling fee, overrides processPayment -> PENDING_COLLECTION)
```

---

## 4. Polymorphism (Method Overriding & Dynamic Dispatch)

1. **Product Discount & Warranty Polymorphism (`js/product.js`, `js/cart.js`):**
   - `ShoppingCart` calls `item.product.calculateExtraDiscount()` without checking `if/else` on product category.
   - `FlagshipPhone` computes `3%` of price, `CameraPhone` returns `₹2,500`, `BudgetPhone` returns `₹1,000`, and base `Smartphone` returns `₹500`.
   - Similarly, `getWarrantyDetails()` and `getTierBadge()` produce subclass-specific outputs at runtime.

2. **Payment Gateway Polymorphism (`js/payment.js`, `js/app.js`):**
   - `PaymentGateway.createMethod(type, details)` returns a `PaymentMethod` subclass instance.
   - `RelienceDigitalsApp` uniformly calls `paymentObj.processPayment(amount)`, which dynamically dispatches to the subclass's `validate()`, `getProcessingFee(amount)`, `getMaskedReference()`, and (for `CODPayment`) overridden `processPayment()`.

---

## 5. Static vs Dynamic Parts

| Aspect | Static Part (Fixed / Class-Level) | Dynamic Part (Runtime / Instance-Level) |
|---|---|---|
| **UI & Assets** | `index.html` structure, Tailwind layout, Hero copy, SVG product artwork | Filtered/sorted DOM cards, Cart badge count, Checkout modal panels, Toast alerts |
| **Product Class** | `Product.STORE_NAME`, `Product.GST_RATE` (`0.18`), `Product.formatCurrency()`, `Product.createFromJSON()` | `this.price`, `this.stock` (decremented via `reduceStock()`), `Product.totalProductsInstantiated` |
| **Cart Class** | `ShoppingCart.STORAGE_KEY`, `ShoppingCart.PROMO_CODES` | Private `#items` `Map`, active `#promoCode`, live GST & grand total calculation |
| **Payment & Txn** | `PaymentMethod.PROVIDER`, `ETransaction.PREFIX` (`"TXN-RD"`), `ETransaction.generateId()` | `transactionId`, `timestamp`, `customer`, `payment.chargedAmount`, `localStorage` ledger |

---

## 6. E-Transaction Lifecycle (Written to File & `localStorage`)

1. **Cart Finalization:** `ShoppingCart.getSummary()` computes `baseSubtotal`, `tierDiscount`, `promoDiscount`, `gstAmount` (18%), and `grandTotal`.
2. **Polymorphic Authorization:** `PaymentGateway.createMethod()` validates user inputs and calculates the gateway/COD fee via `processPayment()`.
3. **Inventory Mutation:** `product.reduceStock(qty)` updates dynamic stock counts in memory.
4. **Transaction Creation:** `TransactionManager.recordTransaction()` instantiates `new ETransaction(...)` with a unique ID (`TXN-RD-YYYYMMDD-XXXXXX`) and saves the JSON array to `localStorage` under `relience_digitals_transactions_v1`.
5. **File Output for Viva:**
   - Click **"Download Receipt (.TXT)"** on any receipt to save `<TXN-ID>_receipt.txt`.
   - Click **"Export E-Transactions (.JSON File)"** to save `relience_digitals_etransactions.json`.
   - A permanent reference file is also stored on disk at `data/sample_etransaction.json`.

---

## 7. Quick Viva Q&A

- **Q: Why use `BaseEntity` and `PaymentMethod` checks with `new.target`?**  
  A: JavaScript does not have an `abstract` keyword natively, so `if (new.target === BaseEntity)` enforces abstraction by preventing direct instantiation of base classes.
- **Q: How is encapsulation implemented in `js/cart.js`?**  
  A: `ShoppingCart` uses ES2022 private class fields (`#items`, `#promoCode`) so external code cannot corrupt cart state directly and must use `addItem()`, `updateQuantity()`, or `applyPromoCode()`.
- **Q: How does the site work both with a server and directly via `file://`?**  
  A: `loadCatalog()` in `js/product.js` fetches `data/products.json` first and seamlessly falls back to `FALLBACK_CATALOG_DATA` if the browser blocks `fetch()` on the `file://` protocol.
