<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        DB::table('countries')->upsert(json_decode(file_get_contents(__DIR__.'/countries.json'), true, 512, JSON_THROW_ON_ERROR), ['code'], ['name', 'flag', 'calling_code']);
        foreach (['super_admin' => ['*'], 'admin' => ['users', 'reports', 'rooms'], 'country_manager' => ['country'], 'agency_owner' => ['agency'], 'agency_manager' => ['recruit'], 'host' => ['hosting'], 'moderator' => ['moderate'], 'user' => ['social']] as $name => $permissions) {
            DB::table('roles')->insertOrIgnore(['name' => $name, 'permissions' => json_encode($permissions)]);
        }
        foreach (['Flowers' => 'Rose', 'Celebrations' => 'Crown', 'Music' => 'Vinyl'] as $name => $gift) {
            DB::table('gift_categories')->insertOrIgnore(compact('name'));
            DB::table('gifts')->insertOrIgnore(['category_id' => DB::table('gift_categories')->whereName($name)->value('id'), 'name' => $gift]);
        }
        foreach (['privacy', 'terms', 'community', 'virtual-currency', 'refund', 'withdrawal', 'agency', 'host', 'deletion'] as $slug) {
            DB::table('pages')->insertOrIgnore(compact('slug'));
        }
        foreach (['Friendship', 'Entertainment', 'Music', 'Gaming', 'Discussion', 'General chat', 'Talent', 'Community'] as $name) {
            DB::table('categories')->insertOrIgnore(compact('name'));
        }
        foreach (['JazzCash', 'Easypaisa', 'Bank'] as $name) {
            DB::table('methods')->insertOrIgnore(compact('name'));
        }
        foreach (['registration' => 1, 'voice' => 1, 'rooms' => 1, 'calls' => 1, 'finance' => 0] as $name => $value) {
            DB::table('settings')->insertOrIgnore(compact('name', 'value'));
        }
    }
}
