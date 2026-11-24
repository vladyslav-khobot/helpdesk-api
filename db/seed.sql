INSERT INTO tickets (title, description, status, priority, created_at)
VALUES ('Sign in error', 'Something went wrong', 'open', 'high', now() - interval '5 seconds'),
       ('Saving profile error', 'Cannot save avatar', 'in_progress', 'low', now() - interval '5 seconds'),
       ('Page not found', 'Redirect from the root page', 'closed', 'low', now() - interval '5 seconds'),
       ('Refund issue', 'Cannot revert payment', 'open', 'medium', now() - interval '5 seconds'),
       ('Unknown', 'Clarify the issue in chat with a customer', 'in_progress', 'medium', now() - interval '5 seconds'),
       ('Account deletion', 'Cannot find how to delete account', 'closed', 'high', now() - interval '5 seconds')
RETURNING id, title, description, status, created_at, priority;

INSERT INTO ticket_comments (ticket_id, body, created_at)
SELECT t.id AS ticket_id, c.body, t.created_at + c.offset_by AS created_at
FROM (
  VALUES
    ('Sign in error', 'Reproduces on 1 workspace only', interval '1 second'),
    ('Sign in error', 'Still reproduces after release', interval '2 seconds'),
    ('Sign in error', 'Will be fixed after v.140 update', interval '3 seconds'),

    ('Refund issue', 'Cannot find the billing details', interval '1 second'),
    ('Refund issue', 'Resolved with a recovery code', interval '2 seconds'),

    ('Account deletion', 'Confirmed via email', interval '1 second')
) AS c (ticket_title, body, offset_by)
JOIN tickets t ON t.title = c.ticket_title
RETURNING id, ticket_id, body, created_at;
