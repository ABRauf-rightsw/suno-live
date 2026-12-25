<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Facades\DB;

class Transfer
{
    public function request(User $u, string $code): int
    {
        return DB::transaction(function () use ($u, $code) {
            $h = DB::table('hosts')->whereUserId($u->id)->whereStatus('approved')->lockForUpdate()->firstOrFail();
            $a = DB::table('agencies')->whereCode($code)->whereCountry($u->country)->whereStatus('approved')->firstOrFail();
            abort_if($a->id === $h->agency_id || DB::table('transfers')->whereUserId($u->id)->whereIn('status', ['pending', 'review'])->exists(), 409);

            return DB::table('transfers')->insertGetId(['user_id' => $u->id, 'source_id' => $h->agency_id, 'destination_id' => $a->id, 'created_at' => now()]);
        }, 3);
    }

    public function decide(User $user, int $id, string $status, bool $admin = false): void
    {
        DB::transaction(function () use ($id, $user, $status, $admin) {
            $row = DB::table('transfers')->whereId($id)->whereStatus($admin ? 'review' : 'pending')->lockForUpdate()->firstOrFail();
            $agency = DB::table('agencies')->whereId($row->destination_id)->whereStatus('approved')->firstOrFail();
            abort_unless($admin ? $user->permits('*') && $row->user_id !== $user->id && $agency->owner_id !== $user->id : $agency->owner_id === $user->id, 403);
            abort_unless(in_array($status, ['rejected', $admin ? 'approved' : 'review']), 422);
            if ($status === 'approved') {
                abort_unless(DB::table('hosts')->whereUserId($row->user_id)->whereAgencyId($row->source_id)->whereStatus('approved')->update(['agency_id' => $agency->id, 'updated_at' => now()]), 409);
            }
            DB::table('transfers')->whereId($id)->update(['status' => $status, 'updated_at' => now()]);
        }, 3);
    }
}
