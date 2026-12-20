CREATE USER 'store_manager'@'localhost' IDENTIFIED BY RANDOM PASSWORD;
GRANT SELECT, INSERT, UPDATE ON RetailStore.* TO 'store_manager'@'localhost';
REVOKE UPDATE ON RetailStore.* FROM 'store_manager'@'localhost';
GRANT DELETE ON RetailStore.Sales TO 'store_manager'@'localhost';
SHOW GRANTS FOR 'store_manager'@'localhost';
