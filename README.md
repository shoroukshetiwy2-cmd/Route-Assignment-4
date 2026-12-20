# Database assignment

## 1 · Musicana Records

```mermaid
erDiagram
    MUSICIAN }o--o{ INSTRUMENT : plays
    MUSICIAN }|--o{ SONG : performs
    MUSICIAN ||--o{ ALBUM : produces
    ALBUM |o--|{ SONG : contains
    MUSICIAN {
        int MusicianID PK
        string Name
        string Street
        string City
        string Phone
    }
    INSTRUMENT {
        string InstrumentName PK
        string MusicalKey
    }
    ALBUM {
        int AlbumID PK
        string Title UK
        date CopyrightDate
    }
    SONG {
        string Title PK
        string Author
    }
```

Street and City form the address. Each album has one producer and at least one song. A song may be unassigned or belong to one album. Every song has at least one performer. Playing an instrument and performing a song are independent many-to-many relationships.

## 2 · User and product mapping

```mermaid
erDiagram
    USERS ||--o{ USER_PHONES : has
    USERS ||--o{ PRODUCTS : owns
    USERS {
        int id PK
        varchar email UK
        varchar firstName
        varchar lastName
        varchar role
        varchar password
    }
    USER_PHONES {
        int userId PK,FK
        varchar phone PK
    }
    PRODUCTS {
        int id PK
        varchar name
        int stock
        decimal price
        boolean isDeleted
        int ownerId FK
    }
```

Both underlined user attributes are candidate keys. Use id as the primary key and require a unique, non-null email. Split userName into firstName and lastName. Store a password hash in password. Each (userId, phone) pair is unique. Both userId and ownerId reference USERS.id. The foreign key on the product side implements one-to-many ownership, assuming each product has an owner.

## 3 · Retail API

Use Node.js 24 and MySQL 8.4 on localhost. Run npm ci. Set DB_USER, DB_PASSWORD and DB_PORT in a local .env file if needed. Defaults are root, an empty password and 3306. The setup account needs database and table creation, CRUD and ALTER privileges.

1. Run `npm start` to initialize RetailStore and listen on http://127.0.0.1:3000. This local exercise exposes schema changes without authentication. Keep it on loopback.
2. In a second terminal run `mysql -u root -p RetailStore < seed.sql` once on the fresh database. The first generated product ID identifies Milk. Sales are historical records and stock is a separately maintained snapshot.
3. As a database administrator run `mysql -u root -p < permissions.sql` once. Save the generated password securely. The final grants allow reading and inserting across RetailStore and deleting only from Sales.
4. Run `npm test` with a MySQL account able to create and drop a temporary test database. Tests create a uniquely named database and remove it afterward.

| Task | Method and path |
|---|---|
| Products | GET, POST /products · GET, PUT, DELETE /products/:id |
| Suppliers | GET, POST /suppliers · GET, PUT, DELETE /suppliers/:id |
| Sales | POST, GET /sales · GET /products/:id/sales |
| Category | POST /schema/category to add · DELETE /schema/category to drop including its data |
| ContactNumber and ProductName | PATCH /schema/contact · PATCH /schema/name |
| Set Bread to 25.00 | PATCH /products/bread/price |
| Remove Eggs | DELETE /products/eggs |
| Totals including zero sales | GET /reports/totals |
| Highest stock | GET /reports/highest |
| Suppliers starting with F | GET /reports/suppliers |
| Never sold | GET /reports/unsold |
| Sales with product names | GET /reports/sales |

Use Content-Type application/json for POST and PUT records. PUT replaces all original non-ID fields. Example bodies in supplier, product and sale order follow.

```json
{"SupplierName":"FreshFoods","ContactNumber":"01001234567"}
```
```json
{"ProductName":"Milk","Price":15.00,"StockQuantity":50,"SupplierID":1}
```
```json
{"ProductID":1,"QuantitySold":2,"SaleDate":"2025-05-20"}
```

## Bonus

[LeetCode 1581 solution](bonus.txt) counts visits with no matching transaction for each customer.
