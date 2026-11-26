/**
 * Module: js/app.js
 * Package: RelienceDigitals.UIController
 * Main application controller connecting Catalog, Cart, Payment, and Transaction modules.
 */

(function (global) {
  "use strict";

  const { Product, loadCatalog } = global.RelienceCatalog;
  const { ShoppingCart } = global.RelienceCart;
  const { PaymentGateway } = global.ReliencePayment;
  const { ETransaction, TransactionManager } = global.RelienceTransactions;

  class RelienceDigitalsApp {
    constructor() {
      this.products = [];
      this.catalogSource = "";
      this.cart = new ShoppingCart([]);
      this.txnManager = new TransactionManager();
      this.filters = {
        search: "",
        category: "all",
        brand: "all",
        sort: "featured"
      };
      this.selectedPaymentType = "upi";
      this.activeReceiptId = null;
    }

    async init() {
      const catalog = await loadCatalog();
      this.products = catalog.products;
      this.catalogSource = catalog.source;
      this.cart.setCatalog(this.products);

      this.seedInitialOrderIfFirstVisit();
      this.bindEvents();
      this.populateBrandFilter();
      this.renderAll();
    }

    seedInitialOrderIfFirstVisit() {
      const flagKey = "relience_digitals_seeded_v2";
      if (typeof localStorage === "undefined" || typeof localStorage.getItem !== "function") return;
      if (!localStorage.getItem(flagKey) && this.txnManager.getAll().length === 0 && this.products.length > 0) {
        const samplePhone = this.products[0];
        const samplePricing = {
          itemCount: 1,
          baseSubtotal: samplePhone.price,
          tierDiscount: samplePhone.calculateExtraDiscount(),
          promoCode: null,
          promoDiscount: 0,
          taxableAmount: samplePhone.getFinalPrice(),
          gstRate: Product.GST_RATE,
          gstAmount: Math.round(samplePhone.getFinalPrice() * Product.GST_RATE),
          grandTotal: samplePhone.getFinalPrice() + Math.round(samplePhone.getFinalPrice() * Product.GST_RATE)
        };
        const upi = PaymentGateway.createMethod("upi", { upiId: "aarav.sharma@okicici" });
        const paymentResult = upi.processPayment(samplePricing.grandTotal);
        const demoTxn = new ETransaction({
          customer: {
            name: "Aarav Sharma",
            email: "aarav.sharma@gmail.com",
            phone: "9876543210",
            address: "42 Indiranagar 100ft Road, Bengaluru",
            pincode: "560038"
          },
          items: [
            {
              productId: samplePhone.id,
              name: samplePhone.name,
              brand: samplePhone.brand,
              className: samplePhone.constructor.name,
              unitPrice: samplePhone.price,
              unitDiscount: samplePhone.calculateExtraDiscount(),
              unitFinalPrice: samplePhone.getFinalPrice(),
              quantity: 1,
              lineTotal: samplePhone.getFinalPrice()
            }
          ],
          payment: paymentResult,
          pricing: samplePricing,
          status: paymentResult.status
        });
        this.txnManager.transactions.push(demoTxn);
        this.txnManager.save();
        localStorage.setItem(flagKey, "1");
      }
    }

    bindEvents() {
      const searchInput = document.getElementById("search-input");
      const categoryBtns = document.querySelectorAll("[data-category-filter]");
      const brandSelect = document.getElementById("brand-filter");
      const sortSelect = document.getElementById("sort-select");

      if (searchInput) {
        searchInput.addEventListener("input", (e) => {
          this.filters.search = e.target.value.trim().toLowerCase();
          this.renderProducts();
        });
      }

      categoryBtns.forEach((btn) => {
        btn.addEventListener("click", () => {
          this.setCategoryFilter(btn.getAttribute("data-category-filter"));
        });
      });

      // Top nav & footer quick-category links
      document.querySelectorAll("[data-jump-category]").forEach((link) => {
        link.addEventListener("click", () => {
          this.setCategoryFilter(link.getAttribute("data-jump-category"));
        });
      });

      // Brand showcase pills
      document.querySelectorAll("[data-quick-brand]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const brand = btn.getAttribute("data-quick-brand");
          this.filters.brand = brand;
          if (brandSelect) brandSelect.value = brand;
          this.renderProducts();
          document.getElementById("catalog")?.scrollIntoView({ behavior: "smooth" });
        });
      });

      if (brandSelect) {
        brandSelect.addEventListener("change", (e) => {
          this.filters.brand = e.target.value;
          this.renderProducts();
        });
      }

      if (sortSelect) {
        sortSelect.addEventListener("change", (e) => {
          this.filters.sort = e.target.value;
          this.renderProducts();
        });
      }

      document.getElementById("open-cart-btn")?.addEventListener("click", () => this.toggleCartDrawer(true));
      document.getElementById("close-cart-btn")?.addEventListener("click", () => this.toggleCartDrawer(false));
      document.getElementById("cart-backdrop")?.addEventListener("click", () => this.toggleCartDrawer(false));

      document.getElementById("apply-promo-btn")?.addEventListener("click", () => {
        const input = document.getElementById("promo-input");
        const msgEl = document.getElementById("promo-feedback");
        const res = this.cart.applyPromoCode(input.value);
        msgEl.textContent = res.message;
        msgEl.className = res.valid ? "text-xs text-emerald-600 mt-1" : "text-xs text-rose-600 mt-1";
        this.renderCart();
      });

      document.getElementById("proceed-checkout-btn")?.addEventListener("click", () => {
        if (this.cart.getTotalCount() === 0) {
          this.showToast("Your cart is empty. Add a smartphone first.", "warning");
          return;
        }
        this.toggleCartDrawer(false);
        this.openCheckoutModal();
      });

      document.getElementById("close-checkout-btn")?.addEventListener("click", () => this.closeCheckoutModal());

      document.querySelectorAll("[data-payment-tab]").forEach((tab) => {
        tab.addEventListener("click", () => {
          this.selectedPaymentType = tab.getAttribute("data-payment-tab");
          this.updatePaymentMethodUI();
        });
      });

      document.getElementById("cust-pincode")?.addEventListener("input", () => {
        const codPin = document.getElementById("pay-cod-pin");
        const custPin = document.getElementById("cust-pincode");
        if (codPin && custPin && !codPin.value) {
          codPin.value = custPin.value;
        }
      });

      document.getElementById("checkout-form")?.addEventListener("submit", (e) => {
        e.preventDefault();
        this.handleCheckoutSubmit();
      });

      document.getElementById("close-spec-btn")?.addEventListener("click", () => {
        document.getElementById("spec-modal")?.classList.add("hidden");
      });

      document.getElementById("close-receipt-btn")?.addEventListener("click", () => {
        document.getElementById("receipt-modal")?.classList.add("hidden");
      });
      document.getElementById("download-receipt-txt-btn")?.addEventListener("click", () => {
        if (this.activeReceiptId) {
          this.txnManager.exportReceiptAsText(this.activeReceiptId);
        }
      });
      document.getElementById("print-receipt-btn")?.addEventListener("click", () => {
        window.print();
      });

      document.getElementById("export-all-txn-btn")?.addEventListener("click", () => {
        this.txnManager.exportAllAsJSON();
        this.showToast("Downloaded orders & E-Transactions JSON!", "success");
      });
      document.getElementById("clear-txn-btn")?.addEventListener("click", () => {
        this.txnManager.clearHistory();
        this.renderTransactions();
        this.showToast("Order history cleared.", "info");
      });
    }

    setCategoryFilter(category) {
      this.filters.category = category;
      document.querySelectorAll("[data-category-filter]").forEach((btn) => {
        const active = btn.getAttribute("data-category-filter") === category;
        btn.className = active
          ? "px-4 py-2 rounded-full text-sm font-semibold bg-blue-600 text-white shadow-sm transition"
          : "px-4 py-2 rounded-full text-sm font-medium bg-white text-slate-700 border border-slate-200 hover:border-blue-400 transition";
      });
      this.renderProducts();
    }

    populateBrandFilter() {
      const brandSelect = document.getElementById("brand-filter");
      if (!brandSelect) return;
      const brands = Array.from(new Set(this.products.map((p) => p.brand))).sort();
      brandSelect.innerHTML =
        `<option value="all">All Brands</option>` +
        brands.map((b) => `<option value="${b}">${b}</option>`).join("");
    }

    getFilteredProducts() {
      let list = [...this.products];

      if (this.filters.category !== "all") {
        list = list.filter((p) => p.category === this.filters.category);
      }
      if (this.filters.brand !== "all") {
        list = list.filter((p) => p.brand === this.filters.brand);
      }
      if (this.filters.search) {
        const q = this.filters.search;
        list = list.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.brand.toLowerCase().includes(q) ||
            p.processor.toLowerCase().includes(q) ||
            p.camera.toLowerCase().includes(q)
        );
      }

      switch (this.filters.sort) {
        case "price-asc":
          list.sort((a, b) => a.getFinalPrice() - b.getFinalPrice());
          break;
        case "price-desc":
          list.sort((a, b) => b.getFinalPrice() - a.getFinalPrice());
          break;
        case "rating":
          list.sort((a, b) => b.rating - a.rating);
          break;
        default:
          list.sort((a, b) => Number(b.featured) - Number(a.featured));
      }
      return list;
    }

    renderAll() {
      this.renderProducts();
      this.renderCart();
      this.renderTransactions();
    }

    renderProducts() {
      const grid = document.getElementById("products-grid");
      const countEl = document.getElementById("product-count-label");
      if (!grid) return;

      const list = this.getFilteredProducts();
      if (countEl) {
        countEl.textContent = `Showing ${list.length} of ${this.products.length} smartphones`;
      }

      if (list.length === 0) {
        grid.innerHTML = `
          <div class="col-span-full bg-white border border-slate-200 rounded-2xl p-10 text-center">
            <p class="text-slate-700 font-semibold text-lg">No smartphones match your filter.</p>
            <p class="text-slate-500 text-sm mt-1">Try clearing the search box or choosing another brand.</p>
          </div>`;
        return;
      }

      grid.innerHTML = list
        .map((phone) => {
          const badge = phone.getTierBadge();
          const finalPrice = phone.getFinalPrice();
          const extraDiscount = phone.calculateExtraDiscount();
          const mrpSave = phone.getMrpSavingsPercent();
          const outOfStock = !phone.isInStock(1);

          return `
            <article class="product-card bg-white rounded-2xl border border-slate-200/90 overflow-hidden flex flex-col">
              <div class="relative bg-white p-6 flex items-center justify-center border-b border-slate-100">
                <img
                  src="${phone.image}"
                  referrerpolicy="no-referrer"
                  onerror="this.onerror=null;this.src='${phone.fallbackImage}';"
                  alt="${phone.brand} ${phone.name}"
                  class="h-52 w-full object-contain transition duration-300 hover:scale-105" />
                <span class="absolute top-3 left-3 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${badge.className}">
                  ${badge.label}
                </span>
                ${
                  phone.featured
                    ? `<span class="absolute top-3 right-3 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-900 text-white">Bestseller</span>`
                    : ""
                }
              </div>

              <div class="p-5 flex-1 flex flex-col">
                <div class="flex items-center justify-between text-xs text-slate-500 mb-1">
                  <span class="font-bold uppercase tracking-wider text-blue-600">${phone.brand}</span>
                  <span class="flex items-center gap-1 font-semibold text-amber-600">★ ${phone.rating} <span class="text-slate-400 font-normal">(${phone.reviews})</span></span>
                </div>

                <h3 class="text-lg font-bold text-slate-900 leading-snug">${phone.name}</h3>
                <p class="text-xs text-slate-500 mt-1">${phone.getSpecLine()}</p>

                <div class="mt-3 flex flex-wrap gap-1.5">
                  <span class="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-medium">${phone.camera}</span>
                  <span class="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-medium">${phone.battery}</span>
                </div>

                <div class="mt-4 pt-3 border-t border-slate-100">
                  <div class="flex items-baseline gap-2">
                    <span class="text-2xl font-extrabold text-slate-900">${Product.formatCurrency(finalPrice)}</span>
                    <span class="text-xs line-through text-slate-400">${Product.formatCurrency(phone.mrp)}</span>
                    ${mrpSave > 0 ? `<span class="text-xs font-semibold text-emerald-600">${mrpSave}% off</span>` : ""}
                  </div>
                  <p class="text-[11px] text-emerald-700 font-medium mt-0.5">
                    Includes extra ${Product.formatCurrency(extraDiscount)} instant store offer
                  </p>
                  <p class="text-[11px] mt-1 ${outOfStock ? "text-rose-600 font-semibold" : "text-slate-500"}">
                    ${outOfStock ? "Out of Stock" : `In Stock • ${phone.stock} units ready to ship`}
                  </p>
                </div>

                <div class="mt-4 flex gap-2">
                  <button
                    data-add-cart="${phone.id}"
                    ${outOfStock ? "disabled" : ""}
                    class="flex-1 py-2.5 px-3 rounded-xl font-semibold text-sm transition ${
                      outOfStock
                        ? "bg-slate-200 text-slate-400 cursor-not-allowed"
                        : "bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
                    }">
                    ${outOfStock ? "Sold Out" : "Add to Cart"}
                  </button>
                  <button
                    data-view-spec="${phone.id}"
                    class="py-2.5 px-3 rounded-xl font-semibold text-sm border border-slate-200 text-slate-700 hover:bg-slate-50 transition">
                    Specs
                  </button>
                </div>
              </div>
            </article>
          `;
        })
        .join("");

      grid.querySelectorAll("[data-add-cart]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.getAttribute("data-add-cart");
          const phone = this.products.find((p) => p.id === id);
          try {
            this.cart.addItem(phone, 1);
            this.renderCart();
            this.showToast(`Added ${phone.name} to your cart!`, "success");
          } catch (err) {
            this.showToast(err.message, "warning");
          }
        });
      });

      grid.querySelectorAll("[data-view-spec]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const id = btn.getAttribute("data-view-spec");
          const phone = this.products.find((p) => p.id === id);
          if (phone) this.openSpecModal(phone);
        });
      });
    }

    openSpecModal(phone) {
      const modal = document.getElementById("spec-modal");
      const body = document.getElementById("spec-modal-body");
      if (!modal || !body) return;

      const badge = phone.getTierBadge();

      body.innerHTML = `
        <div class="grid md:grid-cols-2 gap-6 items-start">
          <div class="bg-white border border-slate-200 rounded-2xl p-6 flex items-center justify-center">
            <img
              src="${phone.image}"
              referrerpolicy="no-referrer"
              onerror="this.onerror=null;this.src='${phone.fallbackImage}';"
              alt="${phone.name}"
              class="h-64 object-contain" />
          </div>
          <div>
            <span class="inline-block px-2.5 py-1 rounded-full text-xs font-semibold border ${badge.className}">
              ${badge.label}
            </span>
            <h3 class="text-2xl font-bold text-slate-900 mt-2">${phone.brand} ${phone.name}</h3>
            <p class="text-sm text-slate-600 mt-1">${phone.display} &bull; ${phone.color}</p>

            <div class="mt-3 flex items-baseline gap-2.5">
              <span class="text-2xl font-extrabold text-slate-900">${Product.formatCurrency(phone.getFinalPrice())}</span>
              <span class="text-sm line-through text-slate-400">${Product.formatCurrency(phone.mrp)}</span>
            </div>

            <dl class="mt-4 grid grid-cols-2 gap-2.5 text-xs">
              <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <dt class="text-slate-500">Processor</dt>
                <dd class="font-semibold text-slate-900 mt-0.5">${phone.processor}</dd>
              </div>
              <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <dt class="text-slate-500">Memory / Storage</dt>
                <dd class="font-semibold text-slate-900 mt-0.5">${phone.ram} / ${phone.storage}</dd>
              </div>
              <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <dt class="text-slate-500">Camera System</dt>
                <dd class="font-semibold text-slate-900 mt-0.5">${phone.camera}</dd>
              </div>
              <div class="p-2.5 rounded-lg bg-slate-50 border border-slate-200">
                <dt class="text-slate-500">Battery &amp; Charging</dt>
                <dd class="font-semibold text-slate-900 mt-0.5">${phone.battery}</dd>
              </div>
            </dl>

            <div class="mt-4 p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-950 space-y-1">
              <p><strong>Included Warranty:</strong> ${phone.getWarrantyDetails()}</p>
              <p><strong>Instant Store Offer:</strong> ${Product.formatCurrency(phone.calculateExtraDiscount())} already applied</p>
            </div>

            <div class="mt-4 flex flex-wrap gap-1.5">
              ${phone.highlights.map((h) => `<span class="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-medium">✓ ${h}</span>`).join("")}
            </div>

            <button id="modal-add-cart-btn" class="mt-5 w-full py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-sm transition">
              Add ${phone.name} to Cart &bull; ${Product.formatCurrency(phone.getFinalPrice())}
            </button>
          </div>
        </div>
      `;

      body.querySelector("#modal-add-cart-btn")?.addEventListener("click", () => {
        try {
          this.cart.addItem(phone, 1);
          this.renderCart();
          modal.classList.add("hidden");
          this.toggleCartDrawer(true);
        } catch (err) {
          this.showToast(err.message, "warning");
        }
      });

      modal.classList.remove("hidden");
    }

    toggleCartDrawer(open) {
      const overlay = document.getElementById("cart-overlay");
      const drawer = document.getElementById("cart-drawer");
      if (!overlay || !drawer) return;
      if (open) {
        overlay.classList.remove("hidden");
        requestAnimationFrame(() => drawer.classList.remove("translate-x-full"));
      } else {
        drawer.classList.add("translate-x-full");
        setTimeout(() => overlay.classList.add("hidden"), 250);
      }
    }

    renderCart() {
      const badge = document.getElementById("cart-count-badge");
      const listEl = document.getElementById("cart-items-list");
      const summaryEl = document.getElementById("cart-summary-box");

      const items = this.cart.getItems();
      const summary = this.cart.getSummary();

      if (badge) {
        badge.textContent = summary.itemCount;
        badge.classList.toggle("hidden", summary.itemCount === 0);
      }

      if (listEl) {
        if (items.length === 0) {
          listEl.innerHTML = `
            <div class="text-center py-12 px-4">
              <p class="text-slate-600 font-semibold">Your shopping cart is empty.</p>
              <p class="text-xs text-slate-400 mt-1">Browse smartphones and add your favourite 5G device.</p>
            </div>`;
        } else {
          listEl.innerHTML = items
            .map(
              (item) => `
              <div class="flex gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <img
                  src="${item.product.image}"
                  referrerpolicy="no-referrer"
                  onerror="this.onerror=null;this.src='${item.product.fallbackImage}';"
                  alt="${item.product.name}"
                  class="w-16 h-16 rounded-lg bg-white border border-slate-200 object-contain p-1 shrink-0" />
                <div class="flex-1 min-w-0">
                  <div class="flex justify-between items-start gap-2">
                    <h4 class="text-sm font-bold text-slate-900 truncate">${item.product.name}</h4>
                    <button data-remove-cart="${item.product.id}" class="text-xs text-rose-500 hover:text-rose-700 font-medium">Remove</button>
                  </div>
                  <p class="text-[11px] text-emerald-700 font-medium">${item.product.brand} &bull; Saved ${Product.formatCurrency(item.getUnitDiscount())}/unit</p>
                  <div class="flex items-center justify-between mt-2">
                    <div class="inline-flex items-center border border-slate-300 rounded-lg bg-white">
                      <button data-qty-delta="-1" data-qty-id="${item.product.id}" class="px-2 py-0.5 text-sm font-bold text-slate-700 hover:bg-slate-100">−</button>
                      <span class="px-2.5 text-xs font-semibold">${item.quantity}</span>
                      <button data-qty-delta="1" data-qty-id="${item.product.id}" class="px-2 py-0.5 text-sm font-bold text-slate-700 hover:bg-slate-100">+</button>
                    </div>
                    <span class="text-sm font-bold text-slate-900">${Product.formatCurrency(item.getLineTotal())}</span>
                  </div>
                </div>
              </div>
            `
            )
            .join("");

          listEl.querySelectorAll("[data-remove-cart]").forEach((btn) => {
            btn.addEventListener("click", () => {
              this.cart.removeItem(btn.getAttribute("data-remove-cart"));
              this.renderCart();
            });
          });

          listEl.querySelectorAll("[data-qty-delta]").forEach((btn) => {
            btn.addEventListener("click", () => {
              const id = btn.getAttribute("data-qty-id");
              const delta = Number(btn.getAttribute("data-qty-delta"));
              try {
                this.cart.updateQuantity(id, delta);
                this.renderCart();
              } catch (err) {
                this.showToast(err.message, "warning");
              }
            });
          });
        }
      }

      if (summaryEl) {
        summaryEl.innerHTML = `
          <div class="space-y-1.5 text-xs">
            <div class="flex justify-between text-slate-600"><span>Subtotal</span><span>${Product.formatCurrency(summary.baseSubtotal)}</span></div>
            <div class="flex justify-between text-emerald-600"><span>Instant Store Savings</span><span>−${Product.formatCurrency(summary.tierDiscount)}</span></div>
            ${
              summary.promoDiscount > 0
                ? `<div class="flex justify-between text-emerald-600"><span>Promo (${summary.promoCode})</span><span>−${Product.formatCurrency(summary.promoDiscount)}</span></div>`
                : ""
            }
            <div class="flex justify-between text-slate-600"><span>GST (18%)</span><span>+${Product.formatCurrency(summary.gstAmount)}</span></div>
            <div class="flex justify-between text-base font-extrabold text-slate-900 pt-2 border-t border-slate-200">
              <span>Payable Total</span><span>${Product.formatCurrency(summary.grandTotal)}</span>
            </div>
          </div>
        `;
      }
    }

    openCheckoutModal() {
      const modal = document.getElementById("checkout-modal");
      if (!modal) return;
      modal.classList.remove("hidden");
      this.updatePaymentMethodUI();
    }

    closeCheckoutModal() {
      document.getElementById("checkout-modal")?.classList.add("hidden");
    }

    updatePaymentMethodUI() {
      const tabs = document.querySelectorAll("[data-payment-tab]");
      tabs.forEach((t) => {
        const isActive = t.getAttribute("data-payment-tab") === this.selectedPaymentType;
        t.className = isActive
          ? "px-3 py-2 rounded-xl text-xs font-bold bg-blue-600 text-white shadow-sm"
          : "px-3 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200";
      });

      ["upi", "card", "netbanking", "cod"].forEach((type) => {
        const panel = document.getElementById(`pay-panel-${type}`);
        if (panel) panel.classList.toggle("hidden", type !== this.selectedPaymentType);
      });

      const summary = this.cart.getSummary();
      const methodObj = PaymentGateway.createMethod(this.selectedPaymentType, {});
      const fee = methodObj.getProcessingFee(summary.grandTotal);

      const feeBox = document.getElementById("checkout-live-totals");
      if (feeBox) {
        feeBox.innerHTML = `
          <div class="flex justify-between text-xs text-slate-600">
            <span>Payment Option</span>
            <span class="font-semibold text-slate-900">${methodObj.methodName}</span>
          </div>
          <div class="flex justify-between text-xs text-slate-600 mt-1">
            <span>Order Total (incl. GST)</span>
            <span>${Product.formatCurrency(summary.grandTotal)}</span>
          </div>
          <div class="flex justify-between text-xs text-slate-600 mt-1">
            <span>Convenience / Delivery Fee</span>
            <span>${fee === 0 ? "FREE" : "+" + Product.formatCurrency(fee)}</span>
          </div>
          <div class="flex justify-between text-base font-extrabold text-slate-900 mt-2 pt-2 border-t border-slate-200">
            <span>Total Amount Payable</span>
            <span>${Product.formatCurrency(summary.grandTotal + fee)}</span>
          </div>
        `;
      }
    }

    handleCheckoutSubmit() {
      const errorBox = document.getElementById("checkout-error");
      errorBox.classList.add("hidden");

      const customer = {
        name: document.getElementById("cust-name").value.trim(),
        email: document.getElementById("cust-email").value.trim(),
        phone: document.getElementById("cust-phone").value.trim(),
        address: document.getElementById("cust-address").value.trim(),
        pincode: document.getElementById("cust-pincode").value.trim()
      };

      if (!customer.name || !customer.email || !/^\d{10}$/.test(customer.phone) || !customer.address || !/^\d{6}$/.test(customer.pincode)) {
        errorBox.textContent = "Please enter a valid name, email, 10-digit mobile number, address, and 6-digit PIN code.";
        errorBox.classList.remove("hidden");
        return;
      }

      const paymentDetails = {
        upiId: document.getElementById("pay-upi-id")?.value,
        cardNumber: document.getElementById("pay-card-num")?.value,
        expiry: document.getElementById("pay-card-exp")?.value,
        cvv: document.getElementById("pay-card-cvv")?.value,
        bankName: document.getElementById("pay-bank-name")?.value,
        pincode: document.getElementById("pay-cod-pin")?.value || customer.pincode
      };

      try {
        const paymentObj = PaymentGateway.createMethod(this.selectedPaymentType, paymentDetails);
        const summary = this.cart.getSummary();
        const paymentResult = paymentObj.processPayment(summary.grandTotal);

        for (const item of this.cart.getItems()) {
          item.product.reduceStock(item.quantity);
        }

        const txn = this.txnManager.recordTransaction({
          customer,
          cart: this.cart,
          paymentResult
        });

        this.cart.clear();
        this.closeCheckoutModal();
        this.renderAll();
        this.openReceiptModal(txn.transactionId);
        this.showToast(`Order confirmed! Transaction ${txn.transactionId}`, "success");
      } catch (err) {
        errorBox.textContent = err.message;
        errorBox.classList.remove("hidden");
      }
    }

    openReceiptModal(transactionId) {
      const txn = this.txnManager.getById(transactionId);
      if (!txn) return;
      this.activeReceiptId = transactionId;

      const modal = document.getElementById("receipt-modal");
      const content = document.getElementById("receipt-printable");
      if (!modal || !content) return;

      content.innerHTML = `
        <div class="flex items-center justify-between border-b border-slate-200 pb-4">
          <div>
            <span class="text-xs font-bold uppercase tracking-widest text-blue-600">${Product.STORE_NAME}</span>
            <h3 class="text-xl font-extrabold text-slate-900">Tax Invoice &amp; E-Receipt</h3>
          </div>
          <span class="px-3 py-1 rounded-full text-xs font-bold ${
            txn.status === "CAPTURED" ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"
          }">${txn.status === "CAPTURED" ? "PAID" : "COD CONFIRMED"}</span>
        </div>

        <div class="grid sm:grid-cols-2 gap-3 text-xs mt-4 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
          <div><span class="text-slate-500">Transaction ID:</span> <strong class="font-mono text-slate-900">${txn.transactionId}</strong></div>
          <div><span class="text-slate-500">Order ID:</span> <strong class="font-mono text-slate-900">${txn.orderId}</strong></div>
          <div><span class="text-slate-500">Date &amp; Time:</span> <strong class="text-slate-900">${new Date(txn.timestamp).toLocaleString("en-IN")}</strong></div>
          <div><span class="text-slate-500">Payment Mode:</span> <strong class="text-slate-900">${txn.payment.method}</strong></div>
          <div><span class="text-slate-500">Customer:</span> <strong class="text-slate-900">${txn.customer.name}</strong></div>
          <div><span class="text-slate-500">Payment Ref:</span> <strong class="text-slate-900">${txn.payment.reference}</strong></div>
        </div>

        <div class="mt-4">
          <h4 class="text-xs font-bold uppercase text-slate-500 mb-2">Items Ordered</h4>
          <div class="space-y-2">
            ${txn.items
              .map(
                (i) => `
                <div class="flex justify-between text-xs border-b border-slate-100 pb-1.5">
                  <span><strong>${i.brand} ${i.name}</strong> &times; ${i.quantity}</span>
                  <span class="font-semibold">${Product.formatCurrency(i.lineTotal)}</span>
                </div>`
              )
              .join("")}
          </div>
        </div>

        <div class="mt-4 pt-3 border-t border-slate-200 space-y-1 text-xs">
          <div class="flex justify-between text-slate-600"><span>Subtotal</span><span>${Product.formatCurrency(txn.pricing.baseSubtotal)}</span></div>
          <div class="flex justify-between text-emerald-600"><span>Store &amp; Promo Discounts</span><span>−${Product.formatCurrency(txn.pricing.tierDiscount + txn.pricing.promoDiscount)}</span></div>
          <div class="flex justify-between text-slate-600"><span>GST (18%)</span><span>+${Product.formatCurrency(txn.pricing.gstAmount)}</span></div>
          <div class="flex justify-between text-slate-600"><span>Convenience / Delivery Fee</span><span>+${Product.formatCurrency(txn.payment.fee)}</span></div>
          <div class="flex justify-between text-base font-extrabold text-slate-900 pt-2 border-t border-slate-200">
            <span>Total Paid</span><span>${Product.formatCurrency(txn.payment.chargedAmount)}</span>
          </div>
        </div>
      `;

      modal.classList.remove("hidden");
    }

    renderTransactions() {
      const tbody = document.getElementById("transactions-table-body");
      const statsEl = document.getElementById("txn-total-revenue");
      if (!tbody) return;

      const list = this.txnManager.getAll();
      if (statsEl) {
        statsEl.textContent = Product.formatCurrency(this.txnManager.getTotalRevenue());
      }

      if (list.length === 0) {
        tbody.innerHTML = `
          <tr>
            <td colspan="6" class="py-8 text-center text-sm text-slate-500">
              No orders placed yet. Add a smartphone to your cart and complete checkout to view your invoice here.
            </td>
          </tr>`;
        return;
      }

      tbody.innerHTML = list
        .map(
          (txn) => `
          <tr class="border-b border-slate-100 hover:bg-slate-50/80 transition">
            <td class="py-3 px-4 font-mono text-xs font-bold text-blue-700">${txn.transactionId}</td>
            <td class="py-3 px-4 text-xs text-slate-700">
              <div class="font-semibold text-slate-900">${txn.customer.name}</div>
              <div class="text-slate-400">${new Date(txn.timestamp).toLocaleString("en-IN")}</div>
            </td>
            <td class="py-3 px-4 text-xs text-slate-700">
              ${txn.items.map((i) => `${i.name} (×${i.quantity})`).join(", ")}
            </td>
            <td class="py-3 px-4 text-xs">
              <span class="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-medium">${txn.payment.method}</span>
            </td>
            <td class="py-3 px-4 text-xs font-bold text-slate-900">${Product.formatCurrency(txn.payment.chargedAmount)}</td>
            <td class="py-3 px-4 text-xs flex gap-2">
              <button data-view-receipt="${txn.transactionId}" class="px-2.5 py-1 rounded-lg bg-slate-900 text-white hover:bg-slate-700 font-medium">View Invoice</button>
              <button data-dl-receipt="${txn.transactionId}" class="px-2.5 py-1 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 font-medium">.TXT</button>
            </td>
          </tr>`
        )
        .join("");

      tbody.querySelectorAll("[data-view-receipt]").forEach((btn) => {
        btn.addEventListener("click", () => this.openReceiptModal(btn.getAttribute("data-view-receipt")));
      });
      tbody.querySelectorAll("[data-dl-receipt]").forEach((btn) => {
        btn.addEventListener("click", () => this.txnManager.exportReceiptAsText(btn.getAttribute("data-dl-receipt")));
      });
    }

    showToast(message, type = "info") {
      const container = document.getElementById("toast-container");
      if (!container) return;
      const colors = {
        success: "bg-emerald-600 text-white",
        warning: "bg-amber-500 text-slate-950",
        info: "bg-slate-900 text-white"
      };
      const el = document.createElement("div");
      el.className = `px-4 py-2.5 rounded-xl shadow-lg text-xs font-semibold ${colors[type] || colors.info} transition opacity-100`;
      el.textContent = message;
      container.appendChild(el);
      setTimeout(() => {
        el.classList.add("opacity-0");
        setTimeout(() => el.remove(), 300);
      }, 2800);
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const app = new RelienceDigitalsApp();
    global.relienceApp = app;
    app.init();
  });
})(window);
