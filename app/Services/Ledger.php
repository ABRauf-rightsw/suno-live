<?php

namespace App\Services;

use App\Events\Changed;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class Ledger
{
    public function execute(User $actor, string $nonce, string $kind, array $data, callable $work): array
    {
        abort_unless(preg_match('/^[a-zA-Z0-9_-]{12,80}$/D', $nonce), 422, 'Supply an Idempotency-Key.');
        $fingerprint = hash('sha256', json_encode([$kind, $data], JSON_THROW_ON_ERROR));

        return DB::transaction(function () use ($actor, $nonce, $kind, $data, $work, $fingerprint) {
            $key = ['user_id' => $actor->id, 'nonce' => $nonce];
            $existing = DB::table('operations')->where($key)->lockForUpdate()->first();
            if ($existing) {
                abort_unless(hash_equals($existing->fingerprint, $fingerprint), 409, 'Key already used.');

                return ['operation' => $existing->id];
            }
            abort_unless(DB::table('settings')->whereName('finance')->sharedLock()->value('value'), 403, 'Transactions are disabled.');
            abort_unless(User::whereKey($actor->id)->whereStatus('active')->exists(), 403);
            $id = DB::table('operations')->insertGetId($key + compact('kind', 'fingerprint') + ['details' => '{}']);
            $details = $work($id);
            DB::table('operations')->whereId($id)->update(['details' => json_encode($details, JSON_THROW_ON_ERROR)]);

            return ['operation' => $id];
        }, 5);
    }

    public function lock(array $users)
    {
        sort($users, SORT_NUMERIC);
        foreach (array_unique($users) as $uid) {
            DB::table('wallets')->insertOrIgnore(['user_id' => $uid]);
            DB::table('wallets')->where('user_id', $uid)->lockForUpdate()->firstOrFail();
        }
    }

    public function post(int $operation, int $user, string $asset, int $delta)
    {
        if (! $delta) {
            return;
        }
        $wallet = DB::table('wallets')->where('user_id', $user);
        $balance = $wallet->lockForUpdate()->value($asset) + $delta;
        abort_if($balance < 0, 422, 'Insufficient '.$asset.'.');
        $wallet->update([$asset => $balance]);
        DB::table('postings')->insert(['operation_id' => $operation, 'user_id' => $user] + compact('asset', 'delta', 'balance'));
        event(new Changed($user, 'wallet', $operation));
    }

    public function spend(int $operation, int $user, int $coins, bool $allowBonus)
    {
        abort_if($coins <= 0, 422);
        $promo = $allowBonus ? min(DB::table('wallets')->where('user_id', $user)->value('bonus'), $coins) : 0;
        $this->post($operation, $user, 'bonus', -$promo);
        $this->post($operation, $user, 'coins', $promo - $coins);
    }
}
