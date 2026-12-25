<?php

use App\Http\Controllers\AccountController;
use App\Http\Resources\Profile;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->middleware('throttle:240,1,v1')->group(function () {
    Route::get('countries', fn () => DB::table('countries')->where('enabled', 1)->orderBy('name')->get());
    Route::get('settings', fn () => DB::table('settings')->whereIn('name', ['registration', 'rooms', 'calls', 'voice', 'finance'])->pluck('value', 'name'));
    foreach (['login', 'register', 'forgot', 'reset'] as $method) {
        Route::post("auth/$method", [AccountController::class, $method])->middleware('throttle:6,1,credentials');
    }
    Route::middleware(['auth:sanctum', 'active'])->group(function () {
        Route::get('profile', fn (Request $r) => new Profile(User::withBadges()->findOrFail($r->user()->id)));
        Route::get('auth/sessions', fn (Request $r) => $r->user()->tokens()->get(['id', 'name', 'last_used_at', 'expires_at']));
        Route::delete('auth/sessions/{id}', function (Request $r, $id) {
            $r->user()->tokens()->whereKey($id)->delete();

            return response()->noContent();
        });
        Route::post('auth/logout', function (Request $r) {
            $r->user()->currentAccessToken()->delete();

            return response()->noContent();
        });
        Route::post('auth/logout-all', function (Request $r) {
            $r->user()->tokens()->delete();

            return response()->noContent();
        });

        Route::post('profile', [AccountController::class, 'update']);
        Route::delete('profile', function (Request $r) {
            $r->validate(['password' => 'required|current_password:sanctum']);
            $r->user()->forceFill(['status' => 'deletion_requested'])->save();
            $r->user()->tokens()->delete();

            return response()->noContent();
        });
        require __DIR__.'/community.php';
        Route::get('users', [AccountController::class, 'search']);
        Route::match(['put', 'delete'], 'users/{peer}/{kind}', [AccountController::class, 'relation'])->whereIn('kind', ['follow', 'friend', 'block']);
        Route::get('relationships', fn (Request $r) => DB::table('relationships')->where('user_id', $r->user()->id)->orWhere(fn ($q) => $q->where('peer_id', $r->user()->id)->where('kind', 'friend'))->get());
        Route::post('reports', function (Request $r) {
            return ['id' => DB::table('reports')->insertGetId($r->validate(['peer_id' => 'required|exists:users,id', 'reason' => 'required|string|max:500']) + ['user_id' => $r->user()->id, 'created_at' => now()])];
        });
    });
});
