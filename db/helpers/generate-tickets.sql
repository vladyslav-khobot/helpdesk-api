-- Test data for tickets tables performance checks
-- !!!DO NOT RUN ON A REAL DATABASE!!!

-- 0. default value
\if :{?tickets}
\else
  \set tickets 100000
\endif

\if :{?imported}
\else
  SELECT round(:tickets * 0.05)::int AS imported \gset
\endif

SELECT :tickets - :imported AS unique_tickets \gset

\echo 'Total tickets: ' :tickets', from them ' :imported' - imported, ' :unique_tickets' - with unique `created_at`.'

\timing on
\echo 'Generating' :tickets 'tickets...'

-- 1. repeating random numbers
SELECT setseed(0.42);

-- 2. create test team
INSERT INTO teams (name) VALUES ('Load test team') RETURNING id AS team_id \gset

-- 3. tickets with unique `created_at`
INSERT INTO tickets (team_id, title, description, status, priority, created_at)
SELECT
  :'team_id',
  'Ticket ' || g,
  'Test ticket ' || g,
  CASE
    WHEN r_status < 0.001 THEN 'open'
    WHEN r_status < 0.300 THEN 'in_progress'
    ELSE 'closed'
  END,
  CASE
    WHEN r_priority < 0.010 THEN 'low'
    WHEN r_priority < 0.400 THEN 'high'
    ELSE 'medium'
    END,
  now() - g * interval '2 minutes'
FROM (
  SELECT g, random() AS r_status, random() AS r_priority
  FROM generate_series(1, :unique_tickets) AS g
) AS src;

-- 4. part of tickets with same `created_at`
INSERT INTO tickets (team_id, title, description, status)
SELECT
  :'team_id',
  'Ticket ' || (g + :unique_tickets),
  'Imported ticket ' || g,
  'closed'
FROM generate_series(1, :imported) as g;

-- 5. comments - 0-4 for every ticket, evenly
INSERT INTO ticket_comments (ticket_id, body, created_at)
SELECT t.id, 'Comment ' || n, t.created_at + n * interval '1 minute'
FROM (
  SELECT id, created_at, floor(random() * 5)::int AS k
  FROM tickets
) as t
CROSS JOIN LATERAL generate_series(1, t.k) AS n;

-- 6. 3 tickets with 300 comments
INSERT INTO ticket_comments (ticket_id, body, created_at)
SELECT t.id, 'Test comment ' || n, t.created_at + n * interval '1 second'
FROM (
  SELECT id, created_at
  FROM tickets
  ORDER BY created_at DESC, id DESC
  LIMIT 3
) AS t
CROSS JOIN generate_series(1, 300) AS n;

-- 7. Planner statistics
VACUUM ANALYSE tickets, ticket_comments;

-- 8. General check
\echo 'Statuses:'
SELECT status, count(*) AS tickets, round(100.0 * count(*) / sum(count(*)) OVER (), 2) AS pct
FROM tickets
GROUP BY status
ORDER BY tickets DESC;

\echo 'How many comments for tickets:'
SELECT comments_per_ticket, count(*) AS tickets
FROM (
  SELECT t.id, count(c.id) AS comments_per_ticket
  FROM tickets AS t
  LEFT JOIN ticket_comments AS c ON c.ticket_id = t.id
  GROUP BY t.id
) AS per_ticket
GROUP BY comments_per_ticket
ORDER BY comments_per_ticket;

\echo 'Tickets with same `created_at`:'
SELECT created_at, count(*) as tickets
FROM tickets
GROUP BY created_at
HAVING count(*) > 1;






