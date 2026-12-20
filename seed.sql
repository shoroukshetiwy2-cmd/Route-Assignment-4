START TRANSACTION;
INSERT INTO Suppliers (SupplierName, ContactNumber) VALUES ('FreshFoods','01001234567');
SET @supplier = LAST_INSERT_ID();
INSERT INTO Products (ProductName, Price, StockQuantity, SupplierID)
VALUES ('Milk',15.00,50,@supplier), ('Bread',10.00,30,@supplier), ('Eggs',20.00,40,@supplier);
INSERT INTO Sales (ProductID, QuantitySold, SaleDate) VALUES (LAST_INSERT_ID(),2,'2025-05-20');
COMMIT;
