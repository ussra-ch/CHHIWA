CREATE TABLE sessions (
  id UUID NOT NULL PRIMARY KEY,
  token_hash CHAR(64) NOT NULL UNIQUE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  expires_at TIMESTAMPTZ(3) NOT NULL,
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX sessions_user_id_idx ON sessions(user_id);
CREATE INDEX sessions_expires_at_idx ON sessions(expires_at);
ALTER TABLE orders ADD COLUMN checkout_key UUID,
  ADD COLUMN request_hash CHAR(64), ADD COLUMN guest_token_hash CHAR(64);
CREATE UNIQUE INDEX orders_checkout_key_key ON orders(checkout_key);
ALTER TABLE chatbot_conversations ADD COLUMN guest_token_hash CHAR(64);
ALTER TABLE chatbot_conversations ADD COLUMN version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE menu_items ADD COLUMN dietary_tags TEXT[] NOT NULL DEFAULT '{}',
  ADD CONSTRAINT menu_items_dietary_tags_check CHECK (dietary_tags <@ ARRAY['VEGETARIAN', 'VEGAN']::TEXT[]);
