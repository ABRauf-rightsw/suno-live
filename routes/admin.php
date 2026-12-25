<?php

use App\Http\Controllers\AdminPanel;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Route;

Route::post('login', function (Request $r) {
    $r->validate(['email' => 'required|email', 'password' => 'required|string']);
    $u = User::whereEmail($r->email)->first();
    if (! $u || ! Hash::check($r->password, $u->password) || ! $u->managesCommunity()) {
        $r->session()->now('denied', true);

        return response()->view('login', [], 403);
    }
    Auth::login($u);
    $r->session()->regenerate();

    return redirect('/admin');
})->middleware('throttle:5,1,admin-login');
Route::post('logout', function (Request $r) {
    Auth::logout();
    $r->session()->invalidate();
    $r->session()->regenerateToken();

    return redirect('/');
});
Route::middleware(['auth', 'active', 'can:access-admin'])->group(function () {
    Route::get('admin', [AdminPanel::class, 'community']);
    Route::post('admin/{action}/{id}', function (Request $r, $action, $id) {
        $u = $r->user();
        $local = $u->permits('country') && ! $u->permits('users');
        abort_unless(($local && in_array($action, ['status', 'resolve'])) || $u->permits(match ($action) {
            'status' => 'users','resolve' => 'reports',default => '*'
        }), 403);
        DB::transaction(function () use ($u, $r, $action, $id, $local) {
            $subject = $id;
            if ($action === 'status') {
                $t = User::lockForUpdate()->findOrFail($id);
                abort_if(($local && $t->country !== $u->country) || $u->is($t) || DB::table('role_user')->where('user_id', $id)->whereIn('role', ['admin', 'super_admin', 'country_manager'])->exists(), 403);
                $t->forceFill($r->validate(['status' => 'required|in:active,suspended,banned']))->save();
                $t->tokens()->delete();
                DB::table('sessions')->where('user_id', $id)->delete();
                $subject .= ' '.$t->status;
            } elseif ($action === 'resolve') {
                abort_unless(DB::table('reports')->whereId($id)->when($local, fn ($q) => $q->whereIn('peer_id', User::whereCountry($u->country)->select('id')))->update(['resolved' => true]), 403);
            } elseif ($action === 'setting') {
                $r->validate(['key' => 'required|in:registration,rooms,calls,voice,finance', 'value' => 'required|boolean']);
                DB::table('settings')->whereName($r->key)->update(['value' => $r->value]);
                $subject = $r->key.' '.$r->value;
            } else {
                abort(404);
            }
            DB::table('audit_logs')->insert(['user_id' => $u->id, 'action' => $action, 'subject' => $subject]);
        });

        return back()->with('saved', 'Changes saved.');
    });
});

require __DIR__.'/operations.php';
