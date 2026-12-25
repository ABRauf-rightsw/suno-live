<?php

namespace App\Http\Controllers;

use App\Events\Changed;
use App\Models\Participant;
use App\Models\Room;
use App\Models\User;
use App\Services\Agora;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class RoomController
{
    private function visible(User $u)
    {
        return Room::with(['owner' => fn ($q) => $q->withBadges()])->withCount('members')->whereNull('closed_at')->whereDoesntHave('members', fn ($m) => $m->whereIn('user_id', $u->blocked()))->whereHas('owner', fn ($q) => $q->whereStatus('active'))
            ->whereNotExists(fn ($b) => $b->selectRaw('1')->from('participants')->whereColumn('room_id', 'rooms.id')->whereUserId($u->id)->whereBanned(true));
    }

    public function bookmark(Request $r, Room $room)
    {
        $user = $r->user();
        $key = ['user_id' => $user->id, 'room_id' => $room->id];
        if ($r->isMethod('delete')) {
            DB::table('room_bookmarks')->where($key)->delete();
        } else {
            abort_unless($room->kind !== 'call' && $this->visible($user)->whereKey($room->id)->exists(), 403);
            if ($room->kind !== 'room') {
                Gate::authorize('view', $room);
            }
            DB::table('room_bookmarks')->insertOrIgnore($key);
        }

        return response()->noContent();
    }

    public function index(Request $r)
    {
        $r->validate(['q' => 'nullable|string|max:80', 'category' => 'nullable|string|max:80', 'country' => 'nullable|string|size:2', 'page' => 'sometimes|integer|min:1|max:100000']);
        $u = $r->user();
        $saved = DB::table('room_bookmarks')->whereUserId($u->id)->whereColumn('room_id', 'rooms.id');
        $q = $this->visible($u)->selectSub((clone $saved)->selectRaw('count(*)'), 'bookmarked');
        if ($r->boolean('saved')) {
            $q->whereExists($saved);
        }
        if ($r->filled('q')) {
            $q->where(function ($query) use ($r) {
                $query->whereRaw('LOCATE(?, rooms.name)>0', [$r->q]);
                if ($r->boolean('inbox')) {
                    $query->orWhereHas('members.user', fn ($p) => $p->whereRaw('LOCATE(?,name)>0', [$r->q]));
                } elseif (ctype_digit($r->q)) {
                    $query->orWhere('rooms.id', $r->q);
                }
            });
        }
        if ($r->boolean('inbox')) {
            $unread = DB::table('messages as m')->join('participants as p', 'm.room_id', '=', 'p.room_id')->whereColumn('m.room_id', 'rooms.id')->where('p.user_id', $u->id)->where('m.user_id', '!=', $u->id)->whereColumn('m.id', '>', 'p.read_id');
            if ($r->boolean('unread')) {
                $q->whereExists(clone $unread);
            }
            $q->selectSub($unread->selectRaw('count(*)'), 'unread')
                ->selectSub(DB::table('conversation_mutes')->whereUserId($u->id)->whereColumn('room_id', 'rooms.id')->selectRaw('count(*)'), 'silent')
                ->selectSub(DB::table('messages')->whereColumn('room_id', 'rooms.id')->selectRaw('LEFT(body,100)')->latest('id')->limit(1), 'preview')
                ->where('kind', '!=', 'room')->whereHas('members', fn ($m) => $m->where('user_id', $u->id)->where('accepted', true))->with(['members.user' => fn ($q) => $q->withBadges()])->orderByDesc('bookmarked');
        } else {
            $q->when($r->filled('category'), fn ($q) => $q->whereCategory($r->category))
                ->when($r->boolean('public'), fn ($q) => $q->whereNull('password'))
                ->whereKind('room')->orderByDesc('featured')->when($r->boolean('following'), fn ($q) => $q->whereIn('owner_id', DB::table('relationships')->whereUserId($u->id)->whereKind('follow')->select('peer_id')))->when($r->boolean('new'), fn ($q) => $q->latest('created_at'))->when($r->country, fn ($q) => $q->whereCountry($r->country))->orderByDesc('members_count');
        }

        return $q->latest('updated_at')->latest('id')->paginate(25);
    }

    public function create(Request $r)
    {
        $r->validate(['kind' => 'required|in:room,group,direct,call', 'name' => 'required_if:kind,room,group|nullable|string|max:80', 'category' => ['sometimes', 'string', Rule::exists('categories', 'name')->where('enabled', true)], 'description' => 'nullable|string|max:800', 'cover' => 'nullable|image|mimes:jpg,png,webp|max:3072|dimensions:max_width=3000,max_height=3000', 'announcement' => 'nullable|string|max:255', 'password' => 'nullable|string|min:4|max:64', 'seats' => 'required_if:kind,room|integer|in:4,8,12,16,20', 'peers' => 'required_unless:kind,room|array|max:50', 'peers.*' => 'required|integer|distinct']);
        $u = $r->user();
        $live = $r->kind === 'room';
        $ids = $live ? [] : $r->peers;
        abort_if(in_array($u->id, $ids) || ($r->kind !== 'group' && ! $live && count($ids) !== 1), 422);
        if ($live || $r->kind === 'call') {
            abort_unless(DB::table('settings')->whereName($live ? 'rooms' : 'calls')->value('value'), 403);
        }
        abort_unless(User::whereIn('id', $ids)->whereStatus('active')->whereNotIn('id', $u->blocked())->count() === count($ids), 403);

        return DB::transaction(function () use ($u, $r, $live, $ids) {
            $pair = null;
            if ($r->kind === 'call') {
                $both = [$u->id, (int) $ids[0]];
                User::whereIn('id', $both)->orderBy('id')->lockForUpdate()->get();
                abort_if(Room::whereKind('call')->whereNull('closed_at')->whereHas('members', fn ($q) => $q->whereIn('user_id', $both))->exists(), 409, 'A participant is already on a call.');
            }
            if ($r->kind === 'direct') {
                $both = [$u->id, (int) $ids[0]];
                sort($both);
                User::whereIn('id', $both)->orderBy('id')->lockForUpdate()->get();
                $pair = implode('-', $both);
                if ($room = Room::wherePair($pair)->first()) {
                    return $room;
                }
            }
            $room = Room::create(['cover' => $r->file('cover')?->store('covers', 'public'), 'description' => $r->description, 'owner_id' => $u->id, 'name' => $r->name ?: ucfirst($r->kind), 'kind' => $r->kind, 'category' => $r->category ?? 'Community', 'announcement' => $r->announcement, 'country' => $u->country, 'seats' => $live ? $r->seats : 0, 'password' => $live && $r->filled('password') ? Hash::make($r->password) : null, 'pair' => $pair]);
            $room->members()->create(['seen_at' => now(), 'user_id' => $u->id, 'seat' => $live ? 1 : null]);
            foreach ($ids as $id) {
                $room->members()->create(['seen_at' => now(), 'user_id' => $id, 'accepted' => $r->kind !== 'call']);
            }
            if ($room->kind === 'call') {
                Changed::notifyMembers($room, $u->id, 'call');
            }
            Changed::room($room);

            return $room;
        });
    }

    public function show(Room $room)
    {
        Gate::authorize('view', $room);

        return ['silent' => DB::table('conversation_mutes')->whereRoomId($room->id)->whereUserId(request()->user()->id)->exists(), 'pinned' => DB::table('messages')->whereRoomId($room->id)->whereId($room->pinned_id)->value('body'), 'room' => $room->load(['members.user' => fn ($q) => $q->withBadges(), 'owner' => fn ($q) => $q->withBadges()]), 'locks' => DB::table('seat_locks')->where('room_id', $room->id)->pluck('seat'), 'messages' => DB::table('messages')->where('room_id', $room->id)->latest('id')->limit(80)->get()->reverse()->values()];
    }

    public function act(Request $r, int $id, string $action)
    {
        $r->validate(['user_id' => 'sometimes|integer', 'seat' => 'sometimes|integer|min:1', 'password' => 'nullable|string|max:64']);

        return DB::transaction(function () use ($id, $r, $action) {
            $room = Room::lockForUpdate()->findOrFail($id);
            $u = $r->user();
            abort_if($room->closed_at, 410);
            $live = $room->kind === 'room';
            $me = $room->members()->where('user_id', $u->id)->first();
            if ($action === 'join') {
                abort_unless($live || $me, 403);
                if (! $me) {
                    abort_if(Participant::whereRoomId($id)->whereUserId($u->id)->exists(), 403);
                    abort_if($room->password && ! Hash::check((string) $r->password, $room->password), 403, 'Invalid room password.');
                    $room->members()->create(['seen_at' => now(), 'user_id' => $u->id]);
                } else {
                    if ($room->kind === 'call' && ! $me->accepted) {
                        $room->update(['answered_at' => now()]);
                    }$me->update(['accepted' => true, 'seen_at' => now()]);
                }
            }
            if ($action === 'leave' && $me && $room->kind !== 'direct') {
                app(Agora::class)->release($u, $id);
                Changed::room($room);
                if ($room->owner_id === $u->id || $room->kind === 'call') {
                    $room->update(['closed_at' => now()]);
                } else {
                    if ($room->kind === 'group') {
                        DB::table('room_bookmarks')->whereRoomId($id)->whereUserId($u->id)->delete();
                    }
                    $me->delete();
                }

                return response()->noContent();
            }
            Gate::authorize('view', $room);
            $owner = $room->owner_id === $u->id;
            $seat = $r->integer('seat');
            $target = $room->members()->where('user_id', $r->integer('user_id', $u->id))->firstOrFail();
            $locks = DB::table('seat_locks')->where('room_id', $id);
            if (in_array($action, ['approve', 'reject', 'lock', 'unlock', 'mute', 'unmute', 'kick', 'ban', 'remove', 'chat', 'delete', 'moderator', 'close'])) {
                abort_unless($live, 403);
                Gate::authorize('moderate', $room);
                abort_if(! $owner && ((! in_array($action, ['chat', 'delete', 'lock', 'unlock']) && ($target->moderator || $target->user_id === $room->owner_id)) || in_array($action, ['moderator', 'close'])), 403);
            } elseif ($target->user_id !== $u->id) {
                abort(403);
            }
            if (in_array($action, ['approve', 'request', 'lock', 'unlock'])) {
                abort_unless($live && $seat > 0 && $seat <= $room->seats, 422);
                abort_if($room->members()->whereSeat($seat)->exists(), 409, 'Seat occupied.');
                if ($action !== 'unlock') {
                    abort_if($locks->whereSeat($seat)->exists(), 409, 'Seat locked.');
                }
            }
            switch ($action) {
                case 'join':
                    break;
                case 'request':
                    $target->update($target->seat || $owner ? ['seat' => $seat, 'requested' => null] : ['requested' => $seat]);
                    break;
                case 'approve':
                    abort_unless($target->requested === $seat, 409);
                    $target->update(['seat' => $seat, 'requested' => null]);
                    break;
                case 'reject':
                    $target->update(['requested' => null]);
                    break;
                case 'stand':
                case 'remove':$target->update(['seat' => null, 'requested' => null]);
                    break;
                case 'lock':
                    DB::table('seat_locks')->insert(['room_id' => $id, 'seat' => $seat]);
                    break;
                case 'unlock':
                    $locks->whereSeat($seat)->delete();
                    break;
                case 'mute':
                case 'unmute':$target->update(['muted' => $action === 'mute']);
                    break;
                case 'moderator':
                    $target->update(['moderator' => ! $target->moderator]);
                    break;
                case 'kick':
                case 'ban':
                    abort_if(! $live || $target->user_id === $room->owner_id, 403);
                    event(new Changed($target->user_id, 'room', $id));
                    if ($action === 'ban') {
                        DB::table('room_bookmarks')->whereRoomId($id)->whereUserId($target->user_id)->delete();
                        $target->update(['seat' => null, 'banned' => true]);
                    } else {
                        $target->delete();
                    }
                    break;
                case 'close':
                    abort_unless($live, 403);
                    $room->update(['closed_at' => now()]);
                    break;
                case 'chat':
                    $room->update(['chat' => ! $room->chat]);
                    break;
                case 'delete':
                    abort_unless($live, 403);
                    DB::table('messages')->whereRoomId($id)->whereId($r->integer('message_id'))->delete();
                    break;
                case 'message':
                    abort_if(! $room->chat || $target->muted, 403);
                    DB::table('messages')->insert($r->validate(['body' => 'required|string|max:1500']) + ['room_id' => $id, 'user_id' => $u->id, 'created_at' => now()]);
                    $room->touch();
                    if (! $live) {
                        Changed::notifyMembers($room, $u->id, 'message');
                    }
                    break;
                case 'read':
                    $r->validate(['through' => 'sometimes|integer|min:1']);
                    $latest = DB::table('messages')->whereRoomId($id)->when($r->has('through'), fn ($q) => $q->where('id', '<=', $r->through))->max('id');
                    if ($latest <= $target->read_id) {
                        return response()->noContent();
                    }
                    $target->update(['read_id' => $latest]);
                    break;
                case 'typing':
                    break;
                default:abort(404);
            }
            if ($action === 'typing') {
                foreach ($room->members()->where('user_id', '!=', $u->id)->pluck('user_id') as $id) {
                    event(new Changed($id, 'typing', $room->id));
                }
            } else {
                Changed::room($room);
            }

            return response()->noContent();
        }, 3);
    }
}
