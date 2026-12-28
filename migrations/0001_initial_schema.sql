-- noinspection SqlDialectInspectionForFile

-- Migration: Initial schema
-- Version: 0001
--
-- One table, and what it is NOT is half the design.
--
-- conversation_logs is the record and the proof. Each row is one turn: what was
-- asked, what was answered, and the hashes that make the conversation it belongs
-- to tamper-evident. There is no conversations table — a conversation is the set
-- of rows sharing a chain_id. The chain is minted on the first message and
-- inherited by every later turn through context_hash, which is why that index is
-- UNIQUE: it is the lookup that decides whether a client-sent history is one
-- this worker actually produced.
--
-- There is no usage table either. Nothing here meters spend, because the worker
-- reaches the model only through AI Gateway, which holds the budget, the rate
-- limit and the key that pays for the call. A second, coarser copy of that
-- accounting used to live here and disagreed with the bill: it counted tokens
-- while the charge is money, and it recorded cache reads at ten times their
-- cost. The per-turn tokens_in/tokens_out below are the record of what a
-- conversation cost, not a meter anything reads back.
--
-- The set of rows in a chain is a tree, not a list, and reading it back has to
-- account for it. Any client holding a conversation can continue it, so two tabs
-- open on the same conversation both anchor on the same context_hash row, both
-- compute the same block_index, and both insert. block_index is therefore depth
-- along a branch, not a unique position: one chain_id may hold sibling rows at
-- the same index, and ordering a chain by block_index interleaves branches into
-- a transcript that was never said. The reliable read is to select the chain by
-- chain_id and walk prev_hash -> block_hash back from whichever row is the
-- branch tip (a row whose block_hash appears as no other row's prev_hash).
-- Every branch verifies on its own; branching is not corruption.
--
-- The one case where a sibling insert fails is two branches producing byte-
-- identical turns, which collide on the UNIQUE context_hash. The answer has
-- already been streamed by then, so the visitor watches it arrive and then sees
-- it replaced by an error — the client closes the in-flight response rather
-- than appending to it — and that turn stays out of the chain.
--
-- Indexes: the worker itself makes exactly one SELECT against this table, the
-- context_hash lookup, and that index is UNIQUE because the lookup is what
-- decides whether a client-sent history is one this worker produced. The daily
-- deletion finds the turns past their ninety days by created_at, and so does a
-- request to delete a record. The other two carry no query of the worker's;
-- they are here for whoever reads this table — pulling a whole conversation by
-- chain_id before walking it by prev_hash (chain_id, block_index), and finding
-- the turns that came from one address (ip).

CREATE TABLE IF NOT EXISTS conversation_logs (
  id                  INTEGER PRIMARY KEY AUTOINCREMENT,

  -- Chain: which conversation this turn belongs to, and where in it.
  chain_id            TEXT NOT NULL,     -- 32 random bytes, hex; minted at the first turn
  block_hash          TEXT NOT NULL,     -- SHA-256 over this turn's canonical fields
  prev_hash           TEXT,              -- previous block_hash; NULL on the first turn
  block_index         INTEGER NOT NULL,  -- 0-based depth along a branch, NOT unique in a chain

  -- Continuation key: a SHA-256 chain over the conversation INCLUDING this
  -- turn, started from the conversation's key (src/integrity/chain.ts) — the
  -- value the next turn's prior context hashes to. The key is not stored, so
  -- this column is not re-derived from the rows; block_hash is.
  context_hash        TEXT NOT NULL,

  -- The turn itself.
  user_message        TEXT NOT NULL,
  assistant_response  TEXT NOT NULL,

  -- Metadata. None of it is read by the worker and none of it is covered by the
  -- hash chain, which spans user_message and assistant_response only.
  --
  -- locale is what makes a logged turn reproducible: it names which llms-full
  -- file was in the system prompt, and the two locales feed the model different
  -- site content. That is not recoverable from the stored text — a short answer
  -- carries no reliable signal of the language it was produced under.
  locale              TEXT DEFAULT 'tr',
  model               TEXT NOT NULL,
  tokens_in           INTEGER NOT NULL,
  tokens_out          INTEGER NOT NULL,
  latency_ms          INTEGER NOT NULL,
  created_at          INTEGER NOT NULL,  -- Unix epoch milliseconds (Date.now())

  -- Where the turn came from: the visitor's address, the id Cloudflare gave the
  -- request, and what Cloudflare said of the address when the turn arrived (the
  -- data centre that took the request, the network the address belongs to, the
  -- place it is put at). It is what Cloudflare held at that moment and not a
  -- fact about the address for good, which is why it is kept with the turn.
  -- Every column may be NULL: Cloudflare leaves out what it does not know, and
  -- a request that did not come through its network carries none of it.
  ip                  TEXT,              -- CF-Connecting-IP, as it was sent
  cf_ray              TEXT,              -- CF-Ray, Cloudflare's id for the request
  cf_colo             TEXT,              -- request.cf.colo (IATA code)
  cf_asn              INTEGER,           -- request.cf.asn
  cf_as_organization  TEXT,              -- request.cf.asOrganization
  cf_country          TEXT,              -- request.cf.country (ISO 3166-1 alpha-2)
  cf_region           TEXT,              -- request.cf.region (ISO 3166-2 name)
  cf_region_code      TEXT,              -- request.cf.regionCode (ISO 3166-2 code)
  cf_city             TEXT,              -- request.cf.city
  cf_postal_code      TEXT,              -- request.cf.postalCode
  cf_latitude         REAL,              -- request.cf.latitude, as a number
  cf_longitude        REAL,              -- request.cf.longitude, as a number
  cf_timezone         TEXT,              -- request.cf.timezone (IANA name)
  cf_continent        TEXT               -- request.cf.continent (two letters)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_context_hash ON conversation_logs(context_hash);
CREATE INDEX IF NOT EXISTS idx_chain_block ON conversation_logs(chain_id, block_index);
CREATE INDEX IF NOT EXISTS idx_logs_created ON conversation_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_logs_ip ON conversation_logs(ip);
