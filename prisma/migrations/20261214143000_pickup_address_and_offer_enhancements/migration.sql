-- Add configurable pickupAddress on SystemConfig and optional promo badgeText on QuantityDiscount
ALTER TABLE `SystemConfig`
  ADD COLUMN `pickupAddress` VARCHAR(250) NOT NULL DEFAULT '';

UPDATE `SystemConfig` sc
JOIN `Location` l ON l.`tenantId` = sc.`tenantId` AND l.`isMain` = true
SET sc.`pickupAddress` = LEFT(TRIM(l.`address`), 250)
WHERE sc.`pickupAddress` = '' AND l.`address` IS NOT NULL AND TRIM(l.`address`) <> '';

ALTER TABLE `QuantityDiscount`
  ADD COLUMN `badgeText` VARCHAR(40) NULL;
