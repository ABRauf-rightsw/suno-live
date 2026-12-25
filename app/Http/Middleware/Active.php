<?php

namespace App\Http\Middleware;

use Illuminate\Support\Facades\DB;

class Active
{
    public function handle($request, $next)
    {
        $u = $request->user();
        abort_unless($u && $u->status === 'active' && $u->birth_date <= now()->subYearsNoOverflow(18)->toDateString() && DB::table('countries')->where('code', $u->country)->value('enabled'), 403, 'Account unavailable.');

        return $next($request);
    }
}
