<?php

use App\Http\Controllers\AccountController;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

Route::get('/', fn () => auth()->check() && auth()->user()->managesCommunity() ? redirect('/admin') : view('login'))->name('login');
Route::get('reset-password/{token}', fn ($token) => view('reset', compact('token')))->name('password.reset');
Route::post('reset-password', [AccountController::class, 'reset'])->middleware('throttle:5,1');
require __DIR__.'/admin.php';

Route::get('policy/{slug}', fn ($slug) => response(DB::table('pages')->whereSlug($slug)->whereNotNull('body')->firstOrFail()->body, 200, ['Content-Type' => 'text/plain; charset=utf-8']));
