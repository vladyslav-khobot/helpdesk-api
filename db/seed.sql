INSERT INTO tickets (title, description, status)
VALUES ('Sign in error', 'Something went wrong', 'open'),
       ('Saving profile error', 'Cannot save avatar', 'in_progress'),
       ('Page not found', 'Redirect from the root page', 'closed'),
       ('Refund issue', 'Cannot revert payment', 'open'),
       ('Unknown', 'Clarify the issue in chat with a customer', 'in_progress'),
       ('Account deletion', 'Cannot find how to delete account', 'closed')
RETURNING id, title, description, status, created_at;
