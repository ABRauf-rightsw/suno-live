<?php

namespace App\Http\Controllers;

use App\Models\Room;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AdminPanel
{
    public function community(Request $r)
    {
        $section = $r->query('section', 'dashboard');
        abort_unless(in_array($section, ['dashboard', 'rooms', 'members', 'moderation', 'settings'], true), 404);
        $r->validate(['q' => 'nullable|string|max:100', 'status' => 'nullable|in:active,banned,suspended,deletion_requested', 'days' => 'sometimes|in:7,14,30', 'size' => 'sometimes|in:2,10,25,50,100']);
        $size = $r->integer('size', 10);
        $data = compact('section');
        if ($section === 'rooms') {
            $term = trim($r->query('q') ?? '');
            $data['rooms'] = Room::whereKind('room')->whereNull('closed_at')
                ->with('owner:id,name,suno_id')->withCount(['members', 'members as speakers_count' => fn ($q) => $q->whereNotNull('seat')])
                ->when($term !== '', fn ($q) => $q->where(function ($w) use ($term) {
                    $w->whereRaw('LOCATE(?,rooms.name)>0', [$term])
                        ->orWhereHas('owner', fn ($o) => $o->whereRaw('LOCATE(?,name)>0', [$term]));
                    if (ctype_digit($term)) {
                        $w->orWhere('rooms.id', $term);
                    }
                }))
                ->orderByDesc('members_count')->latest('id')->paginate($size)->withQueryString();
        } elseif ($section === 'settings') {
            abort_unless($r->user()->permits('*'), 403);
            $data['settings'] = DB::table('settings')->whereIn('name', ['registration', 'voice', 'rooms', 'calls', 'finance'])->pluck('value', 'name');
        } elseif ($section === 'moderation') {
            $data['reports'] = DB::table('reports')->join('users', 'users.id', '=', 'reports.peer_id')->where('resolved', false)->select('reports.*', 'users.name', 'users.suno_id')->orderByDesc('reports.id')->paginate($size)->withQueryString();
        } else {
            $term = trim($r->query('q') ?? '');
            $users = User::query()->when($term !== '', fn ($q) => $q->where(fn ($w) => $w->where('name', 'like', "%$term%")->orWhere('username', 'like', "%$term%")->orWhere('email', 'like', "%$term%")->orWhere('suno_id', $term)))
                ->when($r->status, fn ($q, $status) => $q->whereStatus($status))->latest('id')->paginate($size)->withQueryString();
            $data['users'] = $users;
            $data['roles'] = DB::table('role_user')->whereIn('user_id', $users->pluck('id'))->get()->groupBy('user_id');
            if ($section === 'dashboard') {
                $days = $r->integer('days', 7);
                $start = now()->startOfDay()->subDays($days - 1);
                $daily = User::where('created_at', '>=', $start)->selectRaw('DATE(created_at) day, count(*) total')->groupBy('day')->pluck('total', 'day');
                $series = [];
                for ($i = 0; $i < $days; $i++) {
                    $date = $start->copy()->addDays($i);
                    $series[$date->format('M j')] = (int) ($daily[$date->toDateString()] ?? 0);
                }
                $data += compact('series', 'days') + [
                    'stats' => [
                        ['Total members', User::count(), 'users', 'purple', '/admin?section=members'],
                        ['Online now', User::whereStatus('active')->where('online_at', '>=', now()->subMinutes(2))->count(), 'radio', 'green', null],
                        ['Live rooms', DB::table('rooms')->whereKind('room')->whereNull('closed_at')->count(), 'mic', 'orange', '/admin?section=rooms'],
                        ['Open reports', DB::table('reports')->whereResolved(false)->count(), 'flag', 'rose', '/admin?section=moderation'],
                    ],
                    'hosts' => DB::table('hosts')->whereStatus('approved')->count(),
                    'agencies' => DB::table('agencies')->whereStatus('approved')->count(),
                    'grants' => DB::table('agora_sessions')->where('ends_at', '>', now())->count(),
                    'minutes' => (int) ceil(DB::table('agora_sessions')->where('starts_at', '>=', now()->startOfMonth())->sum('seconds') / 60),
                ];
            }
        }

        return view('admin', $data);
    }

    public function operations(Request $r)
    {
        abort_unless($r->user()->permits('*'), 403);
        $section = $r->query('section', 'payments');
        $r->validate(['size' => 'sometimes|in:2,10,25,50,100']);
        $page = fn ($query, $name = 'page') => $query->paginate($r->integer('size', 10), ['*'], $name)->withQueryString();
        $data = match ($section) {
            'payments' => ['payments' => $page(DB::table('payouts')->whereIn('status', ['pending', 'review', 'approved', 'processing'])->orderBy('id'))],
            'agencies' => ['agencies' => $page(DB::table('agencies')->orderByRaw("status = 'pending' DESC")->latest('id'))],
            'hosts' => ['hosts' => $page(DB::table('hosts')->join('users', 'hosts.user_id', '=', 'users.id')->select('hosts.*', 'users.name', 'users.suno_id')->orderByRaw("hosts.status = 'review' DESC")->latest('hosts.id'))],
            'transfers' => ['transfers' => $page(DB::table('transfers')->whereStatus('review')->orderBy('id'))],
            'audit' => ['logs' => $page(DB::table('audit_logs')->latest('id'))],
            'store' => ['gifts' => $page(DB::table('gifts')->join('gift_categories', 'gift_categories.id', '=', 'gifts.category_id')->select('gifts.*', 'gift_categories.name as category')->orderBy('gifts.position')->orderBy('gifts.id'))],
            'rates' => ['rates' => $page(DB::table('rates')->orderBy('country'))],
            'ledger' => ['activity' => $page(DB::table('postings')->latest('id'))],
            'content' => ['pages' => $page(DB::table('pages')->orderBy('slug'))],
            'discovery' => ['categories' => $page(DB::table('categories')->orderBy('name'))],
            'operators','credits' => [],
            default => abort(404),
        };

        return view('ops', compact('section') + $data);
    }
}
