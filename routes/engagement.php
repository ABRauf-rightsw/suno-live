<?php

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

Route::post('devices', function (Request $r) {
    abort_unless(config('services.firebase.file'), 503, 'Push is unavailable on this server.');
    $token = $r->validate(['token' => 'required|string|max:4096'])['token'];
    $id = $r->user()->currentAccessToken()->id;
    $hash = hash('sha256', $token);
    DB::transaction(function () use ($r, $id, $hash, $token) {
        DB::table('devices')->where('session_id', $id)->orWhere('digest', $hash)->delete();
        DB::table('devices')->insert(['session_id' => $id, 'digest' => $hash, 'user_id' => $r->user()->id, 'token' => Crypt::encryptString($token)]);
    });

    return response()->noContent();
});
Route::get('notifications', fn (Request $r) => DB::table('notices')->whereUserId($r->user()->id)->latest('id')->paginate(30));
Route::post('notifications/read', fn (Request $r) => ['count' => DB::table('notices')->whereUserId($r->user()->id)->whereNull('read_at')->update(['read_at' => now()])]);
Route::get('events', fn (Request $r) => DB::table('events')->whereCountry($r->user()->country)->where('ends_at', '>', now())->orderBy('starts_at')->limit(30)->get());
Route::post('events/{id}', function (Request $r, int $id) {
    abort_unless(DB::table('events')->whereId($id)->whereCountry($r->user()->country)->where('ends_at', '>', now())->exists(), 403);
    DB::table('event_user')->insertOrIgnore(['user_id' => $r->user()->id, 'event_id' => $id]);

    return response()->noContent();
});
Route::post('referrals', function (Request $r) {
    $u = $r->user();
    $inviter = User::whereSunoId($r->integer('suno_id'))->whereStatus('active')->whereNotIn('id', $u->blocked())->firstOrFail();
    abort_if($inviter->id >= $u->id, 422, 'Only an earlier member can invite you.');
    abort_unless(DB::table('referrals')->insertOrIgnore(['user_id' => $u->id, 'inviter_id' => $inviter->id]), 409);

    return response()->noContent();
});
