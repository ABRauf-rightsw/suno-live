<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

class Report
{
    public function forPeriod(?string $country, string $period): array
    {
        $start = match ($period) {
            'today' => now()->startOfDay(),'week' => now()->startOfWeek(),default => now()->startOfMonth()
        };
        $people = DB::table('users')->when($country, fn ($q) => $q->whereCountry($country));
        $ids = (clone $people)->select('id');
        $requests = DB::table('payouts')->whereIn('user_id', $ids)->where('updated_at', '>=', $start);
        $gifts = DB::table('gift_history')->whereIn('recipient_id', $ids)->where('created_at', '>=', $start)->whereNotIn('operation_id', DB::table('reversals')->select('original_id'));
        $wallets = DB::table('wallets')->whereIn('user_id', $ids);
        $agencies = DB::table('agencies')->when($country, fn ($q) => $q->whereCountry($country));
        $grants = DB::table('agora_sessions')->whereIn('user_id', $ids)->where('starts_at', '>=', $start);
        $byDay = (clone $grants)->selectRaw('DATE(starts_at) as day, SUM(seconds) as seconds, COUNT(DISTINCT user_id) as users')->groupBy('day')->orderByDesc('day')->paginate(10)->withQueryString();
        $activity = [
            'Registered members' => (clone $people)->count(),
            'Active accounts' => (clone $people)->whereStatus('active')->count(),
            'Online in last 2 min' => (clone $people)->whereStatus('active')->where('online_at', '>=', now()->subMinutes(2))->count(),
            'Approved agencies' => (clone $agencies)->whereStatus('approved')->count(),
            'Approved hosts' => DB::table('hosts')->whereIn('user_id', $ids)->whereStatus('approved')->count(),
            'Open voice rooms' => DB::table('rooms')->whereIn('owner_id', $ids)->whereKind('room')->whereNull('closed_at')->count(),
            'Purchased coins' => (clone $wallets)->sum('coins'),
            'Bonus coins' => (clone $wallets)->sum('bonus'),
            'Unconverted diamonds' => (clone $wallets)->sum('diamonds'),
            'Reserved paisa' => (clone $wallets)->sum('reserved'),
        ];
        $totals = [
            'New accounts' => (clone $people)->where('created_at', '>=', $start)->count(),
            'Approved recharges · paisa' => (clone $requests)->whereKind('recharge')->whereStatus('completed')->sum('paisa'),
            'Paid withdrawals · gross paisa' => (clone $requests)->whereKind('withdraw')->whereStatus('paid')->sum('paisa'),
            'Paid withdrawal fees · paisa' => (clone $requests)->whereStatus('paid')->sum('fee'),
            'Gift operations' => (clone $gifts)->count(),
            'Host diamonds' => (clone $gifts)->sum('host_share'),
            'Agency diamonds' => (clone $gifts)->sum('agency_share'),
            'Platform share · virtual units' => (clone $gifts)->sum('platform_share'),
        ];

        return compact('activity', 'totals', 'byDay', 'start', 'country', 'period');
    }
}
