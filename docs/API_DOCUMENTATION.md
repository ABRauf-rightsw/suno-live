# Suno API v1

Use /api/v1 as the base. Send Accept application/json and JSON request bodies except for multipart uploads. Import [the Postman requests](SunoLive.postman_collection.json) and create local variables for credentials and target IDs. Run individual requests against disposable test accounts. The collection contains real mutations including deletion requests. Avoid syncing tokens or using the full collection runner.

Registration and login return a user object and a token. Postman saves the token for subsequent Authorization Bearer requests. Example PowerShell login using environment values:

```powershell
$base='http://127.0.0.1:8000/api/v1'
$login=Invoke-RestMethod "$base/auth/login" -Method Post -Body @{email=$env:SUNO_EMAIL;password=$env:SUNO_PASSWORD} -Headers @{Accept='application/json'}
$headers=@{Authorization="Bearer $($login.token)";Accept='application/json'}
Invoke-RestMethod "$base/rooms" -Headers $headers
```

Sessions expire after 30 days. Registration opens a session immediately. The legacy verified field indicates account access. Only email_verified describes proof of email ownership. Public endpoints include countries, settings, login, registration and password recovery. An active session permits profile reads, verification resend and session management. Verified accounts can use the remaining endpoints. User references are internal numeric IDs except suno_id. Search accepts either public name or Suno ID. Avatar uploads use multipart JPEG, PNG or WebP up to 2 MB. Date of birth uses YYYY-MM-DD. Country uses ISO alpha-2.

| Request | Behavior |
|---|---|
| GET profile, GET users | Profile in data or paginated data. Optional q, country and page |
| PUT or DELETE users/{peer}/{kind} | Follow, block or friend edge. Reciprocal friend edges indicate acceptance |
| POST rooms | Return the created room. Use kind room with seats and name, optionally category, announcement and password. Use group with name and peers array or direct and call with one peer |
| GET rooms | Paginated rooms with members_count. Add inbox=1 to list conversations and calls |
| POST rooms/{id}/join | Send password for restricted rooms. Accept a call as the recipient |
| GET rooms/{id} | Members only. Returns room with members, locks and the last 80 messages |
| POST rooms/{id}/{action} | request takes seat. Owner or moderator approves with seat and user_id. See collection for further actions. A successful mutation returns 204 |
| POST agora/{id} | Returns appId, uid, channel, ttl, publisher and token. Repeat before expiration. Never log the response |
| POST broadcasting/auth | Sanctum bearer, socket_id and channel_name private-user.{id}. Receive changed events with topic and id. Refetch authorized resources on reconnect |
| GET wallet | Balances, rates, prices, packages, current memberships and recent requests and postings |
| POST wallet/{kind} | Returns operation ID. Set a fresh Idempotency-Key of 12–80 letters, digits, underscores or hyphens for each intent. Retry with identical payload and key. Use multipart proof under 4 MB for recharge. Cash amounts in paisa |
| GET agencies | Current user's agency, host state and team. Agency owner submits shortlisted hosts for final operator review |
| POST battles/{room} | Seated speaker submits opponent_id. Reverse invitation accepts. GET returns time window and gift totals |
| GET rankings, events, notifications | Monthly recipient scores, country events and user-specific inbox. Notifications support page |

Validation failures use 422 with message and optional field errors. Expect 401 for expired or missing authentication, 403 for denied access, 404 for absent resources, 409 for occupied seats or conflicting requests, 410 for closed rooms, 429 for throttling or allowance and 503 for unavailable integrations. Blade operations require session authentication and CSRF tokens. No administrator API tokens are embedded in mobile.

Additional routes include GET categories, friends and levels, POST presence with optional room ID, POST groups/{id}/invite with suno_id, POST transfers with destination code, and POST transfers/{id} with review or rejected. POST wallet/cancel requires a pending withdrawal id and a new idempotency key. POST rooms also accepts multipart cover and description. Query following=1 or new=1 for filtered room feeds. The client sends a presence heartbeat every 45 seconds. The scheduler prunes abandoned live memberships after three minutes and closes unanswered calls after a minute.

GET rooms/{id}/messages?before={message_id} returns up to 80 older messages in ascending order. GET levels returns wealth and charm totals with active badge thresholds. Profile and member responses include active tier and host recognition.

## Home spotlight and gifts

- GET /spotlight returns `countries` (open public rooms per country, up to 12), `sections` (up to 8 visible rooms for each of the three busiest countries), `agencies` (approved agencies with owner, avatar, approved host count and this month's gift score; invite codes are never included) and `hosts` (up to 20 approved hosts with tier badges, `online`, `score`, `agency_id` and `live`, the open room where the host was seen in the last three minutes as `{id, name, private}` or null). Blocked users are excluded.
- GET /gifts returns enabled gifts ordered by position then price: id, name, coins, category, icon, animation, animation_type (`lottie` or `video`) and effect (`burst`, `fly`, `drive`, `pounce`, `rain` or null for automatic). Icon and animation are paths on the public storage disk.
- A gift sent in a room broadcasts `changed` with topic `gift` and a detail of gift ID, name, count, sender name and ID, and recipient name, so every member can play the same full-screen animation.
- Operators add gifts (created disabled), set price, effect, order and visibility, and upload media in the Blade gift catalog. Icons accept PNG, WebP or GIF up to 2 MB. Animations accept Lottie JSON (validated for layers, w and h) or MP4/WebM up to 15 MB. Videos should use a black background because the app blends them with screen mode. Raise PHP upload_max_filesize and post_max_size above 15 MB on the host.

## Conversations and calls

GET calls returns a paginated history including unanswered, active and ended calls. A room of kind call rings until the invited participant joins, either participant leaves, or the scheduled cleanup expires the invitation. Each participant uses POST rooms/{id}/leave to end or decline. Voice grants require both participants to accept.

Use GET rooms?inbox=1&q=term&page=1 to filter by participant or conversation name. The unread count excludes your own messages. POST rooms/{id}/read advances your cursor. POST conversations/{room}/silent with a boolean silent changes your notification preference. Send an image with POST conversations/{room}/image using the image multipart field with a JPEG, PNG or WebP up to 4 MB and dimensions up to 3000 × 3000. A participant can retrieve the image with GET conversations/{room}/image/{message}. Include the bearer header. DELETE conversations/{room}/messages/{message} removes your own message. Group moderators can also remove messages. POST groups/{room}/manage accepts action pin with message_id, announcement with announcement, or remove or admin with user_id. Only the owner can toggle admin access.

## Saved rooms and chat search

- PUT /bookmarks/{room} saves a visible live room or pins an existing group or direct chat for the authenticated member. DELETE removes that preference. Both return 204 and are safe to repeat. Calls cannot be saved. A bookmark never grants membership.
- GET /rooms supports saved=1, public=1, category, country, q and page. Search matches a room name substring or numeric room ID. Results include bookmarked (0 or 1).
- GET /rooms?inbox=1 lists pinned chats first. Add saved=1 or unread=1 to narrow the list. Rows include unread, silent, bookmarked and preview (up to 100 characters).
- GET /rooms/{room}/messages?q=hello searches text within a joined conversation. Up to 80 matches are returned in ascending order. Pass before with the smallest result ID to retrieve older matches. Searches accept up to 100 characters and treat % and _ literally.
- POST /rooms/{room}/read accepts an optional positive through message ID. The read position only advances. Omission marks all current messages read.
