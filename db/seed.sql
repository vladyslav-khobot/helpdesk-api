-- Users
-- password: "demo-password-12345"
INSERT INTO users (id, email, password_hash)
VALUES (
        '00000000-0000-7000-8000-000000000001',
        'demo@example.com',
        '$argon2id$v=19$m=19456,t=2,p=1$IxEFUPhXzdfqi8RlTbDeWQ$UcpnHwRNFWj5MM9lMyiokdo/BTbCt9gYqRQeZmmrA7U'
       );

-- Teams
INSERT INTO teams (id, name)
VALUES ('00000000-0000-7000-8000-000000000002', 'Demo team');

-- Team members
INSERT INTO team_members (team_id, user_id, role)
VALUES ('00000000-0000-7000-8000-000000000002', '00000000-0000-7000-8000-000000000001', 'owner');

-- Tickets
INSERT INTO tickets (team_id, title, description, status, priority, created_at, author_id, assignee_id)
VALUES (
        '00000000-0000-7000-8000-000000000002',
        'Sign in error',
        'Something went wrong',
        'open',
        'high',
        now() - interval '5 seconds',
        '00000000-0000-7000-8000-000000000001',
        '00000000-0000-7000-8000-000000000001'
       ),
       (
        '00000000-0000-7000-8000-000000000002',
        'Saving profile error',
        'Cannot save avatar',
        'in_progress',
        'low',
        now() - interval '5 seconds',
        '00000000-0000-7000-8000-000000000001',
        '00000000-0000-7000-8000-000000000001'
       ),
       (
        '00000000-0000-7000-8000-000000000002',
        'Page not found',
        'Redirect from the root page',
        'closed',
        'low',
        now() - interval '5 seconds',
        '00000000-0000-7000-8000-000000000001',
        '00000000-0000-7000-8000-000000000001'
       ),
       (
        '00000000-0000-7000-8000-000000000002',
        'Refund issue',
        'Cannot revert payment',
        'open',
        'medium',
        now() - interval '5 seconds',
        '00000000-0000-7000-8000-000000000001',
         null
       ),
       (
        '00000000-0000-7000-8000-000000000002',
        'Unknown',
        'Clarify the issue in chat with a customer',
        'in_progress',
        'medium',
        now() - interval '5 seconds',
        '00000000-0000-7000-8000-000000000001',
        null
       ),
       (
        '00000000-0000-7000-8000-000000000002',
        'Account deletion',
        'Cannot find how to delete account',
        'closed',
        'high',
        now() - interval '5 seconds',
        '00000000-0000-7000-8000-000000000001',
        null
       )
RETURNING id, title, description, status, created_at, priority, author_id, assignee_id;

-- Ticket comments
INSERT INTO ticket_comments (ticket_id, body, created_at, author_id)
SELECT t.id AS ticket_id, c.body, t.created_at + c.offset_by AS created_at, c.author_id::uuid
FROM (
  VALUES
    (
     'Sign in error',
     'Reproduces on 1 workspace only',
     interval '1 second',
     '00000000-0000-7000-8000-000000000001'
    ),
    (
     'Sign in error',
     'Still reproduces after release',
     interval '2 seconds',
     '00000000-0000-7000-8000-000000000001'
    ),
    (
     'Sign in error',
     'Will be fixed after v.140 update',
     interval '3 seconds',
     '00000000-0000-7000-8000-000000000001'
    ),

    (
     'Refund issue',
     'Cannot find the billing details',
     interval '1 second',
     '00000000-0000-7000-8000-000000000001'
    ),
    (
     'Refund issue',
     'Resolved with a recovery code',
     interval '2 seconds',
     '00000000-0000-7000-8000-000000000001'
    ),

    (
     'Account deletion',
     'Confirmed via email',
     interval '1 second',
     '00000000-0000-7000-8000-000000000001'
    )
) AS c (ticket_title, body, offset_by, author_id)
JOIN tickets t ON t.title = c.ticket_title
RETURNING id, ticket_id, body, created_at, author_id;
