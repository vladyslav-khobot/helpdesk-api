-- name: getTickets
\echo '== getTickets'
SELECT id, title, description, status, created_at, updated_at FROM tickets
ORDER BY created_at DESC, id DESC;

-- name: getTicketByID
\echo '== getTicketByID'
SELECT id AS ticket_id FROM tickets ORDER BY created_at DESC LIMIT 1 \gset
SELECT id, title, description, status, created_at, updated_at FROM tickets WHERE id = :'ticket_id';

-- name: getTicketsInProgress
\echo '== getTicketsInProgress'
SELECT id, title, description, status, created_at, updated_at FROM tickets
WHERE status = 'in_progress'
ORDER BY created_at DESC, id DESC;

-- name: searchTicketsByTitle
\echo '== searchTicketsByTitle'
SELECT id, title, description, status, created_at, updated_at FROM tickets
WHERE title ILIKE '%error%'
ORDER BY created_at DESC, id DESC;

-- name: getTicketsAmountByStatus
\echo '== getTicketsAmountByStatus'
SELECT status, count(id) AS amount
FROM tickets
GROUP BY status
ORDER BY amount DESC;

-- name: closeTicket
\echo '== closeTicket'
BEGIN;
SELECT id AS ticket_id FROM tickets ORDER BY created_at DESC LIMIT 1 \gset
UPDATE tickets
SET status = 'closed', updated_at = now()
WHERE id = :'ticket_id'
RETURNING id, status, updated_at;
ROLLBACK;

-- name: deleteTicket
\echo '== deleteTicket'
BEGIN;
SELECT id AS ticket_id FROM tickets ORDER BY created_at DESC LIMIT 1 \gset
DELETE FROM tickets WHERE id = :'ticket_id' RETURNING id;
ROLLBACK;

-- name: getPaginatedTickets
\echo '== getPaginatedTickets'
SELECT id, title, description, status, created_at, updated_at FROM tickets
ORDER BY created_at DESC, id DESC
LIMIT 2
OFFSET 2;
