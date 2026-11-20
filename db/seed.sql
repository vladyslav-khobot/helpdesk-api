INSERT INTO tickets (title, description, status, priority)
VALUES ('Sign in error', 'Something went wrong', 'open', 'high'),
       ('Saving profile error', 'Cannot save avatar', 'in_progress', 'low'),
       ('Page not found', 'Redirect from the root page', 'closed', 'low'),
       ('Refund issue', 'Cannot revert payment', 'open', 'medium'),
       ('Unknown', 'Clarify the issue in chat with a customer', 'in_progress', 'medium'),
       ('Account deletion', 'Cannot find how to delete account', 'closed', 'high')
RETURNING id, title, description, status, created_at, priority;
