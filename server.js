const express = require("express");
const mysql = require("mysql2/promise");
const app = express();
app.use(express.json());
const config = {
  host: "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  dateStrings: true,
};
const database = process.env.DB_NAME || "RetailStore";
const pool = mysql.createPool({ ...config, database });
async function sql(statement, args = []) {
  return (await pool.execute(statement, args))[0];
}
async function init() {
  const connection = await mysql.createConnection(config);
  try {
    await connection.query("CREATE DATABASE IF NOT EXISTS ??", [database]);
  } finally {
    await connection.end();
  }
  await sql(`CREATE TABLE IF NOT EXISTS Suppliers (
 SupplierID INT AUTO_INCREMENT PRIMARY KEY,
 SupplierName VARCHAR(150) NOT NULL, ContactNumber VARCHAR(30) NOT NULL)`);
  await sql(`CREATE TABLE IF NOT EXISTS Products (
 ProductID INT AUTO_INCREMENT PRIMARY KEY, ProductName VARCHAR(150),
 Price DECIMAL(10,2) NOT NULL CHECK(Price>=0),
 StockQuantity INT NOT NULL CHECK(StockQuantity>=0),
 SupplierID INT NOT NULL,
 FOREIGN KEY(SupplierID) REFERENCES Suppliers(SupplierID))`);
  await sql(`CREATE TABLE IF NOT EXISTS Sales (
 SaleID INT AUTO_INCREMENT PRIMARY KEY, ProductID INT NOT NULL,
 QuantitySold INT NOT NULL CHECK(QuantitySold>0), SaleDate DATE NOT NULL,
 FOREIGN KEY(ProductID) REFERENCES Products(ProductID))`);
}
function check(valid) {
  if (!valid) throw Object.assign(new Error("Invalid input"), { status: 400 });
}
function positive(n) {
  return Number.isInteger(n) && n > 0 && n <= 2147483647;
}
app.param("id", (req, res, next) => {
  check(/^\d+$/.test(req.params.id) && positive(Number(req.params.id)));
  next();
});
function result(res, r) {
  if (!r.affectedRows)
    return res.status(404).json({ error: "No matching row" });
  res.json({ affected: r.affectedRows });
}
function list(path, query) {
  app.get(path, async (req, res) =>
    res.json(await sql(query, req.params.id ? [req.params.id] : [])),
  );
}
app.patch("/products/bread/price", async (req, res) =>
  result(
    res,
    await sql("UPDATE Products SET Price=25.00 WHERE ProductName='Bread'"),
  ),
);
app.delete("/products/eggs", async (req, res) =>
  result(res, await sql("DELETE FROM Products WHERE ProductName='Eggs'")),
);
// Identifiers come exclusively from these fixed lists.
function crud(table, id, columns) {
  const path = "/" + table.toLowerCase();
  list(path, "SELECT * FROM " + table + " ORDER BY " + id);
  const where = " WHERE " + id + "=?";
  app.get(path + "/:id", async (req, res) => {
    const [row] = await sql("SELECT * FROM " + table + where, [req.params.id]);
    if (!row) return res.sendStatus(404);
    res.json(row);
  });
  function values(body) {
    return columns.map((key) => {
      const v = body?.[key];
      if (key === "Price")
        check(
          ["number", "string"].includes(typeof v) &&
            /^\d{1,8}(\.\d{1,2})?$/.test(String(v)),
        );
      else if (key === "StockQuantity") check(v === 0 || positive(v));
      else if (key === "SupplierID") check(positive(v));
      else check(typeof v === "string" && v.trim().length > 0);
      return v;
    });
  }
  const fields = columns.map((k) => k + "=?").join(",");
  app.post(path, async (req, res) => {
    const r = await sql(
      "INSERT INTO " + table + " SET " + fields,
      values(req.body),
    );
    res.status(201).json({ [id]: r.insertId });
  });
  app.put(path + "/:id", async (req, res) =>
    result(
      res,
      await sql("UPDATE " + table + " SET " + fields + where, [
        ...values(req.body),
        req.params.id,
      ]),
    ),
  );
  app.delete(path + "/:id", async (req, res) =>
    result(res, await sql("DELETE FROM " + table + where, [req.params.id])),
  );
}
crud("Suppliers", "SupplierID", ["SupplierName", "ContactNumber"]);
crud("Products", "ProductID", [
  "ProductName",
  "Price",
  "StockQuantity",
  "SupplierID",
]);
list("/sales", "SELECT * FROM Sales ORDER BY SaleID");
list("/products/:id/sales", "SELECT * FROM Sales WHERE ProductID=?");
app.post("/sales", async (req, res) => {
  const { ProductID, QuantitySold, SaleDate } = req.body || {};
  check(
    positive(ProductID) &&
      positive(QuantitySold) &&
      /^\d{4}-\d\d-\d\d$/.test(SaleDate),
  );
  const r = await sql(
    "INSERT INTO Sales(ProductID,QuantitySold,SaleDate) VALUES(?,?,?)",
    [ProductID, QuantitySold, SaleDate],
  );
  res.status(201).json({ SaleID: r.insertId });
});
function alter(method, path, query) {
  app[method]("/schema/" + path, async (req, res) => {
    await sql("ALTER TABLE " + query);
    res.sendStatus(204);
  });
}
alter("post", "category", "Products ADD COLUMN Category VARCHAR(100)");
alter("delete", "category", "Products DROP COLUMN Category");
alter(
  "patch",
  "contact",
  "Suppliers MODIFY ContactNumber VARCHAR(15) NOT NULL",
);
alter("patch", "name", "Products MODIFY ProductName VARCHAR(150) NOT NULL");
list(
  "/reports/totals",
  `SELECT p.ProductID,p.ProductName,COALESCE(SUM(s.QuantitySold),0) AS TotalSold
 FROM Products p LEFT JOIN Sales s USING(ProductID) GROUP BY p.ProductID,p.ProductName`,
);
list(
  "/reports/highest",
  "SELECT * FROM Products ORDER BY StockQuantity DESC,ProductID LIMIT 1",
);
list(
  "/reports/suppliers",
  "SELECT * FROM Suppliers WHERE SupplierName LIKE 'F%'",
);
list(
  "/reports/unsold",
  "SELECT * FROM Products p WHERE NOT EXISTS (SELECT 1 FROM Sales s WHERE s.ProductID=p.ProductID)",
);
list(
  "/reports/sales",
  "SELECT ProductName,QuantitySold,SaleDate FROM Sales JOIN Products USING(ProductID)",
);
app.use((err, req, res, next) => {
  const status =
    err.status ||
    ([1451, 1452, 1060, 1091].includes(err.errno)
      ? 409
      : err.sqlState?.startsWith("22")
        ? 400
        : 500);
  res
    .status(status)
    .json({
      error:
        status === 409
          ? "Relationship or schema conflict"
          : status === 400
            ? "Invalid input"
            : "Request failed",
    });
});
if (require.main === module)
  init()
    .then(() =>
      app.listen(3000, "127.0.0.1", () => console.log("http://127.0.0.1:3000")),
    )
    .catch((e) => {
      console.error(e.message);
      process.exitCode = 1;
      pool.end();
    });
module.exports = { app, init, pool };
