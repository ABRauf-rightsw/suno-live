<?php

use App\Events\Changed;
use App\Models\User;
use App\Services\Presence;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schedule;

Artisan::command('suno:admin {email}', function () {
    $u = User::whereEmail($this->argument('email'))->whereStatus('active')->firstOrFail();
    if ($this->confirm("Grant full access to $u->username ($u->suno_id)?")) {
        DB::table('role_user')->insertOrIgnore(['user_id' => $u->id, 'role' => 'super_admin']);
        $this->info('Access granted.');
    }
});
Schedule::command('sanctum:prune-expired')->daily();

Artisan::command('suno:reconcile', function () {
    $issues = 0;
    DB::transaction(function () use (&$issues) {
        foreach (DB::table('wallets')->orderBy('user_id')->lazy() as $wallet) {
            $totals = DB::table('postings')->whereUserId($wallet->user_id)->groupBy('asset')->selectRaw('asset, SUM(delta) AS total')->pluck('total', 'asset');
            foreach (['coins', 'bonus', 'diamonds', 'available', 'reserved'] as $asset) {
                if ((int) ($totals[$asset] ?? 0) !== (int) $wallet->$asset) {
                    $this->error("Ledger mismatch on $asset for user $wallet->user_id");
                    $issues++;
                }
            }
            $pending = DB::table('payouts')->whereUserId($wallet->user_id)->whereKind('withdraw')->whereIn('status', ['pending', 'review', 'approved', 'processing'])->sum('paisa');
            if ((int) $pending !== $wallet->reserved) {
                $this->error("Reservation mismatch for user $wallet->user_id");
                $issues++;
            }
        }
    });
    $this->info("Discrepancies: $issues");

    return $issues ? 1 : 0;
});
Schedule::command('suno:reconcile')->daily();
Schedule::call(function () {
    $limit = config('agora.limit') * 60;
    if (! $limit) {
        return;
    }
    $used = DB::table('agora_sessions')->where('starts_at', '>=', now()->startOfMonth())->sum('seconds');
    foreach ([50, 75, 90, 100] as $threshold) {
        if ($used * 100 >= $threshold * $limit && Cache::add('voice.alert.'.now()->format('Ym').'.'.$threshold, true, now()->endOfMonth())) {
            foreach (DB::table('role_user')->whereRole('super_admin')->pluck('user_id') as $id) {
                DB::table('notices')->insert(['user_id' => $id, 'topic' => "Voice allowance $threshold%", 'subject' => 0]);
                event(new Changed($id, 'notice', 0));
            }
        }
    }
})->everyMinute();

Schedule::call(fn () => app(Presence::class)->prune())->everyMinute();
