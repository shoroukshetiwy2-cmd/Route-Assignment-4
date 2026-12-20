const assert = require("node:assert/strict");
const fs = require("node:fs");
process.env.DB_NAME =
  "store_test_" + require("node:crypto").randomUUID().replaceAll("-", "");
const { app, init, pool } = require("./server");
async function test() {
  await init();
  const server = app.listen(0, "127.0.0.1");
  try {
    const conn = await pool.getConnection();
    try {
      for (const q of fs.readFileSync("seed.sql", "utf8").split(";"))
        if (q.trim()) await conn.query(q);
    } finally {
      conn.release();
    }
    async function call(
      path,
      method = "GET",
      body,
      status = method === "POST" ? 201 : 200,
    ) {
      const r = await fetch(
        "http://127.0.0.1:" + server.address().port + "/" + path,
        {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body ?? undefined),
        },
      );
      assert.equal(
        r.status,
        status,
        method + " " + path + " returned " + r.status,
      );
      if (status < 204) return r.json();
    }
    assert.equal((await call("products")).length, 3);
    assert.equal((await call("suppliers"))[0].ContactNumber, "01001234567");
    assert.equal((await call("reports/highest"))[0].StockQuantity, 50);
    assert.equal(
      (await call("reports/suppliers"))[0].SupplierName,
      "FreshFoods",
    );
    assert.equal((await call("reports/unsold")).length, 2);
    assert.deepEqual(await call("reports/sales"), [
      { ProductName: "Milk", QuantitySold: 2, SaleDate: "2025-05-20" },
    ]);
    assert.deepEqual(
      (await call("reports/totals")).map((x) => Number(x.TotalSold)).sort(),
      [0, 0, 2],
    );
    await call("products/bread/price", "PATCH");
    assert.equal((await call("products/2")).Price, "25.00");
    await call("products/eggs", "DELETE");
    await call("products/3", "GET", undefined, 404);
    for (const [name, method] of [
      ["category", "POST"],
      ["category", "DELETE"],
      ["contact", "PATCH"],
      ["name", "PATCH"],
    ])
      await call("schema/" + name, method, null, 204);
    const supplier = { SupplierName: "Farm", ContactNumber: "010" };
    const { SupplierID } = await call("suppliers", "POST", supplier);
    await call("suppliers/" + SupplierID, "PUT", {
      ...supplier,
      SupplierName: "Farms",
    });
    const product = {
      SupplierID,
      ProductName: "Tea",
      Price: 10,
      StockQuantity: 5,
    };
    const { ProductID } = await call("products", "POST", product);
    await call("products/" + ProductID, "PUT", { ...product, Price: 11 });
    await call("suppliers/" + SupplierID, "DELETE", null, 409);
    await call("products/" + ProductID, "DELETE");
    await call("suppliers/" + SupplierID, "DELETE");
    await call("sales", "POST", {
      ProductID: 1,
      QuantitySold: 1,
      SaleDate: "2025-06-01",
    });
    await call("sales", "POST", {}, 400);
    assert.equal((await call("sales")).length, 2);
    assert.equal((await call("products/1/sales")).length, 2);
    console.log("All integration checks passed");
  } finally {
    server.close();
    await pool.query("DROP DATABASE ??", [process.env.DB_NAME]);
  }
}
test().finally(() => pool.end());
