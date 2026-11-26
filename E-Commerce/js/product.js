/**
 * Module: js/product.js
 * Package: RelienceDigitals.Catalog
 * Demonstrates:
 *  - Class & Object instantiation
 *  - Static properties & Static factory/helper methods (Static Part)
 *  - Dynamic instance state & runtime methods (Dynamic Part)
 *  - Multi-level Inheritance: BaseEntity -> Product -> Smartphone -> [FlagshipPhone, CameraPhone, BudgetPhone]
 *  - Runtime Polymorphism: overridden calculateExtraDiscount(), getWarrantyDetails(), getTierBadge()
 */

(function (global) {
  "use strict";

  class BaseEntity {
    constructor(id) {
      if (new.target === BaseEntity) {
        throw new Error("BaseEntity is an abstract base class and cannot be instantiated directly.");
      }
      this.id = id;
      this.createdAt = new Date().toISOString();
    }

    getSummary() {
      return `Entity(${this.id})`;
    }
  }

  class Product extends BaseEntity {
    // --- STATIC PART (Shared across all Product objects, fixed at class level) ---
    static STORE_NAME = "Relience Digitals";
    static GST_RATE = 0.18;
    static CURRENCY = "INR";
    static totalProductsInstantiated = 0;

    static formatCurrency(amount) {
      return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0
      }).format(Number(amount) || 0);
    }

    constructor(data) {
      super(data.id);
      // --- DYNAMIC PART (Unique per object instance, changes at runtime) ---
      this.name = data.name;
      this.brand = data.brand;
      this.category = data.category || "midrange";
      this.price = Number(data.price);
      this.mrp = Number(data.mrp || data.price);
      this.rating = Number(data.rating || 4.5);
      this.reviews = Number(data.reviews || 0);
      this.stock = Number(data.stock ?? 10);
      this.image = data.image;
      this.fallbackImage = data.fallbackImage || data.image;
      this.featured = Boolean(data.featured);
      this.warrantyYears = Number(data.warrantyYears || 1);

      Product.totalProductsInstantiated += 1;
    }

    isInStock(qty = 1) {
      return this.stock >= qty;
    }

    reduceStock(qty = 1) {
      if (!this.isInStock(qty)) {
        throw new Error(`Insufficient stock for ${this.name}`);
      }
      this.stock -= qty;
      return this.stock;
    }

    getMrpSavingsPercent() {
      if (this.mrp <= this.price) return 0;
      return Math.round(((this.mrp - this.price) / this.mrp) * 100);
    }

    // Polymorphic hook methods (overridden by subclasses)
    calculateExtraDiscount() {
      return 0;
    }

    getWarrantyDetails() {
      return `${this.warrantyYears}-Year Standard Manufacturer Warranty`;
    }

    getTierBadge() {
      return {
        label: "Smart Choice",
        className: "bg-slate-100 text-slate-700 border-slate-200"
      };
    }

    getFinalPrice() {
      return Math.max(0, this.price - this.calculateExtraDiscount());
    }

    getSummary() {
      return `${this.brand} ${this.name} (${this.constructor.name}) - ${Product.formatCurrency(this.getFinalPrice())}`;
    }
  }

  class Smartphone extends Product {
    constructor(data) {
      super(data);
      this.storage = data.storage;
      this.ram = data.ram;
      this.processor = data.processor;
      this.camera = data.camera;
      this.battery = data.battery;
      this.display = data.display;
      this.color = data.color;
      this.highlights = Array.isArray(data.highlights) ? data.highlights : [];
    }

    // Base smartphone discount: Rs. 500 instant store bonus
    calculateExtraDiscount() {
      return 500;
    }

    getTierBadge() {
      return {
        label: "5G Midrange",
        className: "bg-sky-50 text-sky-700 border-sky-200"
      };
    }

    getSpecLine() {
      return `${this.ram} RAM • ${this.storage} • ${this.processor}`;
    }
  }

  class FlagshipPhone extends Smartphone {
    // Polymorphism: Flagship phones get 3% VIP instant bank-free discount + Relience Care+
    calculateExtraDiscount() {
      return Math.round(this.price * 0.03);
    }

    getWarrantyDetails() {
      return `${this.warrantyYears}-Year Relience Care+ & 1-Year Screen Protection`;
    }

    getTierBadge() {
      return {
        label: "Flagship Pro • 3% VIP Off",
        className: "bg-indigo-50 text-indigo-700 border-indigo-200"
      };
    }
  }

  class CameraPhone extends Smartphone {
    // Polymorphism: Camera phones include Rs. 2,500 Creator Studio Bonus
    calculateExtraDiscount() {
      return 2500;
    }

    getWarrantyDetails() {
      return `${this.warrantyYears}-Year Optical & Sensor Protection Plan`;
    }

    getTierBadge() {
      return {
        label: "Pro Camera • ₹2,500 Off",
        className: "bg-emerald-50 text-emerald-700 border-emerald-200"
      };
    }
  }

  class BudgetPhone extends Smartphone {
    // Polymorphism: Budget phones get Rs. 1,000 Student Digital Voucher
    calculateExtraDiscount() {
      return 1000;
    }

    getWarrantyDetails() {
      return `${this.warrantyYears}-Year Doorstep Pickup & Repair Warranty`;
    }

    getTierBadge() {
      return {
        label: "Value Saver • ₹1,000 Off",
        className: "bg-amber-50 text-amber-800 border-amber-200"
      };
    }
  }

  // Static Factory Method attached to Product for polymorphic instantiation from JSON
  Product.createFromJSON = function (itemData) {
    switch (itemData.category) {
      case "flagship":
        return new FlagshipPhone(itemData);
      case "camera":
        return new CameraPhone(itemData);
      case "budget":
        return new BudgetPhone(itemData);
      default:
        return new Smartphone(itemData);
    }
  };

  // Fallback dataset when opened directly via file:// without a local HTTP server
  const FALLBACK_CATALOG_DATA = {
    store: {
      name: "Relience Digitals",
      tagline: "Next-Gen Smartphones. Instant E-Transactions.",
      currency: "INR",
      taxRate: 0.18
    },
    products: [
      {
        id: "MOB-101",
        name: "Galaxy S25 Ultra 5G",
        brand: "Samsung",
        category: "flagship",
        price: 124999,
        mrp: 139999,
        rating: 4.9,
        reviews: 412,
        stock: 14,
        storage: "512GB",
        ram: "12GB",
        processor: "Snapdragon 8 Elite",
        camera: "200MP Quad AI",
        battery: "5000mAh • 45W",
        display: "6.9\" QHD+ Dynamic AMOLED 2X",
        color: "Titanium Silverblue",
        image: "https://fdn2.gsmarena.com/vv/bigpic/samsung-galaxy-s25-ultra-sm-s938.jpg",
        fallbackImage: "assets/images/galaxy-s25-ultra.svg",
        featured: true,
        warrantyYears: 2,
        highlights: ["S-Pen Built-in", "Galaxy AI Suite", "IP68 Titanium Frame"]
      },
      {
        id: "MOB-102",
        name: "iPhone 16 Pro Max",
        brand: "Apple",
        category: "flagship",
        price: 134900,
        mrp: 144900,
        rating: 4.9,
        reviews: 589,
        stock: 9,
        storage: "256GB",
        ram: "8GB",
        processor: "A18 Pro Bionic",
        camera: "48MP Fusion Triple",
        battery: "4685mAh • MagSafe",
        display: "6.9\" Super Retina XDR 120Hz",
        color: "Desert Titanium",
        image: "https://fdn2.gsmarena.com/vv/bigpic/apple-iphone-16-pro-max.jpg",
        fallbackImage: "assets/images/iphone-16-pro.svg",
        featured: true,
        warrantyYears: 1,
        highlights: ["Camera Control Button", "4K 120fps Dolby Vision", "Ceramic Shield"]
      },
      {
        id: "MOB-103",
        name: "OnePlus 13 5G",
        brand: "OnePlus",
        category: "flagship",
        price: 69999,
        mrp: 74999,
        rating: 4.7,
        reviews: 274,
        stock: 18,
        storage: "256GB",
        ram: "16GB",
        processor: "Snapdragon 8 Elite",
        camera: "50MP Hasselblad Triple",
        battery: "6000mAh • 100W SuperVOOC",
        display: "6.82\" 2K ProXDR LTPO",
        color: "Midnight Ocean",
        image: "https://fdn2.gsmarena.com/vv/bigpic/oneplus-13.jpg",
        fallbackImage: "assets/images/oneplus-13.svg",
        featured: true,
        warrantyYears: 2,
        highlights: ["0-100% in 26 mins", "IP69 Water Resistance", "OxygenOS 15 AI"]
      },
      {
        id: "MOB-104",
        name: "Pixel 9 Pro XL",
        brand: "Google",
        category: "camera",
        price: 109999,
        mrp: 124999,
        rating: 4.8,
        reviews: 193,
        stock: 7,
        storage: "256GB",
        ram: "16GB",
        processor: "Google Tensor G4",
        camera: "50MP + 48MP 5x Telephoto",
        battery: "5060mAh • 37W",
        display: "6.8\" Super Actua OLED",
        color: "Obsidian",
        image: "https://fdn2.gsmarena.com/vv/bigpic/google-pixel-9-pro-xl-.jpg",
        fallbackImage: "assets/images/pixel-9-pro.svg",
        featured: false,
        warrantyYears: 2,
        highlights: ["7 Years OS Updates", "Gemini Live Built-in", "Pro Controls"]
      },
      {
        id: "MOB-105",
        name: "Nothing Phone (3a) Pro",
        brand: "Nothing",
        category: "midrange",
        price: 29999,
        mrp: 34999,
        rating: 4.6,
        reviews: 328,
        stock: 24,
        storage: "256GB",
        ram: "12GB",
        processor: "Snapdragon 7s Gen 3",
        camera: "50MP Periscope 3x Zoom",
        battery: "5000mAh • 50W",
        display: "6.77\" Flexible AMOLED 120Hz",
        color: "Grey Transparent",
        image: "https://fdn2.gsmarena.com/vv/bigpic/nothing-phone-3a-pro.jpg",
        fallbackImage: "assets/images/nothing-3a-pro.svg",
        featured: false,
        warrantyYears: 1,
        highlights: ["Glyph Interface LEDs", "Essential Space AI", "Clean Nothing OS"]
      },
      {
        id: "MOB-106",
        name: "Redmi Note 14 Pro+ 5G",
        brand: "Xiaomi",
        category: "budget",
        price: 26999,
        mrp: 31999,
        rating: 4.5,
        reviews: 510,
        stock: 35,
        storage: "128GB",
        ram: "8GB",
        processor: "Snapdragon 7s Gen 3",
        camera: "50MP Light Hunter OIS",
        battery: "6200mAh • 90W HyperCharge",
        display: "6.67\" 1.5K Curved AMOLED",
        color: "Titan Black",
        image: "https://fdn2.gsmarena.com/vv/bigpic/xiaomi-redmi-note-14-pro-plus-5g.jpg",
        fallbackImage: "assets/images/redmi-note-14.svg",
        featured: false,
        warrantyYears: 1,
        highlights: ["IP68 + Gorilla Glass Victus 2", "Silicon-Carbon Battery", "AI Erase Pro"]
      },
      {
        id: "MOB-107",
        name: "Vivo X200 Pro 5G",
        brand: "Vivo",
        category: "camera",
        price: 94999,
        mrp: 101999,
        rating: 4.8,
        reviews: 146,
        stock: 11,
        storage: "512GB",
        ram: "16GB",
        processor: "Dimensity 9400",
        camera: "200MP ZEISS APO Telephoto",
        battery: "6000mAh • 90W FlashCharge",
        display: "6.78\" ZEISS Master Color AMOLED",
        color: "Titanium Grey",
        image: "https://fdn2.gsmarena.com/vv/bigpic/vivo-x200-pro.jpg",
        fallbackImage: "assets/images/vivo-x200-pro.svg",
        featured: true,
        warrantyYears: 2,
        highlights: ["ZEISS T* Coating", "V3+ Imaging Chip", "8K Portrait Video"]
      },
      {
        id: "MOB-108",
        name: "Realme Narzo 70 Turbo 5G",
        brand: "Realme",
        category: "budget",
        price: 16999,
        mrp: 19999,
        rating: 4.4,
        reviews: 642,
        stock: 42,
        storage: "128GB",
        ram: "6GB",
        processor: "Dimensity 7300 Energy",
        camera: "50MP AI Primary",
        battery: "5000mAh • 45W Ultra",
        display: "6.67\" 120Hz OLED Esports",
        color: "Turbo Yellow",
        image: "https://fdn2.gsmarena.com/vv/bigpic/realme-narzo-70-turbo.jpg",
        fallbackImage: "assets/images/realme-narzo-70.svg",
        featured: false,
        warrantyYears: 1,
        highlights: ["Stainless Steel VC Cooling", "90fps BGMI Support", "7.6mm Ultra Slim"]
      }
    ]
  };

  async function loadCatalog() {
    Product.totalProductsInstantiated = 0;
    let payload = null;
    let source = "data/products.json (fetch)";

    try {
      const response = await fetch("./data/products.json", { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      payload = await response.json();
    } catch (_err) {
      payload = FALLBACK_CATALOG_DATA;
      source = "embedded JSON fallback (file:// mode)";
    }

    const products = (payload.products || []).map((item) => Product.createFromJSON(item));
    return {
      store: payload.store || FALLBACK_CATALOG_DATA.store,
      products,
      source
    };
  }

  const exportsObj = {
    BaseEntity,
    Product,
    Smartphone,
    FlagshipPhone,
    CameraPhone,
    BudgetPhone,
    loadCatalog
  };

  global.RelienceCatalog = exportsObj;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = exportsObj;
  }
})(typeof window !== "undefined" ? window : globalThis);
