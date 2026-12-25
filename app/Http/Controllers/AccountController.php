<?php

namespace App\Http\Controllers;

use App\Events\Changed;
use App\Http\Requests\RegisterRequest;
use App\Http\Resources\Profile;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;

class AccountController
{
    public function register(RegisterRequest $r)
    {
        abort_unless(DB::table('settings')->where('name', 'registration')->value('value'), 403);
        $data = $r->validated();
        if ($r->hasFile('avatar')) {
            $data['avatar'] = $r->file('avatar')->store('avatars', 'public');
        }
        $user = DB::transaction(fn () => User::create($data));

        return response()->json($this->session($user), 201);
    }

    private function session(User $user)
    {
        return ['user' => new Profile($user), 'token' => $user->createToken('mobile', ['*'], now()->addDays(30))->plainTextToken];
    }

    public function login(Request $r)
    {
        $r->validate(['email' => 'required|email', 'password' => 'required|string']);
        $u = User::whereEmail($r->email)->first();
        abort_unless($u && Hash::check($r->password, $u->password), 401, 'Invalid credentials.');
        abort_unless($u->status === 'active', 403, 'Account unavailable.');

        return $this->session($u);
    }

    public function forgot(Request $r)
    {
        Password::sendResetLink($r->validate(['email' => 'required|email']));

        return ['message' => 'Check your inbox if registered.'];
    }

    public function reset(Request $r)
    {
        $status = Password::reset($r->validate(['email' => 'required|email', 'password' => 'required|string|min:10|max:72|confirmed', 'token' => 'required|string']), function (User $u, $p) {
            DB::transaction(function () use ($u, $p) {
                $u->update(['password' => $p]);
                $u->tokens()->delete();
                DB::table('sessions')->where('user_id', $u->id)->delete();
            });
        });
        abort_unless($status === Password::PASSWORD_RESET, 422, 'Invalid or expired reset link.');

        return ['message' => 'Password changed.'];
    }

    public function update(Request $r)
    {
        $data = $r->validate(['name' => 'sometimes|required|string|max:60', 'bio' => 'nullable|string|max:250', 'show_gender' => 'sometimes|boolean', 'avatar' => 'sometimes|image|mimes:jpg,png,webp|max:2048']);
        if ($r->hasFile('avatar')) {
            $data['avatar'] = $r->file('avatar')->store('avatars', 'public');
        }
        $r->user()->update($data);

        return new Profile($r->user());
    }

    public function search(Request $r)
    {
        $r->validate(['q' => 'nullable|string|max:60', 'country' => 'nullable|exists:countries,code']);
        $u = $r->user();
        $q = User::withBadges()->where('status', 'active')->where('id', '!=', $u->id)->whereNotIn('id', $u->blocked());
        if ($r->country) {
            $q->whereCountry($r->country);
        }
        if ($r->q) {
            $q->where(fn ($s) => $s->where('name', 'like', $r->q.'%')->orWhere('username', 'like', $r->q.'%')->orWhere('suno_id', (int) $r->q));
        }

        return Profile::collection($q->latest('id')->paginate(25));
    }

    public function relation(Request $r, User $peer, string $kind)
    {
        $u = $r->user();
        abort_if($u->is($peer) || $peer->status !== 'active', 403);
        DB::transaction(function () use ($u, $peer, $kind, $r) {
            $ids = [$u->id, $peer->id];
            User::whereIn('id', $ids)->orderBy('id')->lockForUpdate()->get();
            $key = ['user_id' => $u->id, 'peer_id' => $peer->id, 'kind' => $kind];
            $edges = DB::table('relationships');
            if ($r->isMethod('delete')) {
                $edges->where($key)->delete();

                return;
            }
            if ($kind === 'block') {
                $edges->whereIn('user_id', $ids)->whereIn('peer_id', $ids)->where('kind', '!=', 'block')->delete();
            } else {
                abort_if(User::whereIn('id', $u->blocked())->whereKey($peer->id)->exists(), 403);
            }
            $added = DB::table('relationships')->insertOrIgnore($key + ['created_at' => now()]);
            if ($added && $kind !== 'block') {
                DB::table('notices')->insert(['user_id' => $peer->id, 'topic' => $kind, 'subject' => $u->id]);
                event(new Changed($peer->id, 'social', $u->id));
            }
            if ($kind === 'block') {
                foreach (DB::table('participants as a')->join('participants as b', 'b.room_id', '=', 'a.room_id')->where('a.user_id', $u->id)->where('b.user_id', $peer->id)->pluck('a.room_id') as $room) {
                    foreach ($ids as $id) {
                        event(new Changed($id, 'room', $room));
                    }
                }
            }
        }, 3);

        return response()->noContent();
    }
}
