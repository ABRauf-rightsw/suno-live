<?php

use App\Events\Changed;
use App\Models\Room;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Route;

Route::post('presence', function (Request $r) {
    $u = $r->user();
    DB::table('users')->whereId($u->id)->update(['online_at' => now()]);
    if ($r->integer('room')) {
        $room = Room::findOrFail($r->integer('room'));
        Gate::authorize('view', $room);
        $room->members()->whereUserId($u->id)->update(['seen_at' => now()]);
    }

    return response()->noContent();
});
Route::get('categories', fn () => DB::table('categories')->where('enabled', true)->pluck('name'));
Route::get('friends', function (Request $r) {
    $u = $r->user();

    return User::whereIn('id', DB::table('relationships as a')->join('relationships as b', 'a.peer_id', '=', 'b.user_id')->where('a.user_id', $u->id)->where('b.peer_id', $u->id)->where('a.kind', 'friend')->where('b.kind', 'friend')->select('a.peer_id'))->whereStatus('active')->get()->map(fn ($friend) => $friend->toArray() + ['online' => $friend->online_at >= now()->subMinutes(2)->toDateTimeString()]);
});
Route::get('levels', function (Request $r) {
    $id = $r->user()->id;
    $levels = [];
    foreach (['wealth' => 'user_id', 'charm' => 'recipient_id'] as $metric => $column) {
        $score = DB::table('gift_history')->whereNotIn('operation_id', DB::table('reversals')->select('original_id'))->where($column, $id)->sum('coins');
        $level = DB::table('levels')->whereMetric($metric)->where('threshold', '<=', $score)->orderByDesc('threshold')->value('name');
        $badges = DB::table('achievements')->whereMetric($metric)->where('threshold', '<=', $score)->get(['name', 'icon']);
        $levels[$metric] = compact('level', 'score', 'badges');
    }

    return $levels;
});
Route::post('groups/{id}/invite', function (Request $r, int $id) {
    return DB::transaction(function () use ($r, $id) {
        $room = Room::lockForUpdate()->findOrFail($id);
        Gate::authorize('view', $room);
        abort_unless($room->kind === 'group' && $room->owner_id === $r->user()->id, 403);
        $peer = User::whereStatus('active')->whereSunoId($r->integer('suno_id'))->firstOrFail();
        abort_if($room->members()->count() >= 51 || $room->members()->whereUserId($peer->id)->exists() || $room->members()->whereIn('user_id', $peer->blocked())->exists(), 409);
        $room->members()->create(['user_id' => $peer->id]);
        Changed::room($room);

        return response()->noContent();
    });
});
