import React, { useEffect, useState } from "react";

// Stock Ordering Management System
// Single-file React component ready to drop into a Create React App / Vite + React project.
// TailwindCSS expected to be available globally.
// Features:
// - Products inventory (add / edit / delete)
// - Suppliers (add / edit)
// - Create Purchase Orders (PO) to suppliers
// - Receive shipments (apply PO to inventory)
// - Low-stock highlighting and quick reorder
// - CSV export / import (basic)
// - LocalStorage persistence for demo / prototyping

export default function StockOrderingApp() {
  // --- types (kept inline for single-file simplicity) ---
  // Product: { id, sku, name, qty, minQty, cost }
  // Supplier: { id, name, contact }
  // PO: { id, supplierId, items: [{ productId, qty, cost }], status: 'open' | 'received', createdAt }

  const [products, setProducts] = useState(
    () => loadFromLocalStorage("soms_products") || seedProducts()
  );
  const [suppliers, setSuppliers] = useState(
    () => loadFromLocalStorage("soms_suppliers") || seedSuppliers()
  );
  const [pos, setPos] = useState(() => loadFromLocalStorage("soms_pos") || []);

  const [selectedTab, setSelectedTab] = useState("inventory");
  const [query, setQuery] = useState("");
  const [showNewProduct, setShowNewProduct] = useState(false);
  const [showNewSupplier, setShowNewSupplier] = useState(false);
  const [cart, setCart] = useState([]); // temp PO items
  const [poSupplier, setPoSupplier] = useState(null);

  useEffect(() => saveToLocalStorage("soms_products", products), [products]);
  useEffect(() => saveToLocalStorage("soms_suppliers", suppliers), [suppliers]);
  useEffect(() => saveToLocalStorage("soms_pos", pos), [pos]);

  // --- helpers ---
  function loadFromLocalStorage(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }
  function saveToLocalStorage(key, val) {
    localStorage.setItem(key, JSON.stringify(val));
  }

  function uid(prefix = "id") {
    return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
  }

  // --- seed data ---
  function seedProducts() {
    return [
      {
        id: uid("p"),
        sku: "SKU-1001",
        name: "Blue Widget",
        qty: 120,
        minQty: 30,
        cost: 2.5,
      },
      {
        id: uid("p"),
        sku: "SKU-1002",
        name: "Green Widget",
        qty: 18,
        minQty: 20,
        cost: 3.0,
      },
      {
        id: uid("p"),
        sku: "SKU-1003",
        name: "Red Widget",
        qty: 6,
        minQty: 10,
        cost: 4.2,
      },
    ];
  }
  function seedSuppliers() {
    return [
      { id: uid("s"), name: "Acme Supplies", contact: "acme@example.com" },
      {
        id: uid("s"),
        name: "Global Widgets Ltd.",
        contact: "sales@globalwidgets.com",
      },
    ];
  }

  // --- product CRUD ---
  function addProduct(payload) {
    setProducts((p) => [{ id: uid("p"), ...payload }, ...p]);
  }
  function updateProduct(id, patch) {
    setProducts((p) => p.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }
  function removeProduct(id) {
    setProducts((p) => p.filter((x) => x.id !== id));
  }

  // --- supplier CRUD ---
  function addSupplier(payload) {
    setSuppliers((s) => [{ id: uid("s"), ...payload }, ...s]);
  }
  function updateSupplier(id, patch) {
    setSuppliers((s) => s.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }

  // --- purchase orders ---
  function createPO() {
    if (!poSupplier) return alert("Choose a supplier for the purchase order.");
    if (cart.length === 0) return alert("Add items to the order first.");
    const newPO = {
      id: uid("po"),
      supplierId: poSupplier,
      items: cart.map((it) => ({ ...it })),
      status: "open",
      createdAt: new Date().toISOString(),
    };
    setPos((o) => [newPO, ...o]);
    setCart([]);
    setPoSupplier(null);
    setSelectedTab("orders");
  }

  function receivePO(poId) {
    setPos((o) =>
      o.map((po) => {
        if (po.id !== poId) return po;
        if (po.status === "received") return po;
        // apply items to inventory
        const updatedProducts = products.map((prd) => {
          const item = po.items.find((i) => i.productId === prd.id);
          if (!item) return prd;
          return {
            ...prd,
            qty: prd.qty + Number(item.qty),
            cost: Number(item.cost),
          };
        });
        // For items that don't exist in products (rare), we auto-create a product placeholder
        po.items.forEach((item) => {
          const exists = updatedProducts.find((u) => u.id === item.productId);
          if (!exists) {
            updatedProducts.push({
              id: item.productId,
              sku: `MISC-${item.productId.slice(-6)}`,
              name: item.name || "New Item",
              qty: Number(item.qty),
              minQty: 5,
              cost: Number(item.cost) || 0,
            });
          }
        });
        setProducts(updatedProducts);

        return {
          ...po,
          status: "received",
          receivedAt: new Date().toISOString(),
        };
      })
    );
  }

  // --- utils: search and low-stock ---
  const filteredProducts = products.filter((p) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
  });

  function addToCart(productId, qty = 1) {
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    setCart((c) => {
      const found = c.find((x) => x.productId === productId);
      if (found)
        return c.map((x) =>
          x.productId === productId ? { ...x, qty: x.qty + qty } : x
        );
      return [...c, { productId, qty, cost: prod.cost, name: prod.name }];
    });
  }

  function removeFromCart(productId) {
    setCart((c) => c.filter((x) => x.productId !== productId));
  }

  function exportCSV() {
    const rows = [
      ["sku", "name", "qty", "minQty", "cost"],
      ...products.map((p) => [p.sku, p.name, p.qty, p.minQty, p.cost]),
    ];
    const csv = rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "inventory.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function importCSV(file) {
    const reader = new FileReader();
    reader.onload = (e) => {
      const txt = e.target.result;
      const lines = txt.split(/\r?\n/).filter(Boolean);
      const [header, ...data] = lines.map((l) => parseCSVLine(l));
      const idx = {};
      header.forEach((h, i) => (idx[h.toLowerCase()] = i));
      const imported = data.map((cols) => ({
        id: uid("p"),
        sku: cols[idx["sku"]] || `IMP-${uid("")}`,
        name: cols[idx["name"]] || "Imported Item",
        qty: Number(cols[idx["qty"]] || 0),
        minQty: Number(cols[idx["minqty"]] || 5),
        cost: Number(cols[idx["cost"]] || 0),
      }));
      setProducts((p) => [...imported, ...p]);
    };
    reader.readAsText(file);
  }

  function parseCSVLine(line) {
    // very small CSV parser (handles quoted commas)
    const re = /(?:"([^"]*(?:""[^"]*)*)"|([^,]+)|)(?:,|$)/g;
    const out = [];
    line = line.trim();
    let m;
    while ((m = re.exec(line)) && m[0] !== "") {
      if (m[1] !== undefined) out.push(m[1].replace(/""/g, '"'));
      else if (m[2] !== undefined) out.push(m[2]);
      else out.push("");
      if (re.lastIndex >= line.length) break;
    }
    return out;
  }

  // --- UI subcomponents ---
  function ProductRow({ p }) {
    const low = p.qty <= p.minQty;
    return (
      <div
        className={`flex items-center gap-2 p-2 rounded-md ${
          low ? "bg-red-50 border border-red-100" : "bg-white"
        }`}
      >
        <div className="w-1/4">
          <div className="text-sm font-medium">{p.name}</div>
          <div className="text-xs text-gray-500">{p.sku}</div>
        </div>
        <div className="w-1/6">{p.qty}</div>
        <div className="w-1/6">{p.minQty}</div>
        <div className="w-1/6">£{Number(p.cost).toFixed(2)}</div>
        <div className="flex-1 text-right">
          <button className="btn" onClick={() => addToCart(p.id, 1)}>
            Add to PO
          </button>
          <button
            className="btn ml-2"
            onClick={() => updateProduct(p.id, { qty: Math.max(0, p.qty - 1) })}
          >
            Use 1
          </button>
          <button className="btn ml-2" onClick={() => removeProduct(p.id)}>
            Delete
          </button>
        </div>
      </div>
    );
  }

  // Small button style
  const btnBase =
    "inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm border";

  // --- render ---
  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="max-w-6xl mx-auto">
        <header className="flex items-center justify-between mb-6">
          <h1 className="text-2xl font-bold">Stock Ordering Management</h1>
          <div className="flex items-center gap-2">
            <button
              className={`${btnBase} bg-white`}
              onClick={() => {
                setProducts(seedProducts());
                setSuppliers(seedSuppliers());
                setPos([]);
              }}
            >
              Reset Demo
            </button>
            <button className={`${btnBase} bg-white`} onClick={exportCSV}>
              Export CSV
            </button>
            <label className={`${btnBase} bg-white cursor-pointer`}>
              Import CSV
              <input
                type="file"
                className="hidden"
                accept=".csv"
                onChange={(e) => importCSV(e.target.files[0])}
              />
            </label>
          </div>
        </header>

        <nav className="flex gap-2 mb-4">
          <button
            className={`px-3 py-2 rounded ${
              selectedTab === "inventory" ? "bg-white shadow" : "bg-gray-100"
            }`}
            onClick={() => setSelectedTab("inventory")}
          >
            Inventory
          </button>
          <button
            className={`px-3 py-2 rounded ${
              selectedTab === "orders" ? "bg-white shadow" : "bg-gray-100"
            }`}
            onClick={() => setSelectedTab("orders")}
          >
            Orders
          </button>
          <button
            className={`px-3 py-2 rounded ${
              selectedTab === "suppliers" ? "bg-white shadow" : "bg-gray-100"
            }`}
            onClick={() => setSelectedTab("suppliers")}
          >
            Suppliers
          </button>
          <button
            className={`px-3 py-2 rounded ${
              selectedTab === "po_builder" ? "bg-white shadow" : "bg-gray-100"
            }`}
            onClick={() => setSelectedTab("po_builder")}
          >
            PO Builder ({cart.length})
          </button>
        </nav>

        {selectedTab === "inventory" && (
          <section className="bg-white p-4 rounded">
            <div className="flex items-center justify-between mb-4">
              <div className="flex gap-2">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search products or SKU"
                  className="border rounded px-2 py-1"
                />
                <button className="btn" onClick={() => setShowNewProduct(true)}>
                  New Product
                </button>
                <button
                  className="btn"
                  onClick={() => {
                    const low = products.filter((p) => p.qty <= p.minQty);
                    if (low.length === 0) alert("No low-stock items");
                    else {
                      setSelectedTab("po_builder");
                      setCart(
                        low.map((l) => ({
                          productId: l.id,
                          qty: Math.max(l.minQty - l.qty, 1),
                          cost: l.cost,
                          name: l.name,
                        }))
                      );
                    }
                  }}
                >
                  Auto Reorder Low Stock
                </button>
              </div>
              <div className="text-sm text-gray-600">
                Total SKUs: {products.length}
              </div>
            </div>

            <div className="space-y-2">
              {filteredProducts.map((p) => (
                <ProductRow key={p.id} p={p} />
              ))}
              {filteredProducts.length === 0 && (
                <div className="p-4 text-center text-gray-500">
                  No products found.
                </div>
              )}
            </div>
          </section>
        )}

        {selectedTab === "suppliers" && (
          <section className="bg-white p-4 rounded">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-medium">Suppliers</h2>
              <button className="btn" onClick={() => setShowNewSupplier(true)}>
                Add Supplier
              </button>
            </div>
            <div className="space-y-2">
              {suppliers.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between p-2 rounded border"
                >
                  <div>
                    <div className="font-medium">{s.name}</div>
                    <div className="text-xs text-gray-500">{s.contact}</div>
                  </div>
                  <div>
                    <button
                      className="btn"
                      onClick={() => {
                        const name = prompt("Supplier name", s.name);
                        const contact = prompt("Contact", s.contact);
                        if (name) updateSupplier(s.id, { name, contact });
                      }}
                    >
                      Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {selectedTab === "orders" && (
          <section className="bg-white p-4 rounded">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-medium">Purchase Orders</h2>
            </div>
            <div className="space-y-3">
              {pos.map((po) => (
                <div key={po.id} className="border rounded p-3 bg-gray-50">
                  <div className="flex items-center justify-between mb-2">
                    <div>
                      <div className="font-medium">PO {po.id}</div>
                      <div className="text-xs text-gray-500">
                        Supplier:{" "}
                        {suppliers.find((s) => s.id === po.supplierId)?.name ||
                          "Unknown"}
                      </div>
                      <div className="text-xs text-gray-400">
                        Created: {new Date(po.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <div className="text-right">
                      <div
                        className={`px-2 py-1 rounded text-sm ${
                          po.status === "open"
                            ? "bg-yellow-100"
                            : "bg-green-100"
                        }`}
                      >
                        {po.status}
                      </div>
                      {po.status === "open" && (
                        <button
                          className="btn ml-2"
                          onClick={() => receivePO(po.id)}
                        >
                          Receive
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {po.items.map((it) => (
                      <div key={it.productId} className="p-2 border rounded">
                        {it.name ||
                          products.find((p) => p.id === it.productId)?.name ||
                          "Item"}{" "}
                        x {it.qty} @ £{Number(it.cost).toFixed(2)}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
              {pos.length === 0 && (
                <div className="text-center text-gray-500">
                  No purchase orders yet.
                </div>
              )}
            </div>
          </section>
        )}

        {selectedTab === "po_builder" && (
          <section className="bg-white p-4 rounded">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-medium">PO Builder</h2>
              <div>
                <select
                  value={poSupplier || ""}
                  onChange={(e) => setPoSupplier(e.target.value)}
                  className="border rounded px-2 py-1"
                >
                  <option value="">Select supplier</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <button className="btn ml-2" onClick={createPO}>
                  Create PO
                </button>
                <button
                  className="btn ml-2"
                  onClick={() => {
                    setCart([]);
                    setPoSupplier(null);
                  }}
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <div className="font-medium mb-2">Cart Items</div>
                <div className="space-y-2">
                  {cart.map((it) => (
                    <div
                      key={it.productId}
                      className="flex items-center justify-between p-2 border rounded"
                    >
                      <div>
                        <div className="font-medium">{it.name}</div>
                        <div className="text-xs text-gray-500">
                          {it.productId}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          className="w-16 border rounded px-1 py-0.5"
                          value={it.qty}
                          onChange={(e) =>
                            setCart((c) =>
                              c.map((x) =>
                                x.productId === it.productId
                                  ? { ...x, qty: Number(e.target.value) }
                                  : x
                              )
                            )
                          }
                        />
                        <button
                          className="btn"
                          onClick={() => removeFromCart(it.productId)}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                  {cart.length === 0 && (
                    <div className="text-sm text-gray-500">
                      Cart is empty. Add items from Inventory.
                    </div>
                  )}
                </div>
              </div>

              <div className="col-span-2">
                <div className="font-medium mb-2">
                  Products (click "Add to PO")
                </div>
                <div className="space-y-2 max-h-80 overflow-auto">
                  {products.map((p) => (
                    <div
                      key={p.id}
                      className="p-2 border rounded flex items-center justify-between"
                    >
                      <div>
                        <div className="font-medium">{p.name}</div>
                        <div className="text-xs text-gray-500">
                          {p.sku} • Qty: {p.qty}
                        </div>
                      </div>
                      <div>
                        <button
                          className="btn"
                          onClick={() => addToCart(p.id, 1)}
                        >
                          Add to PO
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Modals / inline forms */}
        {showNewProduct && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center">
            <div className="bg-white p-6 rounded shadow w-96">
              <h3 className="text-lg font-medium mb-2">New Product</h3>
              <NewProductForm
                onCancel={() => setShowNewProduct(false)}
                onSave={(payload) => {
                  addProduct(payload);
                  setShowNewProduct(false);
                }}
              />
            </div>
          </div>
        )}

        {showNewSupplier && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center">
            <div className="bg-white p-6 rounded shadow w-96">
              <h3 className="text-lg font-medium mb-2">New Supplier</h3>
              <NewSupplierForm
                onCancel={() => setShowNewSupplier(false)}
                onSave={(payload) => {
                  addSupplier(payload);
                  setShowNewSupplier(false);
                }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function NewProductForm({ onSave, onCancel }) {
  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [qty, setQty] = useState(0);
  const [minQty, setMinQty] = useState(5);
  const [cost, setCost] = useState(0);
  return (
    <div>
      <div className="space-y-2">
        <div>
          <label className="text-sm">SKU</label>
          <input
            className="w-full border rounded px-2 py-1"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
          />
        </div>
        <div>
          <label className="text-sm">Name</label>
          <input
            className="w-full border rounded px-2 py-1"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="text-sm">Qty</label>
            <input
              type="number"
              className="w-full border rounded px-2 py-1"
              value={qty}
              onChange={(e) => setQty(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="text-sm">Min Qty</label>
            <input
              type="number"
              className="w-full border rounded px-2 py-1"
              value={minQty}
              onChange={(e) => setMinQty(Number(e.target.value))}
            />
          </div>
          <div>
            <label className="text-sm">Cost</label>
            <input
              type="number"
              className="w-full border rounded px-2 py-1"
              value={cost}
              onChange={(e) => setCost(Number(e.target.value))}
            />
          </div>
        </div>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button
          className="btn"
          onClick={() =>
            onSave({
              sku,
              name,
              qty: Number(qty),
              minQty: Number(minQty),
              cost: Number(cost),
            })
          }
        >
          Save
        </button>
      </div>
    </div>
  );
}

function NewSupplierForm({ onSave, onCancel }) {
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  return (
    <div>
      <div className="space-y-2">
        <div>
          <label className="text-sm">Name</label>
          <input
            className="w-full border rounded px-2 py-1"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div>
          <label className="text-sm">Contact (email/phone)</label>
          <input
            className="w-full border rounded px-2 py-1"
            value={contact}
            onChange={(e) => setContact(e.target.value)}
          />
        </div>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button className="btn" onClick={() => onSave({ name, contact })}>
          Save
        </button>
      </div>
    </div>
  );
}

// Minimal styles for "btn" when Tailwind components aren't available.
const style = `
.btn { @apply inline-flex items-center gap-2 px-3 py-1.5 rounded-md text-sm border bg-white; }
`;
// Append style to document head (best-effort, single-file convenience)
if (
  typeof document !== "undefined" &&
  !document.getElementById("soms-styles")
) {
  const s = document.createElement("style");
  s.id = "soms-styles";
  s.innerHTML = `.btn { padding: 0.375rem 0.75rem; border-radius: 0.375rem; border: 1px solid rgba(0,0,0,0.08); background: white; }
  .btn:active{ transform: translateY(1px); }
  `;
  document.head.appendChild(s);
}
