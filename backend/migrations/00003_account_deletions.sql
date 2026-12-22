-- +goose Up
CREATE TABLE account_deletions (
    user_id UUID PRIMARY KEY,
    clerk_user_id TEXT NOT NULL UNIQUE,
    identity_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    next_attempt TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX account_deletions_due ON account_deletions(next_attempt);

-- Check after the unique index has serialized concurrent inserts and deletes.
-- +goose StatementBegin
CREATE FUNCTION prevent_reprovisioning() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF EXISTS (SELECT FROM account_deletions WHERE clerk_user_id = NEW.clerk_user_id) THEN
        RAISE EXCEPTION 'account deletion pending' USING ERRCODE = 'BT001';
    END IF;
    RETURN NEW;
END;
$$;
-- +goose StatementEnd
CREATE TRIGGER check_account_deletion AFTER INSERT ON users
FOR EACH ROW EXECUTE FUNCTION prevent_reprovisioning();

-- +goose Down
DROP TRIGGER check_account_deletion ON users;
DROP FUNCTION prevent_reprovisioning();
DROP TABLE account_deletions;
