<?php

namespace App\Services;

use App\Events\Changed;
use App\Models\Room;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;

class Economy
{
    public function __construct(private Ledger $ledger) {}

    public function affiliation(int $uid)
    {
        return DB::table('hosts')->join('agencies', 'agencies.id', '=', 'hosts.agency_id')->join('users', 'users.id', '=', 'agencies.owner_id')->where('hosts.user_id', $uid)->where('hosts.status', 'approved')->where('agencies.status', 'approved')->where('users.status', 'active')->sharedLock()->value('agencies.owner_id');
    }

    public function eligible(User $u)
    {
        return $this->affiliation($u->id) || DB::table('agencies')->where('owner_id', $u->id)->whereStatus('approved')->sharedLock()->exists();
    }

    public function gift(User $u, int $op, array $data)
    {
        $room = Room::lockForUpdate()->findOrFail($data['room_id']);
        Gate::forUser($u)->authorize('view', $room);
        $recipient = User::whereStatus('active')->findOrFail($data['recipient_id']);
        abort_unless($room->kind === 'room' && $room->members()->where('user_id', $recipient->id)->exists() && ! $u->is($recipient), 403);
        $gift = DB::table('gifts')->where('enabled', 1)->whereId($data['gift_id'])->sharedLock()->firstOrFail();
        $coins = $gift->coins * $data['quantity'];
        $agency = $this->affiliation($recipient->id);
        abort_if($agency === $u->id, 403, 'Agency self-gifting is disabled.');
        $rate = DB::table('rates')->whereCountry($recipient->country)->sharedLock()->firstOrFail();
        [$host_share,$agency_share,$platform_share] = Allocation::split($coins, $agency ? $rate->host_bps : 0, $agency ? $rate->agency_bps : 0);
        $this->ledger->lock(array_filter([$u->id, $recipient->id, $agency]));
        $this->ledger->spend($op, $u->id, $coins, false);
        $this->ledger->post($op, $recipient->id, 'diamonds', $host_share);
        if ($agency) {
            $this->ledger->post($op, $agency, 'diamonds', $agency_share);
        }
        DB::table('gift_history')->insert(['operation_id' => $op, 'user_id' => $u->id, 'recipient_id' => $recipient->id, 'room_id' => $room->id, 'gift_id' => $gift->id] + compact('coins', 'host_share', 'agency_share', 'platform_share'));
        Changed::room($room, 'gift', ['gift' => $gift->id, 'name' => $gift->name, 'count' => $data['quantity'], 'from' => $u->name, 'sender' => $u->id, 'to' => $recipient->name]);

        return compact('rate', 'agency', 'gift', 'data');
    }

    public function convert(User $u, int $op, array $data)
    {
        abort_unless($this->eligible($u), 403);
        $rate = DB::table('rates')->whereCountry($u->country)->sharedLock()->firstOrFail();
        $paisa = intdiv($data['diamonds'] * $rate->paisa_per_thousand, 1000);
        abort_if($paisa < 1, 422);
        $this->ledger->lock([$u->id]);
        $this->ledger->post($op, $u->id, 'diamonds', -$data['diamonds']);
        $this->ledger->post($op, $u->id, 'available', $paisa);

        return compact('rate', 'data', 'paisa');
    }

    public function withdraw(User $u, int $op, array $data)
    {
        abort_unless($this->eligible($u), 403);
        $rate = DB::table('rates')->whereCountry($u->country)->sharedLock()->firstOrFail();
        $paisa = $data['paisa'];
        abort_if($paisa < $rate->minimum || $paisa <= $rate->fee, 422, 'Below minimum payout.');
        $this->ledger->lock([$u->id]);
        $this->ledger->post($op, $u->id, 'available', -$paisa);
        $this->ledger->post($op, $u->id, 'reserved', $paisa);
        DB::table('payouts')->insert(['operation_id' => $op, 'user_id' => $u->id, 'method' => $data['method'], 'kind' => 'withdraw', 'paisa' => $paisa, 'fee' => $rate->fee, 'destination' => Crypt::encryptString($data['destination']), 'created_at' => now()]);

        foreach (DB::table('role_user')->whereRole('super_admin')->pluck('user_id') as $operator) {
            DB::table('notices')->insert(['user_id' => $operator, 'topic' => 'Withdrawal pending', 'subject' => $op]);
            event(new Changed($operator, 'notice', $op));
        }

        return compact('paisa', 'rate');
    }

    public function recharge(User $u, int $op, array $data)
    {
        $package = DB::table('packages')->whereId($data['package_id'])->where('enabled', 1)->sharedLock()->firstOrFail();
        $path = $data['proof']->store('proofs', 'local');
        abort_unless($path, 500);
        DB::table('payouts')->insert(['operation_id' => $op, 'user_id' => $u->id, 'kind' => 'recharge', 'method' => $data['method'], 'paisa' => $package->paisa, 'proof' => $path, 'created_at' => now()]);

        return compact('package');
    }

    public function decide(User $admin, int $op, array $data)
    {
        $p = DB::table('payouts')->whereId($data['id'])->lockForUpdate()->firstOrFail();
        abort_if($admin->id === $p->user_id, 403);
        $approve = $data['decision'] === 'approve';
        if ($p->kind === 'withdraw') {
            abort_unless($approve ? ($p->status === 'processing' && $p->processor_id === $admin->id) : in_array($p->status, ['pending', 'review', 'approved']), 409);
        } else {
            abort_unless($p->status === 'pending', 409);
        }
        $this->ledger->lock([$p->user_id]);
        if ($p->kind === 'withdraw') {
            $this->ledger->post($op, $p->user_id, 'reserved', -$p->paisa);
            if (! $approve) {
                $this->ledger->post($op, $p->user_id, 'available', $p->paisa);
            }
        } elseif ($approve) {
            $pkg = json_decode(DB::table('operations')->whereId($p->operation_id)->value('details'))->package;
            $this->ledger->post($op, $p->user_id, 'coins', $pkg->coins);
            $this->ledger->post($op, $p->user_id, 'bonus', $pkg->bonus);
        }
        DB::table('payouts')->whereId($p->id)->update(['status' => $approve ? ($p->kind === 'withdraw' ? 'paid' : 'completed') : 'rejected', 'reference' => $approve ? $data['reference'] : null, 'updated_at' => now()]);

        return $data;
    }

    public function membership(User $u, int $op, array $data)
    {
        $tier = $data['tier'];
        $price = (int) DB::table('settings')->whereName($tier)->value('value');
        $this->ledger->lock([$u->id]);
        $this->ledger->spend($op, $u->id, $price, true);
        $key = ['user_id' => $u->id, 'tier' => $tier];
        $expiry = DB::table('memberships')->where($key)->value('expires_at');
        DB::table('memberships')->updateOrInsert($key, ['expires_at' => max(now(), Carbon::parse($expiry))->addDays(30)]);

        return compact('tier', 'price');
    }
}
