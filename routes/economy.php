<?php

use App\Events\Changed;
use App\Models\Room;
use App\Models\User;
use App\Services\Economy;
use App\Services\Ledger;
use App\Services\Settlement;
use App\Services\Transfer;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\Rule;

Route::get('wallet', function (Request $r) {
    $id = $r->user()->id;

    return ['methods' => DB::table('methods')->where('enabled', 1)->pluck('name'), 'balance' => DB::table('wallets')->whereUserId($id)->first() ?? ['coins' => 0, 'bonus' => 0, 'diamonds' => 0, 'available' => 0, 'reserved' => 0],
        'rates' => DB::table('rates')->whereCountry($r->user()->country)->first(),
        'packages' => DB::table('packages')->where('enabled', 1)->get(),
        'prices' => DB::table('settings')->whereIn('name', ['VIP', 'SVIP'])->pluck('value', 'name'),
        'memberships' => DB::table('memberships')->whereUserId($id)->where('expires_at', '>', now())->get(),
        'history' => DB::table('postings')->whereUserId($id)->latest('id')->limit(50)->get(),
        'requests' => DB::table('payouts')->whereUserId($id)->latest('id')->limit(50)->get(['id', 'kind', 'paisa', 'fee', 'status', 'created_at'])];
});
Route::get('gifts', fn () => DB::table('gifts')->join('gift_categories', 'gift_categories.id', '=', 'gifts.category_id')->where('enabled', 1)->orderBy('position')->orderBy('coins')->get(['gifts.id', 'gifts.name', 'gifts.coins', 'gifts.icon', 'gifts.animation', 'gifts.animation_type', 'gifts.effect', 'gift_categories.name as category']));
Route::post('wallet/{kind}', function (Request $r, Ledger $ledger, Economy $economy, string $kind) {
    $amount = 'required|integer|min:1|max:1000000000';
    $method = ['required', 'string', Rule::exists('methods', 'name')->where('enabled', true)];
    $data = $r->validate(match ($kind) {
        'cancel' => ['id' => $amount],'gift' => ['room_id' => $amount, 'recipient_id' => $amount, 'gift_id' => $amount, 'quantity' => 'required|integer|between:1,100'],
        'convert' => ['diamonds' => $amount],
        'withdraw' => ['paisa' => $amount, 'method' => $method, 'destination' => 'required|string|min:8|max:300'],
        'recharge' => ['package_id' => $amount, 'method' => $method, 'proof' => 'required|image|mimes:jpg,png,webp|max:4096'],
        'membership' => ['tier' => 'required|in:VIP,SVIP'],
        default => abort(404)
    });
    $fingerprint = $data;
    if (isset($data['proof'])) {
        $fingerprint['proof'] = hash_file('sha256', $data['proof']->path());
    }

    return $ledger->execute($r->user(), (string) $r->header('Idempotency-Key'), $kind, $fingerprint, fn ($op) => ($kind === 'cancel' ? app(Settlement::class) : $economy)->$kind($r->user(), $op, $data));
});
Route::get('agencies', function (Request $r) {
    $id = $r->user()->id;
    $agency = DB::table('agencies')->whereOwnerId($id)->first(['id', 'name', 'code', 'status']);
    $host = DB::table('hosts')->whereUserId($id)->first(['id', 'agency_id', 'status']);
    $team = $agency ? DB::table('hosts')->join('users', 'users.id', '=', 'hosts.user_id')->where('agency_id', $agency->id)->get(['hosts.id', 'users.name', 'hosts.status', 'users.suno_id']) : [];

    $transfers = $agency ? DB::table('transfers')->join('users', 'users.id', '=', 'transfers.user_id')->whereDestinationId($agency->id)->where('transfers.status', 'pending')->get(['transfers.id', 'users.name']) : [];
    $totals = DB::table('postings')->whereUserId($id)->whereAsset('diamonds')->where('delta', '>', 0)->where('created_at', '>=', now()->startOfMonth())->sum('delta');

    return compact('agency', 'host', 'team', 'transfers', 'totals');
});
Route::post('agencies/{kind}', function (Request $r, string $kind) {
    $u = $r->user();
    $d = $r->validate(['verification' => 'required|string|min:10|max:1000', 'name' => 'sometimes|string|max:70', 'code' => 'sometimes|string|max:32']);
    $common = ['verification' => Crypt::encryptString($d['verification']), 'created_at' => now()];

    return DB::transaction(function () use ($kind, $common, $r, $u) {
        User::lockForUpdate()->findOrFail($u->id);
        abort_if(DB::table('agencies')->whereOwnerId($u->id)->exists() || DB::table('hosts')->whereUserId($u->id)->exists(), 409);
        if ($kind === 'agency') {
            $r->validate(['name' => 'required|string|max:70']);

            return ['id' => DB::table('agencies')->insertGetId($common + ['owner_id' => $u->id, 'country' => $u->country, 'name' => $r->name, 'code' => bin2hex(random_bytes(8))])];
        }
        abort_unless($kind === 'host', 404);
        $a = DB::table('agencies')->whereCountry($u->country)->whereStatus('approved')->whereCode($r->code)->firstOrFail();

        return ['id' => DB::table('hosts')->insertGetId($common + ['user_id' => $u->id, 'agency_id' => $a->id])];
    });
});
Route::post('hosts/{id}', function (Request $r, int $id) {
    $data = $r->validate(['status' => 'required|in:review,rejected']);
    $a = DB::table('agencies')->whereOwnerId($r->user()->id)->whereStatus('approved')->firstOrFail();
    abort_unless(DB::table('hosts')->whereId($id)->whereAgencyId($a->id)->whereStatus('pending')->update($data), 409);

    return response()->noContent();
});
Route::get('rankings', fn () => DB::table('gift_history')->whereNotIn('operation_id', DB::table('reversals')->select('original_id'))->join('users', 'users.id', '=', 'gift_history.recipient_id')->where('users.status', 'active')->where('gift_history.created_at', '>=', now()->startOfMonth())->groupBy('users.id', 'users.name')->selectRaw('users.name, sum(coins) as score')->orderByDesc('score')->limit(30)->get());
Route::post('battles/{id}', function (Request $r, int $id) {
    return DB::transaction(function () use ($r, $id) {
        $room = Room::lockForUpdate()->findOrFail($id);
        Gate::authorize('view', $room);
        $uid = $r->user()->id;
        $opponent = $r->integer('opponent_id');
        abort_unless($room->kind === 'room' && $uid !== $opponent && $room->members()->whereIn('user_id', [$uid, $opponent])->whereNotNull('seat')->where('muted', false)->count() === 2, 403);
        $current = DB::table('battles')->whereRoomId($id)->where('ends_at', '>', now())->first();
        if ($current) {
            abort_unless(! $current->starts_at && $current->opponent_id === $uid && $opponent === $current->user_id, 409);
            DB::table('battles')->whereId($current->id)->update(['starts_at' => now(), 'ends_at' => now()->addMinutes(3)]);
        } else {
            DB::table('battles')->insert(['room_id' => $id, 'user_id' => $uid, 'opponent_id' => $opponent, 'ends_at' => now()->addMinute()]);
        }
        Changed::room($room);

        return response()->noContent();
    });
});
Route::get('battles/{room}', function (Room $room) {
    Gate::authorize('view', $room);
    $battle = DB::table('battles')->whereRoomId($room->id)->latest('id')->first();
    $scores = $battle?->starts_at ? DB::table('gift_history')->whereNotIn('operation_id', DB::table('reversals')->select('original_id'))->whereRoomId($room->id)->whereIn('recipient_id', [$battle->user_id, $battle->opponent_id])->where('created_at', '>=', $battle->starts_at)->where('created_at', '<', $battle->ends_at)->groupBy('recipient_id')->selectRaw('recipient_id,sum(coins) as score')->pluck('score', 'recipient_id') : [];

    return compact('battle', 'scores');
});

Route::post('transfers', function (Request $r, Transfer $service) {
    return ['id' => $service->request($r->user(), $r->validate(['code' => 'required|string|max:32'])['code'])];
});
Route::post('transfers/{id}', function (Request $r, int $id, Transfer $service) {
    $service->decide($r->user(), $id, $r->validate(['status' => 'required|in:review,rejected'])['status']);

    return response()->noContent();
});
