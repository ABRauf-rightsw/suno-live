<?php

use App\Events\Changed;
use App\Models\User;
use App\Services\Agora;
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

// Diagnose voice configuration on a server without printing any credential.
Artisan::command('agora:check', function () {
    require_once base_path('third_party/agora/AccessToken2.php');
    $this->line('Configuration cached: '.(app()->configurationIsCached() ? 'yes (run php artisan config:cache again after every .env change)' : 'no'));
    $this->line('AGORA_ENABLED: '.(config('agora.enabled') ? 'true' : 'false'));
    $this->line('AGORA_APP_ID: '.(config('agora.app_id') ? strlen(config('agora.app_id')).' characters' : 'blank'));
    $this->line('AGORA_APP_CERTIFICATE: '.(config('agora.certificate') ? strlen(config('agora.certificate')).' characters' : 'blank'));
    $this->line('AGORA_MONTHLY_MINUTE_LIMIT: '.config('agora.limit'));
    $this->line('Grant length: '.min(Agora::MAX_TTL, config('agora.ttl')).' seconds');
    $this->line('Voice switch (admin settings): '.(DB::table('settings')->whereName('voice')->value('value') ? 'on' : 'off'));
    $used = (int) ceil(DB::table('agora_sessions')->where('starts_at', '>=', now()->startOfMonth())->sum('seconds') / 60);
    $this->line("Minutes reserved this month: $used");
    if ($problems = Agora::problems()) {
        foreach ($problems as $problem) {
            $this->error($problem);
        }

        return 1;
    }
    $token = new AccessToken2(config('agora.app_id'), config('agora.certificate'), 60);
    $service = new ServiceRtc(Agora::channel(0), '12345678');
    $service->addPrivilege(ServiceRtc::PRIVILEGE_JOIN_CHANNEL, 60);
    $token->addService($service);
    $check = new AccessToken2;
    if (! $check->parse($token->build()) || ! $check->verifySignature(config('agora.certificate'))) {
        $this->error('A test token could not be signed and verified.');

        return 1;
    }
    $this->info('Voice configuration is valid and tokens sign correctly.');
    $this->line('If devices still fail to connect, confirm in the Agora console that this App ID uses "Secured mode: APP ID + Token" and that the certificate is the primary one.');

    return 0;
})->purpose('Check Agora voice configuration');
