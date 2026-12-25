<?php

use App\Events\Changed;
use App\Models\Room;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;

Route::get('calls', fn (Request $r) => Room::whereKind('call')->whereHas('members', fn ($q) => $q->whereUserId($r->user()->id))->whereDoesntHave('members', fn ($q) => $q->whereIn('user_id', $r->user()->blocked()))->with('members.user')->latest('id')->paginate(25));
Route::post('conversations/{room}/silent', function (Request $r, Room $room) {
    Gate::authorize('view', $room);
    $key = ['room_id' => $room->id, 'user_id' => $r->user()->id];
    if ($r->boolean('silent')) {
        DB::table('conversation_mutes')->insertOrIgnore($key);
    } else {
        DB::table('conversation_mutes')->where($key)->delete();
    }

    return response()->noContent();
});
Route::post('conversations/{room}/image', function (Request $r, Room $room) {
    Gate::authorize('view', $room);
    $r->validate(['image' => 'required|image|mimes:jpeg,png,webp|dimensions:max_width=3000,max_height=3000|max:4096']);
    abort_unless(in_array($room->kind, ['direct', 'group']), 403);
    $uid = $r->user()->id;
    DB::transaction(function () use ($r, $room, $uid) {
        $current = Room::lockForUpdate()->findOrFail($room->id);
        Gate::authorize('view', $current);
        abort_if(! $current->chat || $current->members()->whereUserId($uid)->value('muted'), 403);
        $path = $r->file('image')->store('conversations', 'local');
        abort_unless($path, 500);
        $id = DB::table('messages')->insertGetId(['user_id' => $uid, 'room_id' => $room->id, 'body' => 'Image', 'image' => true, 'created_at' => now()]);
        DB::table('message_images')->insert(['message_id' => $id, 'path' => $path]);
        $current->touch();
        Changed::notifyMembers($current, $uid, 'message');
        Changed::room($current);
    });

    return response()->noContent();
});
Route::get('conversations/{room}/image/{id}', function (Room $room, int $id) {
    Gate::authorize('view', $room);
    $path = DB::table('message_images')->join('messages', 'messages.id', '=', 'message_id')->whereRoomId($room->id)->whereMessageId($id)->value('path');
    abort_unless($path, 404);

    return Storage::disk('local')->response($path, null, ['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff']);
});
Route::delete('conversations/{room}/messages/{id}', function (Request $r, Room $room, int $id) {
    Gate::authorize('view', $room);
    DB::transaction(function () use ($room, $r, $id) {
        $m = DB::table('messages')->whereRoomId($room->id)->whereId($id)->lockForUpdate()->firstOrFail();
        abort_unless($m->user_id === $r->user()->id || ($room->kind !== 'direct' && Gate::allows('moderate', $room)), 403);
        $path = DB::table('message_images')->whereMessageId($id)->value('path');
        DB::table('messages')->whereId($id)->delete();
        if ($path) {
            DB::afterCommit(fn () => Storage::disk('local')->delete($path));
        }
        Changed::room($room);
    });

    return response()->noContent();
});
Route::post('groups/{room}/manage', function (Request $r, Room $room) {
    Gate::authorize('view', $room);
    Gate::authorize('moderate', $room);
    abort_unless($room->kind === 'group', 403);
    $d = $r->validate(['action' => 'required|in:pin,announcement,remove,admin', 'user_id' => 'required_if:action,remove,admin|integer', 'message_id' => 'required_if:action,pin|integer', 'announcement' => 'required_if:action,announcement|string|max:255']);
    switch ($r->action) {
        case 'announcement':$room->update(['announcement' => $d['announcement']]);
            break;
        case 'pin':
            abort_unless(DB::table('messages')->whereRoomId($room->id)->whereId($r->message_id)->exists(), 404);
            $room->update(['pinned_id' => $r->message_id]);
            break;
        default:
            $member = $room->members()->whereUserId($r->user_id)->firstOrFail();
            abort_if($member->user_id === $room->owner_id || (($member->moderator || $r->action === 'admin') && $room->owner_id !== $r->user()->id), 403);
            if ($r->action === 'remove') {
                DB::table('room_bookmarks')->whereRoomId($room->id)->whereUserId($member->user_id)->delete();
                $member->delete();
                event(new Changed($member->user_id, 'room', $room->id));
            } else {
                $member->update(['moderator' => ! $member->moderator]);
            }
    }
    Changed::room($room);

    return response()->noContent();
});
