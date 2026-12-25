<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use RuntimeException;

class StarterAccountsSeeder extends Seeder
{
    public function run(): void
    {
        $password = (string) config('starter.password');
        if (strlen($password) < 8 || strlen($password) > 72) {
            throw new RuntimeException('Set STARTER_PASSWORD (8 to 72 bytes) before running this seeder.');
        }

        DB::transaction(function () use ($password) {
            $admin = $this->account(config('starter.admin_email'), 'itsabdulraufid', 'Abdul Rauf', 'super_admin', $password);
            $this->account('user@example.com', 'suno_user', 'Suno User', 'user', $password);
            $host = $this->account('host@example.com', 'suno_host', 'Suno Host', 'host', $password);
            if (! $host->wasRecentlyCreated) {
                return;
            }
            $common = ['status' => 'approved', 'created_at' => now(), 'updated_at' => now(),
                'verification' => Crypt::encryptString('Starter fixture only. Identity has not been checked.')];
            $agency = DB::table('agencies')->whereOwnerId($admin->id)->first();
            if ($agency && ($agency->name !== 'Suno Starter Agency' || $agency->status !== 'approved')) {
                throw new RuntimeException('Cannot attach a test host to an unrelated or inactive agency.');
            }
            $id = $agency?->id ?? DB::table('agencies')->insertGetId($common + [
                'owner_id' => $admin->id, 'name' => 'Suno Starter Agency', 'country' => 'PK', 'code' => bin2hex(random_bytes(8)),
            ]);
            DB::table('role_user')->insertOrIgnore(['user_id' => $admin->id, 'role' => 'agency_owner']);
            DB::table('hosts')->insert($common + ['user_id' => $host->id, 'agency_id' => $id]);
        });
    }

    private function account(string $email, string $username, string $name, string $role, string $password): User
    {
        $user = User::whereEmail($email)->lockForUpdate()->first();
        if ($user) {
            if ($user->username !== $username || ! DB::table('role_user')->whereUserId($user->id)->whereRole($role)->exists()) {
                throw new RuntimeException("Existing account conflicts with starter role $role. No permissions changed.");
            }

            return $user;
        }
        $user = User::create(compact('email', 'username', 'name', 'password') + [
            'country' => 'PK', 'birth_date' => '1995-01-01', 'gender' => 'unspecified',
        ]);
        if ($role !== 'user') {
            DB::table('role_user')->insert(['user_id' => $user->id, 'role' => $role]);
        }

        return $user;
    }
}
