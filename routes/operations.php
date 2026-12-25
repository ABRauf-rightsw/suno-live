<?php

use App\Events\Changed;
use App\Http\Controllers\AdminPanel;
use App\Models\Room;
use App\Models\User;
use App\Services\Economy;
use App\Services\Ledger;
use App\Services\Report;
use App\Services\Settlement;
use App\Services\Transfer;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Storage;

Route::middleware(['auth', 'active', 'can:access-admin'])->prefix('ops')->group(function () {
    Route::get('/', [AdminPanel::class, 'operations']);
    Route::get('reports', function (Request $r, Report $report) {
        abort_unless($r->user()->permits('*'), 403);
        $r->validate(['country' => 'nullable|exists:countries,code', 'period' => 'sometimes|in:today,week,month']);

        return view('report', $report->forPeriod($r->country, $r->period ?? 'month') + ['countries' => DB::table('countries')->orderBy('name')->get()]);
    });
    Route::get('export', function (Request $r) {
        abort_unless($r->user()->permits('*'), 403);
        $r->validate(['from' => 'required|date_format:Y-m-d', 'to' => 'required|date_format:Y-m-d|after_or_equal:from', 'country' => 'nullable|exists:countries,code']);
        $q = DB::table('postings as p')->join('users as u', 'u.id', '=', 'p.user_id')->whereBetween('p.created_at', [$r->from.' 00:00:00', $r->to.' 23:59:59'])->when($r->country, fn ($q) => $q->where('u.country', $r->country))->select(['p.id', 'p.operation_id', 'p.created_at', 'u.suno_id', 'u.country', 'p.asset', 'p.delta', 'p.balance'])->orderBy('p.id');

        return response()->streamDownload(function () use ($q) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Posting', 'Operation', 'UTC', 'Suno ID', 'Country', 'Asset', 'Change', 'Balance']);
            foreach ($q->cursor() as $entry) {
                fputcsv($out, (array) $entry);
            }
            fclose($out);
        }, 'suno-ledger.csv', ['Content-Type' => 'text/csv', 'Cache-Control' => 'private, no-store']);
    });
    Route::get('proof/{id}', function (Request $r, int $id) {
        abort_unless($r->user()->permits('*'), 403);
        $path = DB::table('payouts')->whereId($id)->value('proof');
        abort_unless($path, 404);

        return Storage::disk('local')->download($path);
    });
    Route::post('{action}', function (Request $r, Ledger $ledger, Economy $economy, string $action) {
        $u = $r->user();
        abort_unless($u->permits('*'), 403);
        $positive = 'required|integer|between:1,1000000000';
        $nonnegative = 'required|integer|between:0,1000000000';
        DB::transaction(function () use ($r, $ledger, $economy, $action, $u, $positive, $nonnegative) {
            $subject = (string) $r->integer('id');
            switch ($action) {
                case 'category':
                    $d = $r->validate(['name' => 'required|string|max:40', 'enabled' => 'required|boolean']);
                    DB::table('categories')->updateOrInsert(['name' => $d['name']], $d);
                    $subject = $d['name'];
                    break;
                case 'level':
                    $d = $r->validate(['name' => 'required|string|max:40', 'metric' => 'required|in:wealth,charm', 'threshold' => $nonnegative]);
                    DB::table('levels')->updateOrInsert(['metric' => $d['metric'], 'threshold' => $d['threshold']], $d);
                    $subject = $d['name'];
                    break;
                case 'room':
                    $d = $r->validate(['id' => $positive, 'feature' => 'required|in:featured,official,close', 'value' => 'required|boolean']);
                    $room = Room::lockForUpdate()->whereKind('room')->whereNull('closed_at')->findOrFail($d['id']);
                    $room->update($d['feature'] === 'close' ? ['closed_at' => now()] : [$d['feature'] => $d['value']]);
                    Changed::room($room);
                    break;
                case 'grant':
                    $d = $r->validate(['suno_id' => $positive, 'role' => 'required|in:admin,country_manager', 'mode' => 'required|in:add,remove']);
                    $target = User::whereSunoId($d['suno_id'])->firstOrFail();
                    abort_if($target->is($u) || $target->permits('*'), 403);
                    $key = ['user_id' => $target->id, 'role' => $d['role']];
                    if ($d['mode'] === 'add') {
                        DB::table('role_user')->insertOrIgnore($key);
                    } else {
                        DB::table('role_user')->where($key)->delete();
                    }
                    $subject = json_encode($d);
                    break;
                case 'event':
                    $d = $r->validate(['name' => 'required|string|max:70', 'description' => 'required|string|max:250', 'country' => 'required|exists:countries,code', 'starts_at' => 'required|date', 'ends_at' => 'required|date|after:starts_at']);
                    $subject = DB::table('events')->insertGetId($d);
                    break;
                case 'page':
                    $d = $r->validate(['slug' => 'required|exists:pages,slug', 'body' => 'required|string|max:40000']);
                    DB::table('pages')->whereSlug($d['slug'])->update(['body' => $d['body']]);
                    $subject = $d['slug'];
                    break;
                case 'transfer':
                    $d = $r->validate(['id' => $positive, 'status' => 'required|in:approved,rejected']);
                    app(Transfer::class)->decide($u, $d['id'], $d['status'], true);
                    break;
                case 'method':
                    $d = $r->validate(['name' => 'required|string|max:60', 'enabled' => 'required|boolean']);
                    DB::table('methods')->updateOrInsert(['name' => $d['name']], $d);
                    $subject = $d['name'];
                    break;
                case 'progress':
                    $d = $r->validate(['id' => $positive, 'status' => 'required|in:review,approved,processing']);
                    app(Settlement::class)->progress($u, $d['id'], $d['status']);
                    $subject .= ' '.$d['status'];
                    break;
                case 'reverse':
                    $d = $r->validate(['id' => $positive, 'reason' => 'required|string|max:180']);
                    $ledger->execute($u, (string) $r->nonce, $action, $d, fn ($op) => app(Settlement::class)->reverse($op, $d));
                    break;
                case 'achievement':
                    $d = $r->validate(['name' => 'required|string|max:50', 'icon' => 'required|string|max:10', 'metric' => 'required|in:wealth,charm', 'threshold' => $positive]);
                    DB::table('achievements')->updateOrInsert(['name' => $d['name']], $d);
                    $subject = $d['name'];
                    break;
                case 'assign':
                    $d = $r->validate(['suno_id' => $positive, 'coins' => $positive, 'reason' => 'required|string|max:120']);
                    $uid = User::whereSunoId($d['suno_id'])->whereStatus('active')->firstOrFail()->id;
                    abort_if($uid === $u->id, 403);
                    $subject = $ledger->execute($u, (string) $r->nonce, $action, $d, function ($op) use ($ledger, $uid, $d) {
                        $ledger->lock([$uid]);
                        $ledger->post($op, $uid, 'coins', $d['coins']);

                        return $d;
                    })['operation'];
                    break;
                case 'decide':
                    $d = $r->validate(['id' => $positive, 'decision' => 'required|in:approve,reject', 'reference' => 'required_if:decision,approve|nullable|string|max:100|unique:payouts']);
                    $ledger->execute($u, (string) $r->nonce, $action, $d, fn ($op) => $economy->decide($u, $op, $d));
                    break;
                case 'rates':
                    $d = $r->validate(['country' => 'required|exists:countries,code', 'host_bps' => $nonnegative, 'agency_bps' => $nonnegative, 'minimum' => $positive, 'fee' => $nonnegative, 'paisa_per_thousand' => $positive]);
                    abort_if($d['host_bps'] + $d['agency_bps'] > 10000 || $d['fee'] >= $d['minimum'], 422);
                    DB::table('rates')->updateOrInsert(['country' => $d['country']], $d);
                    $subject = json_encode($d);
                    break;
                case 'package':
                    $d = $r->validate(['name' => 'required|string|max:60', 'coins' => $positive, 'bonus' => $nonnegative, 'paisa' => $positive]);
                    $subject = DB::table('packages')->insertGetId($d);
                    break;
                case 'gift':
                    $d = $r->validate(['id' => $positive, 'coins' => $positive, 'enabled' => 'required|boolean', 'effect' => 'nullable|in:burst,fly,drive,pounce,rain', 'position' => 'nullable|integer|between:0,1000']);
                    DB::table('gifts')->whereId($d['id'])->update(['effect' => $d['effect'] ?? null, 'position' => $d['position'] ?? 0] + $d);
                    break;
                case 'gift-new':
                    $d = $r->validate(['name' => 'required|string|max:40|unique:gifts,name', 'category' => 'required|string|max:40', 'coins' => $positive, 'effect' => 'nullable|in:burst,fly,drive,pounce,rain']);
                    DB::table('gift_categories')->insertOrIgnore(['name' => $d['category']]);
                    $subject = (string) DB::table('gifts')->insertGetId(['category_id' => DB::table('gift_categories')->whereName($d['category'])->value('id'), 'name' => $d['name'], 'coins' => $d['coins'], 'effect' => $d['effect'] ?? null, 'enabled' => false]);
                    break;
                case 'gift-media':
                    // Icon: still or animated image for the gift grid. Animation: Lottie JSON (transparent) or MP4/WebM video played full screen.
                    $d = $r->validate(['id' => $positive, 'icon' => 'nullable|file|max:2048|extensions:png,webp,gif|mimetypes:image/png,image/webp,image/gif', 'animation' => 'nullable|file|max:15360|extensions:json,mp4,webm', 'clear' => 'nullable|in:icon,animation']);
                    $gift = DB::table('gifts')->whereId($d['id'])->lockForUpdate()->firstOrFail();
                    $public = Storage::disk('public');
                    $changes = [];
                    if ($r->clear === 'icon' || $r->hasFile('icon')) {
                        $gift->icon && $public->delete($gift->icon);
                        $changes['icon'] = $r->hasFile('icon') ? $r->file('icon')->store('gifts', 'public') : null;
                    }
                    if ($r->clear === 'animation' || $r->hasFile('animation')) {
                        $type = null;
                        if ($file = $r->file('animation')) {
                            $type = strtolower($file->getClientOriginalExtension()) === 'json' ? 'lottie' : 'video';
                            if ($type === 'lottie') {
                                $json = json_decode((string) file_get_contents($file->path()), true);
                                abort_unless(is_array($json) && isset($json['layers'], $json['w'], $json['h']), 422, 'The JSON file is not a Lottie animation.');
                            } else {
                                abort_unless(in_array($file->getMimeType(), ['video/mp4', 'video/webm'], true), 422, 'Upload an MP4 or WebM video.');
                            }
                        }
                        $gift->animation && $public->delete($gift->animation);
                        $changes += ['animation' => $file ? $file->store('gifts', 'public') : null, 'animation_type' => $type];
                    }
                    abort_unless($changes, 422, 'Choose a file to upload.');
                    DB::table('gifts')->whereId($gift->id)->update($changes);
                    break;
                case 'tier':
                    $d = $r->validate(['tier' => 'required|in:VIP,SVIP', 'coins' => $positive]);
                    DB::table('settings')->updateOrInsert(['name' => $d['tier']], ['value' => $d['coins']]);
                    $subject = $d['tier'];
                    break;
                case 'agencies':case 'hosts':
                    $d = $r->validate(['id' => $positive, 'status' => 'required|in:approved,rejected']);
                    $entry = DB::table($action)->whereId($d['id'])->whereStatus($action === 'hosts' ? 'review' : 'pending')->lockForUpdate()->firstOrFail();
                    $uid = $entry->owner_id ?? $entry->user_id;
                    abort_if($uid === $u->id, 403);
                    DB::table($action)->whereId($entry->id)->update(['status' => $d['status']]);
                    if ($d['status'] === 'approved') {
                        DB::table('role_user')->insertOrIgnore(['user_id' => $uid, 'role' => $action === 'hosts' ? 'host' : 'agency_owner']);
                    }
                    break;
                default:abort(404);
            }
            DB::table('audit_logs')->insert(['user_id' => $u->id, 'action' => $action, 'subject' => $subject]);
        }, 5);

        return back()->with('saved', 'Changes recorded.');
    });
});
