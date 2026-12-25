# API rules

All endpoints with their parameters and responses are described in the [interactive docs](https://helpdesk-api-t26o.onrender.com/docs) (locally: http://127.0.0.1:3000/docs). This page explains the rules they share.

## Authorization

`POST /auth/login` creates a session for 7 days and sets it in the HttpOnly `sid` cookie. Browsers send the cookie themselves. With `curl`, save it to a file and pass it to the next requests:

```bash
curl -c cookies.txt -X POST http://127.0.0.1:3000/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"demo@example.com","password":"demo-password-12345"}'

curl -b cookies.txt http://127.0.0.1:3000/teams
```

`cookies.txt` contains a live session: do not commit or share it.

## Permissions

| Action | owner | member | not a member |
|---|---|---|---|
| See the team and its members | ✅ | ✅ | 404 |
| Add a member, change a role | ✅ | 403 | 404 |
| Remove a member | ✅ | only themselves | 404 |
| Delete the team | ✅ | 403 | 404 |
| Create, see, update and assign tickets | ✅ | ✅ | 404 |
| Delete a ticket | ✅ | 403 | 404 |
| Create and see comments | ✅ | ✅ | 404 |
| Delete own comments | ✅ | ✅ | 404 |
| Delete comments of others | ✅ | 403 | 404 |

- Someone else's team returns `404 TEAM_NOT_FOUND`, the same as a team that does not exist. The API does not reveal which teams exist.
- A team always has at least one owner.

## Tickets

- The team is taken only from the URL. A ticket never moves to another team.
- The author of a ticket or a comment is always the current user.
- Only a member of the team can be an assignee. When they leave the team, their tickets stay without an assignee.
- When a user is deleted, their tickets and comments stay, and the author becomes `null`.
- When a team is deleted, its tickets and comments are deleted too.

## Pagination

`GET /teams/{teamId}/tickets` returns new tickets first, `limit` per page. To get the next page, pass `meta.nextCursor` from the response as the `cursor` parameter and keep the same filters. `null` means the last page.

## Errors

```json
{
  "error": {
    "code": "TICKET_NOT_FOUND",
    "message": "Ticket is not found"
  }
}
```

`VALIDATION_ERROR` also has `details`, a list of `{ "field", "message" }`. `field` is `null` when the whole body is invalid.

| Status | Codes |
|---|---|
| 400 | `VALIDATION_ERROR`, `INVALID_JSON` |
| 401 | `UNAUTHORIZED`, `INVALID_CREDENTIALS` |
| 403 | `FORBIDDEN` |
| 404 | `NOT_FOUND` (no such route), `TEAM_NOT_FOUND`, `MEMBER_NOT_FOUND`, `USER_NOT_FOUND`, `TICKET_NOT_FOUND`, `TICKET_COMMENT_NOT_FOUND` |
| 409 | `EMAIL_TAKEN`, `ALREADY_MEMBER`, `LAST_OWNER` |
| 413 | `PAYLOAD_TOO_LARGE` |
| 422 | `ASSIGNEE_NOT_MEMBER` |
| 500 | `INTERNAL_ERROR` |

Other malformed requests return their `4xx` status with the `REQUEST_ERROR` code.
