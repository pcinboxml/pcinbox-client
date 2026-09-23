-- =============================================================================
-- Módulo POS — DDL consolidado + checklist de entorno
-- =============================================================================
-- Fuente de verdad: pcinbox-server/prisma/schema.prisma
-- Migraciones: 20260825_pos_* … 20260914_pos_* (+ cotizaciones previas)
-- Motor: MySQL 8+ / MariaDB 10.5+ (InnoDB, utf8mb4)
--
-- Incluye:
--   • ALTER products: requiresSerial, warrantyMonths, warrantyMode
--       (TechSmart=12m; PCinBOX isPC=12m; componentes PCinBOX = elegir en POS;
--        DicoTech = cargar por producto; NULL meses = según marca / elegir)
--   • ALTER cotizaciones: linesJson (cotización → POS)
--   • ALTER users.role: enum + 'support'
--   • Tablas: pos_sales, pos_sale_items, pos_payments, pos_sale_events,
--             inventory_movements, pos_cash_sessions, pos_cash_movements,
--             pos_folio_seq, product_serials (+ warrantyMode)
--   • Índices de escala, FKs, seed folio + seed garantías por proveedor
--
-- Prerrequisitos (ya deben existir en la BD):
--   providers, branches, products, product_stock, users, cotizaciones
--   (opcional OpenPay): link_pagos en la misma BD (schema pasarela)
--
-- Uso:
--   1) BD sin POS  → ejecuta este archivo completo.
--   2) BD parcial  → CREATE IF NOT EXISTS + ALTERs idempotentes.
--   3) Tras el SQL → configura variables de entorno (sección final).
--
-- NO crea: link_pagos, branches, products base, GRANTs SQL, vistas/SP.
-- Productos placeholder __POS_MANUAL__ / __POS_SERVICE__ se crean en runtime.
-- Folio: PV-####### (7 dígitos) vía SELECT … FOR UPDATE en pos_folio_seq.
-- =============================================================================
-- Terminal de ejecución: mysql -u root -p pos_module_full.sql
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

-- -----------------------------------------------------------------------------
-- 1) Columnas en `products` (series / garantía)
-- -----------------------------------------------------------------------------
SET @has_requires := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'products'
    AND COLUMN_NAME = 'requiresSerial'
);
SET @sql_requires := IF(
  @has_requires = 0,
  'ALTER TABLE `products` ADD COLUMN `requiresSerial` TINYINT(1) NOT NULL DEFAULT 0',
  'SELECT 1'
);
PREPARE stmt FROM @sql_requires; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_warranty := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'products'
    AND COLUMN_NAME = 'warrantyMonths'
);
SET @sql_warranty := IF(
  @has_warranty = 0,
  'ALTER TABLE `products` ADD COLUMN `warrantyMonths` INT NULL',
  'SELECT 1'
);
PREPARE stmt FROM @sql_warranty; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has_warranty_mode := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'products'
    AND COLUMN_NAME = 'warrantyMode'
);
SET @sql_warranty_mode := IF(
  @has_warranty_mode = 0,
  'ALTER TABLE `products` ADD COLUMN `warrantyMode` VARCHAR(32) NULL AFTER `warrantyMonths`',
  'SELECT 1'
);
PREPARE stmt FROM @sql_warranty_mode; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- -----------------------------------------------------------------------------
-- 1b) Seed garantías de catálogo (idempotente / re-ejecutable)
--     providerId 2 TechSmart → 12 meses fijo
--     providerId 1 PCinBOX + isPC → 12 meses fijo
--     providerId 1 componentes → NULL (selector en cobro)
--     providerId 3 DicoTech → se carga a mano por producto (no tocar aquí)
-- -----------------------------------------------------------------------------
UPDATE `products`
SET `warrantyMonths` = 12,
    `warrantyMode` = 'months'
WHERE `providerId` = 2
  AND (
    `warrantyMonths` IS NULL
    OR `warrantyMonths` <> 12
    OR `warrantyMode` IS NULL
    OR `warrantyMode` <> 'months'
  );

UPDATE `products`
SET `warrantyMonths` = 12,
    `warrantyMode` = 'months'
WHERE `providerId` = 1
  AND `isPC` = 1
  AND (
    `warrantyMonths` IS NULL
    OR `warrantyMonths` <> 12
    OR `warrantyMode` IS NULL
    OR `warrantyMode` <> 'months'
  );

-- Catálogo con meses ya definidos → alinear mode
UPDATE `products`
SET `warrantyMode` = 'months'
WHERE `warrantyMonths` IS NOT NULL
  AND `warrantyMonths` > 0
  AND (`warrantyMode` IS NULL OR `warrantyMode` = '');

-- -----------------------------------------------------------------------------
-- 2) Columna en `cotizaciones` (cotización web → carrito POS)
-- -----------------------------------------------------------------------------
SET @has_lines := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'cotizaciones'
    AND COLUMN_NAME = 'linesJson'
);
SET @sql_lines := IF(
  @has_lines = 0,
  'ALTER TABLE `cotizaciones` ADD COLUMN `linesJson` JSON NULL',
  'SELECT 1'
);
PREPARE stmt FROM @sql_lines; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- -----------------------------------------------------------------------------
-- 3) Rol `support` en `users` (cajeros / vendedores POS)
-- -----------------------------------------------------------------------------
-- Ajusta el ENUM si tu BD ya tiene más valores; no borra roles existentes.
-- Acceso API POS: role IN ('admin', 'support') — MiddlePosRoute.
ALTER TABLE `users`
  MODIFY COLUMN `role` ENUM('customer', 'provider', 'admin', 'support') NOT NULL DEFAULT 'customer';

-- =============================================================================
-- 4) Tablas del módulo POS (definición FINAL)
-- =============================================================================

-- 4.1 Ventas de mostrador
-- status: completed | cancelled | pending_payment
-- eventType (código, no CHECK): created, serials_pending, openpay_link_*,
--   payment_confirmed, cancelled
CREATE TABLE IF NOT EXISTS `pos_sales` (
  `idPosSale` BIGINT NOT NULL AUTO_INCREMENT,
  `folio` VARCHAR(32) NOT NULL,
  `branchId` BIGINT NOT NULL,
  `cashierUserId` BIGINT NOT NULL,
  `customerUserId` BIGINT NULL,
  `customerName` VARCHAR(255) NULL,
  `status` ENUM('completed', 'cancelled', 'pending_payment') NOT NULL DEFAULT 'completed',
  `subtotal` DECIMAL(12, 2) NOT NULL,
  `discountTotal` DECIMAL(12, 2) NOT NULL DEFAULT 0,
  `total` DECIMAL(12, 2) NOT NULL,
  `notes` TEXT NULL,
  `requiredFactura` TINYINT(1) NOT NULL DEFAULT 0,
  `cancelReason` TEXT NULL,
  `cancelledAt` DATETIME NULL,
  `cancelledByUserId` BIGINT NULL,
  `customerEmail` VARCHAR(255) NULL,
  `customerPhone` VARCHAR(45) NULL,
  `paymentLinkUrl` TEXT NULL,
  `checkoutLinkUrl` TEXT NULL,
  `linkReferencia` VARCHAR(64) NULL,
  `idLinkPago` INT NULL COMMENT 'Ref. link_pagos.idLinkPago (pasarela; sin FK)',
  `cashSessionId` BIGINT NULL,
  `quoteNumber` VARCHAR(64) NULL,
  `idempotencyKey` VARCHAR(64) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`idPosSale`),
  UNIQUE KEY `uk_pos_sales_folio` (`folio`),
  UNIQUE KEY `uk_pos_sales_idempotencyKey` (`idempotencyKey`),
  KEY `idx_pos_sales_branchId` (`branchId`),
  KEY `idx_pos_sales_cashierUserId` (`cashierUserId`),
  KEY `idx_pos_sales_customerUserId` (`customerUserId`),
  KEY `idx_pos_sales_status_createdAt` (`status`, `createdAt`),
  KEY `idx_pos_sales_createdAt` (`createdAt`),
  KEY `idx_pos_sales_cashSessionId` (`cashSessionId`),
  KEY `idx_pos_sales_quoteNumber` (`quoteNumber`),
  KEY `idx_pos_sales_branch_createdAt` (`branchId`, `createdAt`),
  KEY `idx_pos_sales_customerName` (`customerName`),
  KEY `idx_pos_sales_idLinkPago` (`idLinkPago`),
  KEY `idx_pos_sales_linkReferencia` (`linkReferencia`),
  CONSTRAINT `fk_pos_sales_branchId`
    FOREIGN KEY (`branchId`) REFERENCES `branches` (`idBranche`)
    ON DELETE NO ACTION ON UPDATE NO ACTION,
  CONSTRAINT `fk_pos_sales_cashierUserId`
    FOREIGN KEY (`cashierUserId`) REFERENCES `users` (`idUser`)
    ON DELETE NO ACTION ON UPDATE NO ACTION,
  CONSTRAINT `fk_pos_sales_customerUserId`
    FOREIGN KEY (`customerUserId`) REFERENCES `users` (`idUser`)
    ON DELETE NO ACTION ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4.2 Líneas de venta
CREATE TABLE IF NOT EXISTS `pos_sale_items` (
  `idPosSaleItem` BIGINT NOT NULL AUTO_INCREMENT,
  `posSaleId` BIGINT NOT NULL,
  `productId` BIGINT NOT NULL,
  `branchId` BIGINT NULL COMMENT 'Bodega de origen del stock',
  `productName` VARCHAR(255) NOT NULL,
  `productSku` VARCHAR(255) NULL,
  `productUpc` VARCHAR(255) NULL,
  `quantity` INT NOT NULL,
  `unitPrice` DECIMAL(12, 2) NOT NULL,
  `discountPct` DECIMAL(5, 2) NOT NULL DEFAULT 0,
  `lineTotal` DECIMAL(12, 2) NOT NULL,
  PRIMARY KEY (`idPosSaleItem`),
  KEY `idx_pos_sale_items_posSaleId` (`posSaleId`),
  KEY `idx_pos_sale_items_productId` (`productId`),
  KEY `idx_pos_sale_items_branchId` (`branchId`),
  CONSTRAINT `fk_pos_sale_items_posSaleId`
    FOREIGN KEY (`posSaleId`) REFERENCES `pos_sales` (`idPosSale`)
    ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `fk_pos_sale_items_productId`
    FOREIGN KEY (`productId`) REFERENCES `products` (`idProduct`)
    ON DELETE NO ACTION ON UPDATE NO ACTION,
  CONSTRAINT `fk_pos_sale_items_branchId`
    FOREIGN KEY (`branchId`) REFERENCES `branches` (`idBranche`)
    ON DELETE NO ACTION ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4.3 Pagos
CREATE TABLE IF NOT EXISTS `pos_payments` (
  `idPosPayment` BIGINT NOT NULL AUTO_INCREMENT,
  `posSaleId` BIGINT NOT NULL,
  `method` ENUM(
    'efectivo_sucursal',
    'tarjeta_sucursal',
    'tarjeta_credito_sucursal',
    'tarjeta_debito_sucursal',
    'transferencia_bancaria',
    'openpay_link',
    'otro'
  ) NOT NULL,
  `amount` DECIMAL(12, 2) NOT NULL,
  `reference` VARCHAR(255) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`idPosPayment`),
  KEY `idx_pos_payments_posSaleId` (`posSaleId`),
  CONSTRAINT `fk_pos_payments_posSaleId`
    FOREIGN KEY (`posSaleId`) REFERENCES `pos_sales` (`idPosSale`)
    ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4.4 Eventos / bitácora de venta
CREATE TABLE IF NOT EXISTS `pos_sale_events` (
  `idPosSaleEvent` BIGINT NOT NULL AUTO_INCREMENT,
  `posSaleId` BIGINT NOT NULL,
  `userId` BIGINT NULL,
  `eventType` VARCHAR(64) NOT NULL,
  `reason` TEXT NULL,
  `payload` JSON NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`idPosSaleEvent`),
  KEY `idx_pos_sale_events_posSaleId` (`posSaleId`),
  KEY `idx_pos_sale_events_createdAt` (`createdAt`),
  CONSTRAINT `fk_pos_sale_events_posSaleId`
    FOREIGN KEY (`posSaleId`) REFERENCES `pos_sales` (`idPosSale`)
    ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `fk_pos_sale_events_userId`
    FOREIGN KEY (`userId`) REFERENCES `users` (`idUser`)
    ON DELETE NO ACTION ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4.5 Movimientos de inventario
-- reason típicos POS: pos_sale | pos_cancel ; refType: pos_sale
CREATE TABLE IF NOT EXISTS `inventory_movements` (
  `idInventoryMovement` BIGINT NOT NULL AUTO_INCREMENT,
  `productId` BIGINT NOT NULL,
  `branchId` BIGINT NULL,
  `userId` BIGINT NULL,
  `delta` INT NOT NULL,
  `reason` VARCHAR(64) NOT NULL,
  `refType` VARCHAR(64) NULL,
  `refId` VARCHAR(64) NULL,
  `note` VARCHAR(255) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`idInventoryMovement`),
  KEY `idx_inventory_movements_product_created` (`productId`, `createdAt`),
  KEY `idx_inventory_movements_branchId` (`branchId`),
  KEY `idx_inventory_movements_ref` (`refType`, `refId`),
  KEY `idx_inventory_movements_createdAt` (`createdAt`),
  KEY `idx_inventory_movements_branch_createdAt` (`branchId`, `createdAt`),
  CONSTRAINT `fk_inventory_movements_productId`
    FOREIGN KEY (`productId`) REFERENCES `products` (`idProduct`)
    ON DELETE NO ACTION ON UPDATE NO ACTION,
  CONSTRAINT `fk_inventory_movements_branchId`
    FOREIGN KEY (`branchId`) REFERENCES `branches` (`idBranche`)
    ON DELETE NO ACTION ON UPDATE NO ACTION,
  CONSTRAINT `fk_inventory_movements_userId`
    FOREIGN KEY (`userId`) REFERENCES `users` (`idUser`)
    ON DELETE NO ACTION ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4.6 Sesiones de caja
-- openBranchKey: UNIQUE con NULL → solo 1 sesión 'open' por branchId
CREATE TABLE IF NOT EXISTS `pos_cash_sessions` (
  `idCashSession` BIGINT NOT NULL AUTO_INCREMENT,
  `branchId` BIGINT NOT NULL,
  `openedByUserId` BIGINT NOT NULL,
  `closedByUserId` BIGINT NULL,
  `status` ENUM('open', 'closed') NOT NULL DEFAULT 'open',
  `openingFloat` DECIMAL(12, 2) NOT NULL,
  `closingCounted` DECIMAL(12, 2) NULL,
  `expectedCash` DECIMAL(12, 2) NULL,
  `difference` DECIMAL(12, 2) NULL,
  `differenceReason` VARCHAR(500) NULL,
  `notes` TEXT NULL,
  `openedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `closedAt` DATETIME NULL,
  `openBranchKey` BIGINT
    GENERATED ALWAYS AS (CASE WHEN `status` = 'open' THEN `branchId` ELSE NULL END) STORED,
  PRIMARY KEY (`idCashSession`),
  UNIQUE KEY `uk_pos_cash_one_open_per_branch` (`openBranchKey`),
  KEY `idx_pos_cash_sessions_branch_status` (`branchId`, `status`),
  KEY `idx_pos_cash_sessions_openedAt` (`openedAt`),
  CONSTRAINT `fk_pos_cash_sessions_branchId`
    FOREIGN KEY (`branchId`) REFERENCES `branches` (`idBranche`)
    ON DELETE NO ACTION ON UPDATE NO ACTION,
  CONSTRAINT `fk_pos_cash_sessions_openedBy`
    FOREIGN KEY (`openedByUserId`) REFERENCES `users` (`idUser`)
    ON DELETE NO ACTION ON UPDATE NO ACTION,
  CONSTRAINT `fk_pos_cash_sessions_closedBy`
    FOREIGN KEY (`closedByUserId`) REFERENCES `users` (`idUser`)
    ON DELETE NO ACTION ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4.7 Movimientos de caja
CREATE TABLE IF NOT EXISTS `pos_cash_movements` (
  `idCashMovement` BIGINT NOT NULL AUTO_INCREMENT,
  `cashSessionId` BIGINT NOT NULL,
  `userId` BIGINT NOT NULL,
  `type` ENUM('cash_in', 'cash_out', 'sale_cash', 'sale_cash_void') NOT NULL,
  `amount` DECIMAL(12, 2) NOT NULL,
  `reason` VARCHAR(255) NULL,
  `posSaleId` BIGINT NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`idCashMovement`),
  KEY `idx_pos_cash_movements_session` (`cashSessionId`),
  KEY `idx_pos_cash_movements_createdAt` (`createdAt`),
  KEY `idx_pos_cash_movements_session_createdAt` (`cashSessionId`, `createdAt`),
  KEY `idx_pos_cash_movements_posSaleId` (`posSaleId`),
  KEY `idx_pos_cash_movements_sale_type` (`posSaleId`, `type`),
  CONSTRAINT `fk_pos_cash_movements_session`
    FOREIGN KEY (`cashSessionId`) REFERENCES `pos_cash_sessions` (`idCashSession`)
    ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `fk_pos_cash_movements_userId`
    FOREIGN KEY (`userId`) REFERENCES `users` (`idUser`)
    ON DELETE NO ACTION ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- FK venta → sesión de caja (si la tabla ya existía sin ella)
SET @has_fk_cash := (
  SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'pos_sales'
    AND CONSTRAINT_NAME = 'fk_pos_sales_cashSessionId'
);
SET @sql_fk_cash := IF(
  @has_fk_cash = 0,
  'ALTER TABLE `pos_sales` ADD CONSTRAINT `fk_pos_sales_cashSessionId` FOREIGN KEY (`cashSessionId`) REFERENCES `pos_cash_sessions` (`idCashSession`) ON DELETE NO ACTION ON UPDATE NO ACTION',
  'SELECT 1'
);
PREPARE stmt FROM @sql_fk_cash; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 4.8 Contador de folios (una sola fila id=1)
CREATE TABLE IF NOT EXISTS `pos_folio_seq` (
  `id` INT NOT NULL DEFAULT 1,
  `next_val` BIGINT NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO `pos_folio_seq` (`id`, `next_val`)
SELECT 1, COALESCE((SELECT MAX(`idPosSale`) FROM `pos_sales`), 0) + 1
WHERE NOT EXISTS (SELECT 1 FROM `pos_folio_seq` WHERE `id` = 1);

-- 4.9 Series / garantías
CREATE TABLE IF NOT EXISTS `product_serials` (
  `idProductSerial` BIGINT NOT NULL AUTO_INCREMENT,
  `productId` BIGINT NOT NULL,
  `serialNumber` VARCHAR(128) NOT NULL,
  `branchId` BIGINT NULL,
  `status` ENUM('available', 'sold', 'rma', 'returned') NOT NULL DEFAULT 'available',
  `posSaleId` BIGINT NULL,
  `posSaleItemId` BIGINT NULL,
  `customerUserId` BIGINT NULL,
  `customerName` VARCHAR(255) NULL,
  `soldAt` DATETIME NULL,
  `warrantyMonths` INT NULL,
  `warrantyMode` VARCHAR(32) NULL,
  `warrantyExpiresAt` DATETIME NULL,
  `notes` VARCHAR(500) NULL,
  `createdAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`idProductSerial`),
  UNIQUE KEY `uk_product_serials_serialNumber` (`serialNumber`),
  KEY `idx_product_serials_productId` (`productId`),
  KEY `idx_product_serials_status` (`status`),
  KEY `idx_product_serials_posSaleId` (`posSaleId`),
  KEY `idx_product_serials_branchId` (`branchId`),
  KEY `idx_product_serials_posSaleItemId` (`posSaleItemId`),
  KEY `idx_product_serials_updatedAt` (`updatedAt`),
  KEY `idx_product_serials_product_status` (`productId`, `status`),
  CONSTRAINT `fk_product_serials_productId`
    FOREIGN KEY (`productId`) REFERENCES `products` (`idProduct`)
    ON DELETE NO ACTION ON UPDATE NO ACTION,
  CONSTRAINT `fk_product_serials_branchId`
    FOREIGN KEY (`branchId`) REFERENCES `branches` (`idBranche`)
    ON DELETE NO ACTION ON UPDATE NO ACTION,
  CONSTRAINT `fk_product_serials_posSaleId`
    FOREIGN KEY (`posSaleId`) REFERENCES `pos_sales` (`idPosSale`)
    ON DELETE NO ACTION ON UPDATE NO ACTION,
  CONSTRAINT `fk_product_serials_posSaleItemId`
    FOREIGN KEY (`posSaleItemId`) REFERENCES `pos_sale_items` (`idPosSaleItem`)
    ON DELETE NO ACTION ON UPDATE NO ACTION,
  CONSTRAINT `fk_product_serials_customer`
    FOREIGN KEY (`customerUserId`) REFERENCES `users` (`idUser`)
    ON DELETE NO ACTION ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- warrantyMode en product_serials si la tabla ya existía sin la columna
SET @has_ps_mode := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'product_serials'
    AND COLUMN_NAME = 'warrantyMode'
);
SET @sql_ps_mode := IF(
  @has_ps_mode = 0,
  'ALTER TABLE `product_serials` ADD COLUMN `warrantyMode` VARCHAR(32) NULL AFTER `warrantyMonths`',
  'SELECT 1'
);
PREPARE stmt FROM @sql_ps_mode; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- =============================================================================
-- 5) ALTERs idempotentes (tablas ya existentes con esquema viejo)
-- =============================================================================

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sales' AND COLUMN_NAME = 'requiredFactura');
SET @sql := IF(@col = 0, 'ALTER TABLE `pos_sales` ADD COLUMN `requiredFactura` TINYINT(1) NOT NULL DEFAULT 0 AFTER `notes`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sales' AND COLUMN_NAME = 'customerEmail');
SET @sql := IF(@col = 0, 'ALTER TABLE `pos_sales` ADD COLUMN `customerEmail` VARCHAR(255) NULL', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sales' AND COLUMN_NAME = 'customerPhone');
SET @sql := IF(@col = 0, 'ALTER TABLE `pos_sales` ADD COLUMN `customerPhone` VARCHAR(45) NULL', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sales' AND COLUMN_NAME = 'paymentLinkUrl');
SET @sql := IF(@col = 0, 'ALTER TABLE `pos_sales` ADD COLUMN `paymentLinkUrl` TEXT NULL', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sales' AND COLUMN_NAME = 'checkoutLinkUrl');
SET @sql := IF(@col = 0, 'ALTER TABLE `pos_sales` ADD COLUMN `checkoutLinkUrl` TEXT NULL', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sales' AND COLUMN_NAME = 'linkReferencia');
SET @sql := IF(@col = 0, 'ALTER TABLE `pos_sales` ADD COLUMN `linkReferencia` VARCHAR(64) NULL', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sales' AND COLUMN_NAME = 'idLinkPago');
SET @sql := IF(@col = 0, 'ALTER TABLE `pos_sales` ADD COLUMN `idLinkPago` INT NULL', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sales' AND COLUMN_NAME = 'cashSessionId');
SET @sql := IF(@col = 0, 'ALTER TABLE `pos_sales` ADD COLUMN `cashSessionId` BIGINT NULL', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sales' AND COLUMN_NAME = 'quoteNumber');
SET @sql := IF(@col = 0, 'ALTER TABLE `pos_sales` ADD COLUMN `quoteNumber` VARCHAR(64) NULL', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sales' AND COLUMN_NAME = 'idempotencyKey');
SET @sql := IF(@col = 0, 'ALTER TABLE `pos_sales` ADD COLUMN `idempotencyKey` VARCHAR(64) NULL AFTER `quoteNumber`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sales' AND INDEX_NAME = 'uk_pos_sales_idempotencyKey');
SET @sql := IF(@idx = 0, 'CREATE UNIQUE INDEX `uk_pos_sales_idempotencyKey` ON `pos_sales` (`idempotencyKey`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sale_items' AND COLUMN_NAME = 'branchId');
SET @sql := IF(@col = 0, 'ALTER TABLE `pos_sale_items` ADD COLUMN `branchId` BIGINT NULL AFTER `productId`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_cash_sessions' AND COLUMN_NAME = 'differenceReason');
SET @sql := IF(@col = 0, 'ALTER TABLE `pos_cash_sessions` ADD COLUMN `differenceReason` VARCHAR(500) NULL AFTER `difference`', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col := (SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_cash_sessions' AND COLUMN_NAME = 'openBranchKey');
SET @sql := IF(
  @col = 0,
  'ALTER TABLE `pos_cash_sessions` ADD COLUMN `openBranchKey` BIGINT GENERATED ALWAYS AS (CASE WHEN `status` = ''open'' THEN `branchId` ELSE NULL END) STORED, ADD UNIQUE INDEX `uk_pos_cash_one_open_per_branch` (`openBranchKey`)',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

ALTER TABLE `pos_payments`
  MODIFY COLUMN `method` ENUM(
    'efectivo_sucursal',
    'tarjeta_sucursal',
    'tarjeta_credito_sucursal',
    'tarjeta_debito_sucursal',
    'transferencia_bancaria',
    'openpay_link',
    'otro'
  ) NOT NULL;

-- =============================================================================
-- 6) Índices de escala (crear solo si faltan)
-- =============================================================================

SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sales' AND INDEX_NAME = 'idx_pos_sales_branch_createdAt');
SET @sql := IF(@idx = 0, 'CREATE INDEX `idx_pos_sales_branch_createdAt` ON `pos_sales` (`branchId`, `createdAt`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sales' AND INDEX_NAME = 'idx_pos_sales_customerName');
SET @sql := IF(@idx = 0, 'CREATE INDEX `idx_pos_sales_customerName` ON `pos_sales` (`customerName`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sales' AND INDEX_NAME = 'idx_pos_sales_idLinkPago');
SET @sql := IF(@idx = 0, 'CREATE INDEX `idx_pos_sales_idLinkPago` ON `pos_sales` (`idLinkPago`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sales' AND INDEX_NAME = 'idx_pos_sales_linkReferencia');
SET @sql := IF(@idx = 0, 'CREATE INDEX `idx_pos_sales_linkReferencia` ON `pos_sales` (`linkReferencia`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sales' AND INDEX_NAME = 'idx_pos_sales_quoteNumber');
SET @sql := IF(@idx = 0, 'CREATE INDEX `idx_pos_sales_quoteNumber` ON `pos_sales` (`quoteNumber`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sales' AND INDEX_NAME = 'idx_pos_sales_cashSessionId');
SET @sql := IF(@idx = 0, 'CREATE INDEX `idx_pos_sales_cashSessionId` ON `pos_sales` (`cashSessionId`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- products (búsqueda POS)
SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND INDEX_NAME = 'idx_products_active');
SET @sql := IF(@idx = 0, 'CREATE INDEX `idx_products_active` ON `products` (`active`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND INDEX_NAME = 'idx_products_sku');
SET @sql := IF(@idx = 0, 'CREATE INDEX `idx_products_sku` ON `products` (`sku`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND INDEX_NAME = 'idx_products_upc');
SET @sql := IF(@idx = 0, 'CREATE INDEX `idx_products_upc` ON `products` (`upc`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND INDEX_NAME = 'idx_products_idProductExt');
SET @sql := IF(@idx = 0, 'CREATE INDEX `idx_products_idProductExt` ON `products` (`idProductExt`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- product_serials
SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'product_serials' AND INDEX_NAME = 'idx_product_serials_branchId');
SET @sql := IF(@idx = 0, 'CREATE INDEX `idx_product_serials_branchId` ON `product_serials` (`branchId`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'product_serials' AND INDEX_NAME = 'idx_product_serials_posSaleItemId');
SET @sql := IF(@idx = 0, 'CREATE INDEX `idx_product_serials_posSaleItemId` ON `product_serials` (`posSaleItemId`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'product_serials' AND INDEX_NAME = 'idx_product_serials_updatedAt');
SET @sql := IF(@idx = 0, 'CREATE INDEX `idx_product_serials_updatedAt` ON `product_serials` (`updatedAt`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'product_serials' AND INDEX_NAME = 'idx_product_serials_product_status');
SET @sql := IF(@idx = 0, 'CREATE INDEX `idx_product_serials_product_status` ON `product_serials` (`productId`, `status`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- caja
SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_cash_movements' AND INDEX_NAME = 'idx_pos_cash_movements_session_createdAt');
SET @sql := IF(@idx = 0, 'CREATE INDEX `idx_pos_cash_movements_session_createdAt` ON `pos_cash_movements` (`cashSessionId`, `createdAt`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_cash_movements' AND INDEX_NAME = 'idx_pos_cash_movements_posSaleId');
SET @sql := IF(@idx = 0, 'CREATE INDEX `idx_pos_cash_movements_posSaleId` ON `pos_cash_movements` (`posSaleId`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_cash_movements' AND INDEX_NAME = 'idx_pos_cash_movements_sale_type');
SET @sql := IF(@idx = 0, 'CREATE INDEX `idx_pos_cash_movements_sale_type` ON `pos_cash_movements` (`posSaleId`, `type`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- inventory
SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'inventory_movements' AND INDEX_NAME = 'idx_inventory_movements_createdAt');
SET @sql := IF(@idx = 0, 'CREATE INDEX `idx_inventory_movements_createdAt` ON `inventory_movements` (`createdAt`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'inventory_movements' AND INDEX_NAME = 'idx_inventory_movements_branch_createdAt');
SET @sql := IF(@idx = 0, 'CREATE INDEX `idx_inventory_movements_branch_createdAt` ON `inventory_movements` (`branchId`, `createdAt`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- users (clientes POS)
SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND INDEX_NAME = 'idx_users_email');
SET @sql := IF(@idx = 0, 'CREATE INDEX `idx_users_email` ON `users` (`email`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND INDEX_NAME = 'idx_users_role_active');
SET @sql := IF(@idx = 0, 'CREATE INDEX `idx_users_role_active` ON `users` (`role`, `active`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- pos_sale_items branch index + FK si faltan
SET @idx := (SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sale_items' AND INDEX_NAME = 'idx_pos_sale_items_branchId');
SET @sql := IF(@idx = 0, 'CREATE INDEX `idx_pos_sale_items_branchId` ON `pos_sale_items` (`branchId`)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @fk := (SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sale_items' AND CONSTRAINT_NAME = 'fk_pos_sale_items_branchId');
SET @sql := IF(@fk = 0, 'ALTER TABLE `pos_sale_items` ADD CONSTRAINT `fk_pos_sale_items_branchId` FOREIGN KEY (`branchId`) REFERENCES `branches` (`idBranche`) ON DELETE NO ACTION ON UPDATE NO ACTION', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET FOREIGN_KEY_CHECKS = 1;

-- =============================================================================
-- 7) Verificación rápida (opcional — no falla el script)
-- =============================================================================
-- SELECT 'pos_sales' AS t, COUNT(*) AS n FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sales'
-- UNION ALL SELECT 'pos_sale_items', COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sale_items'
-- UNION ALL SELECT 'pos_payments', COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_payments'
-- UNION ALL SELECT 'pos_sale_events', COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_sale_events'
-- UNION ALL SELECT 'inventory_movements', COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'inventory_movements'
-- UNION ALL SELECT 'pos_cash_sessions', COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_cash_sessions'
-- UNION ALL SELECT 'pos_cash_movements', COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_cash_movements'
-- UNION ALL SELECT 'pos_folio_seq', COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'pos_folio_seq'
-- UNION ALL SELECT 'product_serials', COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'product_serials';
-- SELECT * FROM pos_folio_seq WHERE id = 1;

-- =============================================================================
-- 8) VARIABLES DE ENTORNO — solo las del módulo POS (NO ejecutable)
-- =============================================================================
--
-- --- pcinbox_admin ---
-- NEXT_PUBLIC_API_URL=http://HOST:8000/api/v1   # /pos/*
-- QZ_CERT_PATH=...          # Opcional (default: ./qz-certs/digital-certificate.txt)
-- QZ_PRIVATE_KEY_PATH=...   # Opcional (default: ./qz-certs/private-key.pem)
--
-- (El POS no usa links OpenPay / Mercado Pago ni POS_INTERNAL_SECRET.)
--
-- =============================================================================
-- Fin módulo POS
-- =============================================================================
