<?php

namespace App\Services;

use App\Events\Changed;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class Settlement
{
    public function __construct(private Ledger $ledger) {}

    public function progress(User $operator, int $id, string $next): void
    {
        $p = DB::table('payouts')->whereId($id)->lockForUpdate()->firstOrFail();
        abort_if($operator->id === $p->user_id || $p->kind !== 'withdraw', 403);
        $allowed = ['pending' => 'review', 'review' => 'approved', 'approved' => 'processing'];
        abort_unless(($allowed[$p->status] ?? null) === $next, 409);
        $owner = User::whereStatus('active')->findOrFail($p->user_id);
        abort_unless(app(Economy::class)->eligible($owner), 403);
        DB::table('payouts')->whereId($id)->update(['status' => $next, 'processor_id' => $operator->id, 'updated_at' => now()]);
        event(new Changed($owner->id, 'wallet', $id));
    }

    public function cancel(User $user, int $op, array $data): array
    {
        $p = DB::table('payouts')->whereUserId($user->id)->whereId($data['id'])->lockForUpdate()->firstOrFail();
        abort_unless($p->status === 'pending' && $p->kind === 'withdraw', 409);
        $this->ledger->lock([$user->id]);
        $this->ledger->post($op, $user->id, 'reserved', -$p->paisa);
        $this->ledger->post($op, $user->id, 'available', $p->paisa);
        DB::table('payouts')->whereId($p->id)->update(['status' => 'cancelled', 'updated_at' => now()]);

        return $data;
    }

    public function reverse(int $op, array $data): array
    {
        $original = DB::table('operations')->whereId($data['id'])->lockForUpdate()->firstOrFail();
        abort_unless(in_array($original->kind, ['gift', 'assign', 'convert']), 422, 'Only credits, gifts and conversions can be reversed.');
        abort_if(DB::table('reversals')->whereOriginalId($original->id)->exists(), 409);
        $entries = DB::table('postings')->whereOperationId($original->id)->get();
        abort_if($entries->isEmpty(), 409);
        $this->ledger->lock($entries->pluck('user_id')->all());
        foreach ($entries as $posting) {
            $this->ledger->post($op, $posting->user_id, $posting->asset, -$posting->delta);
        }
        DB::table('reversals')->insert(['operation_id' => $op, 'original_id' => $original->id]);

        return $data;
    }
}
