ALTER TABLE collins_private.licenses DROP CONSTRAINT licenses_product_check;
ALTER TABLE collins_private.licenses ADD CONSTRAINT licenses_product_check
  CHECK (product IN ('roblox', 'fivem', 'freefire'));

